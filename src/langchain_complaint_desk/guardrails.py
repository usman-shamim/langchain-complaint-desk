import psycopg
from langchain.agents.middleware import (
    AgentMiddleware,
    ModelCallLimitMiddleware,
    PIIMiddleware,
    before_agent,
)
from langchain_core.messages import AIMessage, ToolMessage

REFUSAL = "I can only help with your Sukoon Fiber internet service."
TOOL_ERROR_REPLY = "Our system is busy, please try again in a minute."
LIMIT_REPLY = "Sorry, I couldn't finish that request. Please try again in a minute."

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


def _calm_tool_message(request) -> ToolMessage:
    tool_call = request.tool_call
    return ToolMessage(
        content=TOOL_ERROR_REPLY,
        tool_call_id=tool_call["id"],
        name=tool_call["name"],
    )


class ToolErrorMiddleware(AgentMiddleware):
    def wrap_tool_call(self, request, handler):
        try:
            return handler(request)
        except psycopg.Error:
            return _calm_tool_message(request)

    async def awrap_tool_call(self, request, handler):
        try:
            return await handler(request)
        except psycopg.Error:
            return _calm_tool_message(request)


handle_tool_errors = ToolErrorMiddleware()


class DeskCallLimit(ModelCallLimitMiddleware):
    def before_model(self, state, runtime):
        result = super().before_model(state, runtime)
        if isinstance(result, dict) and result.get("jump_to") == "end":
            return {**result, "messages": [AIMessage(content=LIMIT_REPLY)]}
        return result


def model_call_limit():
    # One desk turn needs model -> tool -> model, plus one retry; this stops runaway loops.
    return DeskCallLimit(run_limit=3, exit_behavior="end")
