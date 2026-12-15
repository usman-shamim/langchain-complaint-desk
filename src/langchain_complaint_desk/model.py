import os
from functools import cache

from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.language_models import BaseChatModel

load_dotenv()


@cache
def get_model() -> BaseChatModel:
    spec = os.environ.get("MODEL")
    if not spec:
        raise SystemExit("MODEL is not set. Add it to .env (see .env.example).")
    extra = {}
    if spec.startswith("groq:") and "gpt-oss" in spec:
        # Groq's gpt-oss models emit Harmony reasoning blocks that break tool calls unless parsed.
        extra["reasoning_format"] = "parsed"
    return init_chat_model(spec, timeout=30, max_retries=2, **extra)
