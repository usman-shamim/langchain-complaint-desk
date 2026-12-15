import operator
import os
import re
import time
from typing import Annotated, Literal, NotRequired

from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware
from langchain.agents.middleware.types import AgentState
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command
from pydantic import BaseModel

from .context import DeskContext
from .db import connect
from .guardrails import (
    REFUSAL,
    handle_tool_errors,
    is_off_topic,
    model_call_limit,
    pii_middleware,
)
from .model import get_model
from .prompts import desk_prompt
from .tools import check_outage, get_ticket_status, issue_credit, open_ticket

UNKNOWN_CUSTOMER = "I can't find that phone number on your account."
ASK_PHONE = "Please share your registered phone number so I can look up your account."
PHONE_RE = re.compile(r"^[0-9()+][0-9\-\s()+]{5,}$")


class CustomerState(AgentState):
    customer_id: NotRequired[int | None]
    name: NotRequired[str | None]
    area: NotRequired[str | None]
    plan: NotRequired[str | None]
    monthly_fee: NotRequired[int | None]


class DeskState(CustomerState):
    phone: NotRequired[str | None]
    refusal: NotRequired[str | None]
    facts: NotRequired[Annotated[list[str], operator.add]]


class DeskAgentState(CustomerState):
    facts: NotRequired[list[str]]


class Route(BaseModel):
    route: Literal["fault", "billing", "status", "refuse"]


ROUTE_PROMPT = (
    "Route the customer's message to one of: "
    "fault (no internet, slow speed, outage, or general questions about the desk), "
    "billing (bills, charges, credits), "
    "status (asking for an update on their complaint), "
    "refuse (anything unrelated to their internet service)."
)


def _customer_id_for_phone(phone: str) -> int | None:
    with connect() as conn, conn.cursor() as cur:
        cur.execute("select id from customers where phone = %s", (phone,))
        row = cur.fetchone()
    return row[0] if row else None


def identify(state: DeskState, runtime) -> Command:
    customer_id = state.get("customer_id")
    phone = state.get("phone")
    phone_from_message = False
    if customer_id is None and not phone:
        last = state["messages"][-1] if state.get("messages") else None
        text = (getattr(last, "text", "") or "").strip()
        if PHONE_RE.match(text):
            phone = text
            phone_from_message = True
    if customer_id is None:
        context = getattr(runtime, "context", None)
        customer_id = getattr(context, "customer_id", None) if context is not None else None
    if customer_id is None and phone:
        customer_id = _customer_id_for_phone(phone)
        if customer_id is None:
            return Command(goto="refuse", update={"refusal": UNKNOWN_CUSTOMER})
    if customer_id is None:
        return Command(goto="refuse", update={"refusal": ASK_PHONE})
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            "select name, area, plan, monthly_fee from customers where id = %s",
            (customer_id,),
        )
        row = cur.fetchone()
    if row is None:
        return Command(goto="refuse", update={"refusal": UNKNOWN_CUSTOMER})
    name, area, plan, monthly_fee = row
    update = {
        "customer_id": customer_id,
        "phone": phone,
        "name": name,
        "area": area,
        "plan": plan,
        "monthly_fee": monthly_fee,
        "refusal": None,
    }
    if phone_from_message:
        update["refusal"] = f"Thanks, {name}. How can I help with your internet service?"
        return Command(goto="refuse", update=update)
    return Command(goto="triage", update=update)


def triage(state: DeskState, runtime) -> Command:
    last = state["messages"][-1]
    text = getattr(last, "text", "") or ""
    if is_off_topic(text):
        return Command(goto="refuse", update={"refusal": REFUSAL})
    decision = get_model().with_structured_output(Route).invoke(
        [SystemMessage(content=ROUTE_PROMPT), HumanMessage(content=text)]
    )
    if decision.route == "fault":
        return Command(goto=["check_outage", "check_tickets"])
    return Command(goto=decision.route)


