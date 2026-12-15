from langchain.tools import ToolRuntime, tool

from .context import current_customer
from .db import connect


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
