import operator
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


class DeskState(AgentState):
    phone: NotRequired[str | None]
    customer_id: NotRequired[int | None]
    name: NotRequired[str | None]
    area: NotRequired[str | None]
    plan: NotRequired[str | None]
    monthly_fee: NotRequired[int | None]
    refusal: NotRequired[str | None]
    facts: NotRequired[Annotated[list[str], operator.add]]


class Route(BaseModel):
    route: Literal["fault", "billing", "status", "refuse"]


ROUTE_PROMPT = (
    "Route the customer's message to one of: "
    "fault (no internet, slow speed, outage, or general questions about the desk), "
    "billing (bills, charges, credits), "
    "status (asking for an update on their complaint), "
    "refuse (anything unrelated to their internet service)."
)


def identify(state: DeskState, runtime) -> Command:
    customer_id = state.get("customer_id")
    if customer_id is None:
        context = getattr(runtime, "context", None)
        customer_id = getattr(context, "customer_id", None) if context is not None else None
    if customer_id is None and state.get("phone"):
        with connect() as conn, conn.cursor() as cur:
            cur.execute("select id from customers where phone = %s", (state["phone"],))
            row = cur.fetchone()
        customer_id = row[0] if row else None
    if customer_id is None:
        return Command(goto="refuse", update={"refusal": UNKNOWN_CUSTOMER})
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            "select name, area, plan, monthly_fee from customers where id = %s",
            (customer_id,),
        )
        row = cur.fetchone()
    if row is None:
        return Command(goto="refuse", update={"refusal": UNKNOWN_CUSTOMER})
    name, area, plan, monthly_fee = row
    return Command(
        goto="triage",
        update={
            "customer_id": customer_id,
            "name": name,
            "area": area,
            "plan": plan,
            "monthly_fee": monthly_fee,
            "refusal": None,
        },
    )


def triage(state: DeskState, runtime) -> Command:
    last = state["messages"][-1]
    text = getattr(last, "text", "") or ""
    if is_off_topic(text):
        return Command(goto="refuse", update={"refusal": REFUSAL})
    decision = get_model().with_structured_output(Route).invoke(
        [SystemMessage(content=ROUTE_PROMPT), HumanMessage(content=text)]
    )
    return Command(goto=decision.route)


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


def _fault_agent():
    return create_agent(
        get_model(),
        tools=[check_outage, get_ticket_status, open_ticket],
        middleware=[desk_prompt, *pii_middleware(), handle_tool_errors, model_call_limit()],
        context_schema=DeskContext,
        state_schema=DeskState,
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
        state_schema=DeskState,
    )


def build_graph(checkpointer=None):
    builder = StateGraph(DeskState, context_schema=DeskContext)
    builder.add_node("identify", identify)
    builder.add_node("triage", triage)
    builder.add_node("fault", _fault_agent())
    builder.add_node("billing", _billing_agent())
    builder.add_node("status", status)
    builder.add_node("refuse", refuse)
    builder.add_edge(START, "identify")
    for node in ("fault", "billing", "status", "refuse"):
        builder.add_edge(node, END)
    return builder.compile(checkpointer=checkpointer)


graph = build_graph()
