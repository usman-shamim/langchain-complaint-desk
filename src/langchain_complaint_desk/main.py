from .context import DeskContext
from .graph import build_graph


def main() -> None:
    result = build_graph().invoke(
        {"messages": [{"role": "user", "content": "Who are you?"}]},
        context=DeskContext(customer_id=1),
    )
    print(result["messages"][-1].text)


if __name__ == "__main__":
    main()
