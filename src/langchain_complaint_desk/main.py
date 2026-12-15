from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware

from .context import DeskContext
from .guardrails import (
    handle_tool_errors,
    model_call_limit,
    pii_middleware,
    refuse_off_topic,
)
from .model import get_model
from .prompts import desk_prompt
from .tools import DeskReply, check_outage, get_ticket_status, issue_credit, open_ticket


def build_agent(checkpointer=None):
    return create_agent(
        get_model(),
        tools=[check_outage, get_ticket_status, open_ticket, issue_credit],
        middleware=[
            desk_prompt,
            refuse_off_topic,
            *pii_middleware(),
            HumanInTheLoopMiddleware(interrupt_on={"issue_credit": True}),
            handle_tool_errors,
            model_call_limit(),
        ],
        response_format=DeskReply,
        context_schema=DeskContext,
        checkpointer=checkpointer,
    )


def main() -> None:
    result = build_agent().invoke({"messages": [{"role": "user", "content": "Who are you?"}]})
    reply = result.get("structured_response") or result["messages"][-1].text
    print(reply)


if __name__ == "__main__":
    main()
