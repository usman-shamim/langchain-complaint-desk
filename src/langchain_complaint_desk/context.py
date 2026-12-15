from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

KARACHI = ZoneInfo("Asia/Karachi")


@dataclass
class DeskContext:
    customer_id: int | None = None
    channel: str = "chat"


def now() -> datetime:
    return datetime.now(KARACHI)


def current_customer(runtime) -> int | None:
    state = getattr(runtime, "state", None) or {}
    if state.get("customer_id") is not None:
        return state["customer_id"]
    return getattr(getattr(runtime, "context", None), "customer_id", None)
