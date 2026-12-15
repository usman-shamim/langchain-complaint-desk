import argparse

from .context import DeskContext
from .db import connect
from .main import build_agent
from .memory import postgres_saver


def customer_id_for_phone(phone: str) -> int | None:
    with connect() as conn, conn.cursor() as cur:
        cur.execute("select id from customers where phone = %s", (phone,))
        row = cur.fetchone()
    return row[0] if row else None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("message")
    parser.add_argument("--phone", required=True)
    parser.add_argument("--thread")
    args = parser.parse_args()

    customer_id = customer_id_for_phone(args.phone)
    if customer_id is None:
        print("I can't find that phone number on your account.")
        return
    thread_id = args.thread or f"customer-{customer_id}-chat"
    config = {"configurable": {"thread_id": thread_id}}
    with postgres_saver() as saver:
        agent = build_agent(checkpointer=saver)
        result = agent.invoke(
            {"messages": [{"role": "user", "content": args.message}]},
            config,
            context=DeskContext(customer_id=customer_id),
        )
    reply = result.get("structured_response") or result["messages"][-1].text
    print(reply)


if __name__ == "__main__":
    main()
