# langchain-complaint-desk

Sukoon Fiber complaint desk: a LangChain/LangGraph agent over Neon Postgres.

## Setup

```sh
uv sync
cp .env.example .env   # fill in GROQ_API_KEY and DATABASE_URL
```

Required in `.env`: `DATABASE_URL` (Neon direct connection string), `GROQ_API_KEY`, `MODEL`.
Optional: `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true`.

## Run

```sh
uv run langchain-complaint-desk
```

## Notes

- Model provider: Groq (`MODEL=groq:openai/gpt-oss-120b`), chosen instead of the guide's OpenAI model. `init_chat_model` reads `MODEL` from `.env`; no model name lives in code.
- Step 3 (Neon `dev` branch): skipped; work runs against the `production` branch. Branch isolation was not demonstrated.