def _demo_sleep(name: str) -> None:
    delay = float(os.environ.get("PARALLEL_DEMO_SLEEP", "0") or 0)
    if delay:
        print(f"{name} start {time.monotonic():.3f}")
        time.sleep(delay)
        print(f"{name} end   {time.monotonic():.3f}")


def check_outage_node(state: DeskState) -> dict:
    _demo_sleep("check_outage")
    area = state.get("area")
    if not area:
        return {"facts": ["Customer area is unknown."]}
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
        return {"facts": [f"No active outage in {area}."]}
    outage_id, eta, note = row
    eta_text = eta.isoformat() if eta else "not given yet"
    return {
        "facts": [f"Active outage {outage_id} in {area}, ETA {eta_text}. {note}"]
    }


def check_tickets_node(state: DeskState) -> dict:
    _demo_sleep("check_tickets")
    customer_id = state.get("customer_id")
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, category, status, summary
            from tickets
            where customer_id = %s and status <> 'resolved'
            order by id
            """,
            (customer_id,),
        )
        rows = cur.fetchall()
    if not rows:
        return {"facts": ["Customer has no unresolved tickets."]}
    listed = "; ".join(f"{tid} [{cat}] {st}: {summary}" for tid, cat, st, summary in rows)
    return {"facts": [f"Customer unresolved tickets: {listed}"]}


def status(state: DeskState, runtime) -> dict:
    customer_id = state.get("customer_id")
    if customer_id is None:
        context = getattr(runtime, "context", None)
        customer_id = getattr(context, "customer_id", None) if context is not None else None
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, category, status, summary
            from tickets
            where customer_id = %s and status <> 'resolved'
            order by id
            """,
            (customer_id,),
        )
        rows = cur.fetchall()
    if not rows:
        text = "You have no unresolved tickets."
    else:
        lines = [f"Ticket {tid} [{cat}] {st}: {summary}" for tid, cat, st, summary in rows]
        text = "Your unresolved tickets:\n" + "\n".join(lines)
    return {"messages": [AIMessage(content=text)]}


def refuse(state: DeskState) -> dict:
    return {"messages": [AIMessage(content=state.get("refusal") or REFUSAL)]}


def fault_node(state: DeskState, runtime) -> dict:
    agent = _fault_agent()
    result = agent.invoke(
        {
            "messages": state["messages"],
            "customer_id": state.get("customer_id"),
            "name": state.get("name"),
            "area": state.get("area"),
            "plan": state.get("plan"),
            "monthly_fee": state.get("monthly_fee"),
            "facts": state.get("facts") or [],
        },
        context=runtime.context,
    )
    return {"messages": result["messages"][len(state["messages"]):]}


def _fault_agent():
    return create_agent(
        get_model(),
        tools=[check_outage, get_ticket_status, open_ticket],
        middleware=[desk_prompt, *pii_middleware(), handle_tool_errors, model_call_limit()],
        context_schema=DeskContext,
        state_schema=DeskAgentState,
    )


def _billing_agent():
    return create_agent(
        get_model(),
        tools=[issue_credit],
        middleware=[
            desk_prompt,
            *pii_middleware(),
            HumanInTheLoopMiddleware(interrupt_on={"issue_credit": True}),
            handle_tool_errors,
            model_call_limit(),
        ],
        context_schema=DeskContext,
        state_schema=CustomerState,
    )


def build_graph(checkpointer=None):
    builder = StateGraph(DeskState, context_schema=DeskContext)
    builder.add_node("identify", identify)
    builder.add_node("triage", triage)
    builder.add_node("check_outage", check_outage_node)
    builder.add_node("check_tickets", check_tickets_node)
    builder.add_node("fault", fault_node)
    builder.add_node("billing", _billing_agent())
    builder.add_node("status", status)
    builder.add_node("refuse", refuse)
    builder.add_edge(START, "identify")
    builder.add_edge("check_outage", "fault")
    builder.add_edge("check_tickets", "fault")
    for node in ("fault", "billing", "status", "refuse"):
        builder.add_edge(node, END)
    return builder.compile(checkpointer=checkpointer)


graph = build_graph()
