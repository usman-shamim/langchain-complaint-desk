import psycopg
from langchain.tools import ToolRuntime, tool
from pydantic import BaseModel

from .context import current_customer
from .db import connect

CATEGORIES = ("no_internet", "slow_speed", "billing", "other")


class DeskReply(BaseModel):
    message: str
    ticket_id: int | None = None
    is_new: bool = False
    outage_eta: str | None = None


@tool
def check_outage(area: str) -> str:
    """Return the active outage in the given area with its ETA, or say there is none."""
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, eta, note
            from outages
            where area = %s and status = 'active'
            order by started_at desc
            limit 1
            """,
            (area,),
        )
        row = cur.fetchone()
    if row is None:
        return f"No active outage in {area}."
    outage_id, eta, note = row
    eta_text = eta.isoformat() if eta else "not given yet"
    return f"Active outage {outage_id} in {area}, ETA {eta_text}. {note}"


@tool
def get_ticket_status(ticket_id: int, runtime: ToolRuntime) -> str:
    """Return the status, category, summary and latest event for one ticket."""
    customer_id = current_customer(runtime)
    if customer_id is None:
        return "I can't find that ticket on your account."
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select t.id, t.status, t.category, t.summary, e.kind, e.note, e.at
            from tickets t
            left join lateral (
                select kind, note, at
                from ticket_events
                where ticket_id = t.id
                order by at desc, id desc
                limit 1
            ) e on true
            where t.id = %s and t.customer_id = %s
            """,
            (ticket_id, customer_id),
        )
        row = cur.fetchone()
    if row is None:
        return "I can't find that ticket on your account."
    tid, status, category, summary, kind, note, at = row
    latest = f"{kind} ({note}) at {at.isoformat()}" if kind else "no events yet"
    return f"Ticket {tid} [{category}] status: {status}. {summary} Latest event: {latest}."


@tool
def open_ticket(category: str, summary: str, runtime: ToolRuntime) -> str:
    """Open a ticket for the current customer, or return their existing unresolved ticket in that category."""
    customer_id = current_customer(runtime)
    if customer_id is None:
        return "I can't open a ticket without a signed-in customer."
    if category not in CATEGORIES:
        return f"Unknown category {category!r}. Use one of: {', '.join(CATEGORIES)}."
    try:
        with connect() as conn, conn.cursor() as cur:
            cur.execute("select area from customers where id = %s", (customer_id,))
            area = cur.fetchone()[0]
            cur.execute(
                """
                select id, eta
                from outages
                where area = %s and status = 'active'
                order by started_at desc
                limit 1
                """,
                (area,),
            )
            outage = cur.fetchone()
            outage_id, eta = outage if outage else (None, None)
            cur.execute(
                """
                insert into tickets (customer_id, category, summary, outage_id)
                values (%s, %s, %s, %s)
                returning id
                """,
                (customer_id, category, summary, outage_id),
            )
            ticket_id = cur.fetchone()[0]
            cur.execute(
                "insert into ticket_events (ticket_id, kind, note) values (%s, 'opened', 'Opened by chat.')",
                (ticket_id,),
            )
            if outage_id is not None:
                cur.execute(
                    "insert into ticket_events (ticket_id, kind, note) values (%s, 'linked_outage', %s)",
                    (ticket_id, f"Linked to outage {outage_id}."),
                )
    except psycopg.errors.UniqueViolation:
        with connect() as conn, conn.cursor() as cur:
            cur.execute(
                """
                select id from tickets
                where customer_id = %s and category = %s and status <> 'resolved'
                order by id
                limit 1
                """,
                (customer_id, category),
            )
            row = cur.fetchone()
        if row is None:
            return "A ticket already exists but could not be read. Please try again."
        return f"Ticket {row[0]} already exists for this issue. No new ticket opened."
    if outage_id is not None:
        eta_text = eta.isoformat() if eta else "not given yet"
        return f"Opened ticket {ticket_id} linked to outage {outage_id}, ETA {eta_text}."
    return f"Opened ticket {ticket_id}."


@tool
def issue_credit(ticket_id: int, amount: int, runtime: ToolRuntime) -> str:
    """Issue a bill credit in PKR on one of the customer's own tickets, at most one month's fee."""
    customer_id = current_customer(runtime)
    if customer_id is None:
        return "I can't issue a credit without a signed-in customer."
    if amount <= 0:
        return "The credit amount must be positive."
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select t.id, c.monthly_fee
            from tickets t
            join customers c on c.id = t.customer_id
            where t.id = %s and t.customer_id = %s
            """,
            (ticket_id, customer_id),
        )
        row = cur.fetchone()
        if row is None:
            return "I can't find that ticket on your account."
        _, monthly_fee = row
        if amount > monthly_fee:
            return f"Amount PKR {amount} is above the monthly fee cap of PKR {monthly_fee}."
        configurable = {}
        if isinstance(runtime.config, dict):
            configurable = runtime.config.get("configurable") or {}
        approved_by = configurable.get("approved_by") or "staff"
        cur.execute(
            "insert into credits (ticket_id, customer_id, amount, approved_by) values (%s, %s, %s, %s)",
            (ticket_id, customer_id, amount, approved_by),
        )
    return f"Credit of PKR {amount} added to ticket {ticket_id}."
