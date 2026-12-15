# langchain-complaint-desk

Sukoon Fiber complaint desk: a LangChain 1.6 + LangGraph 1.3 agent over Neon Postgres, with an assistant-ui chat frontend (Next.js, deployable to Vercel).

Chat in, open or reuse exactly one ticket per fault, answer status straight from the database, and never issue a credit without staff approval.

## Setup

```sh
uv sync
cp .env.example .env   # fill GROQ_API_KEY, DATABASE_URL, MODEL

cd web
pnpm install
cp .env.example .env.local
```

Required in `.env`: `DATABASE_URL` (Neon direct connection string), `GROQ_API_KEY`, `MODEL` (`groq:openai/gpt-oss-120b`).
Optional: `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true`.

## Run the backend

```sh
uv run langgraph dev --no-browser     # LANGGRAPH_API_URL=http://127.0.0.1:2024, graph "desk"
```

## Run the chat UI

```sh
cd web
pnpm dev                              # http://localhost:3000
```

Enter a registered phone at the gate, e.g.:

| Phone | Customer | Demo path |
|---|---|---|
| `0300-0000102` | Ayesha Siddiqui, Gulshan-e-Iqbal (active outage) | fault → new ticket linked to outage, ETA |
| `0300-0000107` | Hamza Qureshi, G-11 (ticket 1003) | status, and credit request → Approve/Reject card |

`web/app/api/[..._path]/route.ts` proxies `/api/*` to `LANGGRAPH_API_URL` and injects `LANGSMITH_API_KEY` server-side. The browser never sees API keys.

## CLI checks

```sh
uv run python -m langchain_complaint_desk.check_db
uv run python -m langchain_complaint_desk.counts
uv run python -m langchain_complaint_desk.ask --phone 0300-0000102 --thread customer-2-chat "Any update on my ticket?"
uv run python -m langchain_complaint_desk.credit_demo --phone 0300-0000107
PARALLEL_DEMO_SLEEP=1 uv run python -m langchain_complaint_desk.ask --phone 0300-0000101 "No internet since morning."
```

## Deploy (Vercel)

The Python graph cannot run on Vercel; Vercel hosts the Next.js app only.

1. Deploy the graph somewhere long-running (LangSmith Deployment free tier, or any container host) and note its URL.
2. In `web/`, run `vercel` with project root `web/`, setting:
   - `NEXT_PUBLIC_API_URL=/api`
   - `LANGGRAPH_API_URL=<your deployed graph URL>`
   - `LANGSMITH_API_KEY=<server-side key>`
3. The `/api/*` proxy is unauthenticated for this demo — add auth before exposing it publicly.

## Deviations from the guide

- Model provider is Groq (`MODEL=groq:openai/gpt-oss-120b`) instead of the guide's OpenAI model. No model name lives in code.
- Step 3 (Neon `dev` branch) was skipped; work ran on the production branch directly, so branch isolation was not demonstrated.
- Frontend is assistant-ui + Next.js (Vercel-ready), not Chainlit. Identity comes from the phone gate, sent in the run input; the `identify` node looks it up in plain Python and writes `customer_id` to state. Tools read ownership via `current_customer(runtime)` (state first, then runtime context) — never from a tool argument.
- `langgraph dev` uses its own in-memory thread store; the Neon `checkpoint*` tables are used by the CLI scripts (`PostgresSaver`).
