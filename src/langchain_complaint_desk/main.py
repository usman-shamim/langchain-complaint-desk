from langchain.agents import create_agent

from .model import get_model

SYSTEM_PROMPT = (
    "You are the Sukoon Fiber complaint desk. "
    "Help customers with their internet service."
)


def build_agent():
    return create_agent(get_model(), system_prompt=SYSTEM_PROMPT)


def main() -> None:
    result = build_agent().invoke({"messages": [{"role": "user", "content": "Who are you?"}]})
    print(result["messages"][-1].text)


if __name__ == "__main__":
    main()
