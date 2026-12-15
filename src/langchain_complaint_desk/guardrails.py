from langchain.agents.middleware import PIIMiddleware, before_agent
from langchain_core.messages import AIMessage

REFUSAL = "I can only help with your Sukoon Fiber internet service."

OFF_TOPIC_WORDS = (
    "cricket",
    "homework",
    "essay",
    "joke",
    "poem",
    "movie",
    "weather",
    "scores",
    "climate change",
)
SERVICE_WORDS = (
    "internet",
    "ticket",
    "bill",
    "billing",
    "credit",
    "outage",
    "connection",
    "wifi",
    "wi-fi",
    "fiber",
    "speed",
    "slow",
    "down",
    "charged",
    "complaint",
    "plan",
    "service",
    "router",
    "technician",
    "visit",
)


def is_off_topic(text: str) -> bool:
    lowered = text.lower()
    if any(word in lowered for word in SERVICE_WORDS):
        return False
    return any(word in lowered for word in OFF_TOPIC_WORDS)


@before_agent(can_jump_to=["end"])
def refuse_off_topic(state, runtime):
    last_human = next(
        (m for m in reversed(state.get("messages", [])) if getattr(m, "type", None) == "human"),
        None,
    )
    if last_human is not None and is_off_topic(last_human.text):
        return {"jump_to": "end", "messages": [AIMessage(content=REFUSAL)]}
    return None


def pii_middleware():
    return [
        PIIMiddleware("email", strategy="redact"),
        PIIMiddleware("cnic", detector=r"\d{5}-\d{7}-\d", strategy="redact"),
    ]
