from langchain.agents.middleware import dynamic_prompt

from . import context
from .context import current_customer
from .db import connect

VISIT_START, VISIT_END = 9, 21


def _customer(customer_id: int):
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            "select name, area, plan, monthly_fee from customers where id = %s",
            (customer_id,),
        )
        return cur.fetchone()


def _active_outage(area: str):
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
        return cur.fetchone()


def build_prompt(customer_id: int | None, facts: list[str] | None = None) -> str:
    lines = [
        "You are the Sukoon Fiber complaint desk. Help the customer with their internet service.",
        "Use only facts from this prompt and your tools. Never invent ticket numbers, statuses, ETAs or amounts.",
        "Your final reply has fields message, ticket_id (set when a ticket was opened or found), "
        "is_new (True only if this turn created it) and outage_eta (copied from the outages table).",
        "Credits need staff approval and can never exceed one month's fee.",
    ]
    if customer_id is not None:
        row = _customer(customer_id)
        if row is not None:
            name, area, plan, monthly_fee = row
            lines.append(f"Customer: {name} — {plan} in {area} (monthly fee PKR {monthly_fee}).")
            outage = _active_outage(area)
            if outage is not None:
                outage_id, eta, note = outage
                eta_text = eta.isoformat() if eta else "not given yet"
                lines.append(
                    f"Active outage in {area}: outage {outage_id}, ETA {eta_text}. {note} "
                    "Give the outage ETA instead of promising a technician visit."
                )
            else:
                lines.append(f"No active outage in {area}.")

    for fact in facts or []:
        lines.append(f"Known fact: {fact}")

    current = context.now()
    lines.append(f"Current time: {current:%Y-%m-%d %H:%M} ({current.tzname()}).")
    lines.append(f"Technicians visit from {VISIT_START} am to {VISIT_END - 12} pm.")
    if VISIT_START <= current.hour < VISIT_END:
        lines.append("It is within visit hours; a technician visit can be promised for today.")
    else:
        lines.append(
            "It is outside visit hours; promise a visit the next morning, never today."
        )
    return "\n".join(lines)


@dynamic_prompt
def desk_prompt(request) -> str:
    state = request.state if isinstance(request.state, dict) else {}
    customer_id = state.get("customer_id")
    if customer_id is None:
        customer_id = current_customer(request.runtime)
    return build_prompt(customer_id, state.get("facts"))
