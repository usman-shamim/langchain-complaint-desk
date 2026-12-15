import argparse

from langgraph.types import Command

from .ask import customer_id_for_phone
from .context import DeskContext
from .db import connect
from .main import build_agent
from .memory import postgres_saver


def credit_count() -> int:
    with connect() as conn, conn.cursor() as cur:
        cur.execute("select count(*) from credits")
        return cur.fetchone()[0]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--phone", required=True)
    parser.add_argument("--thread")
    parser.add_argument(
        "--message",
        default="I was charged twice this month. Please credit one month.",
    )
    args = parser.parse_args()

    customer_id = customer_id_for_phone(args.phone)
    if customer_id is None:
        print("I can't find that phone number on your account.")
        return
    thread_id = args.thread or f"credit-demo-{customer_id}"
    config = {"configurable": {"thread_id": thread_id}}
    before = credit_count()
    with postgres_saver() as saver:
        agent = build_agent(checkpointer=saver)
        result = agent.invoke(
            {"messages": [{"role": "user", "content": args.message}]},
            config,
            context=DeskContext(customer_id=customer_id),
        )
        while "__interrupt__" in result:
            for interrupt in result["__interrupt__"]:
                print("STAFF REVIEW:", interrupt.value)
            answer = input("Approve (a) or reject (r)? ").strip().lower()
            decision = "approve" if answer == "a" else "reject"
            result = agent.invoke(
                Command(resume={"decisions": [{"type": decision}]}),
                config,
                context=DeskContext(customer_id=customer_id),
            )
    reply = result.get("structured_response") or result["messages"][-1].text
    print(reply)
    print(f"credits: {before} -> {credit_count()}")


if __name__ == "__main__":
    main()
