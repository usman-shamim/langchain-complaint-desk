import argparse

from .context import DeskContext
from .db import connect
from .graph import build_graph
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
        result = build_graph(checkpointer=saver).invoke(
            {"messages": [{"role": "user", "content": args.message}], "phone": args.phone},
            config,
            context=DeskContext(customer_id=customer_id),
        )
    print(result["messages"][-1].text)


if __name__ == "__main__":
    main()
