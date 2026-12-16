# langchain-complaint-desk

Sukoon Fiber complaint desk: a LangChain 1.6 + LangGraph 1.3 agent over Neon Postgres, with an assistant-ui chat frontend (Next.js, deployable to Vercel) and Neon Auth staff-only credit approval.

Chat in, open or reuse exactly one ticket per fault, answer status straight from the database, and never issue a credit without an authenticated staff member approving it.

## Demo access

**Customer phones** (enter at the chat gate on http://localhost:3000):

| Phone | Customer | Demo path |
|---|---|---|
| `0300-0000102` | Ayesha Siddiqui, Gulshan-e-Iqbal (active outage) | fault → new ticket linked to outage with ETA |
| `0300-0000107` | Hamza Qureshi, G-11 (ticket 1003) | status; credit request → waits for staff approval |
| `0300-0000101` | Ahmed Raza, Gulshan-e-Iqbal (ticket 1001) | existing open ticket → reuse, no duplicate |

**Staff console** (http://localhost:3000/staff/login):

- Email: `staff@complaintdesk.test`
- Password: `DeskStaff-2026`
- Role: `admin` (Neon Auth, production branch)

Demo credentials are for local/demo data only; rotate or replace them before any public deployment.

## Setup

```sh
uv sync
cp .env.example .env   # fill GROQ_API_KEY, DATABASE_URL, MODEL

cd web
pnpm install
cp .env.example .env.local   # fill Neon Auth values (see below)
```

Required in `.env`: `DATABASE_URL` (Neon direct connection string), `GROQ_API_KEY`, `MODEL` (`groq:openai/gpt-oss-120b`).

LangSmith tracing in `.env` (agent addressing — do not also set `LANGSMITH_PROJECT`/`LANGCHAIN_PROJECT`, which conflict):
```sh
LANGSMITH_TRACING=true
LANGSMITH_ENDPOINT=https://api.smith.langchain.com
LANGSMITH_API_KEY=<your LangSmith API key>
LANGSMITH_AGENT_ID=complaint-agent
LANGSMITH_AGENT_ENVIRONMENT=local
```
Create the `complaint-agent` agent once in LangSmith (Connect → Connect an existing agent, Agent ID `complaint-agent`) before traces can land; restart `langgraph dev` after editing `.env`.

Required in `web/.env.local`:
- `DATABASE_URL` — Neon Postgres URL for the staff console's recent-complaints table
- `LANGSMITH_API_KEY` (server-side) — or leave absent locally
- `NEON_AUTH_BASE_URL` — from `neon neon-auth status --branch production --project-id <id>`
- `NEON_AUTH_COOKIE_SECRET` — at least 32 chars, e.g. `openssl rand -base64 32`
- `LANGGRAPH_API_URL=http://127.0.0.1:2024`
- `NEXT_PUBLIC_API_URL=/api`

## Run the backend

```sh
uv run langgraph dev --no-browser     # LANGGRAPH_API_URL=http://127.0.0.1:2024, graph "desk"
```

## Run the chat UI

```sh
cd web
pnpm dev                              # http://localhost:3000
```

Enter a registered phone at the gate (see **Demo access** at the top for numbers and the staff login).

## Staff approval (RBAC with Neon Auth)

Credit requests pause the graph (`HumanInTheLoopMiddleware`). Customers see only a waiting banner; they cannot approve from the browser.

1. Create a staff account (Neon Console → Auth → Users, or `sign-up/email`) and promote it:
   ```sh
   neon neon-auth user set-role <user-id> --roles admin --branch production --project-id <project-id>
   ```
2. Open `/staff/login`, sign in, and at `/staff` approve/reject pending credits or review the latest complaints from Postgres.
3. The server action resumes the graph with `runs.wait(..., { command: { resume: ... }, config: { configurable: { approved_by: <staff email> } } })`; `credits.approved_by` records the staff email.
4. The Next proxy (`web/app/api/[..._path]/route.ts`) returns `403 Staff approval required` for any customer request carrying a LangGraph `command`/resume. The graph server itself is still local/dev-auth; put your graph host behind auth for production.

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
   - `NEON_AUTH_BASE_URL=<production-branch auth URL>`
   - `NEON_AUTH_COOKIE_SECRET=<32+ char secret>`
   - `DATABASE_URL=<Neon Postgres connection string>` (staff recent complaints)
3. Trust the Vercel domain in Neon Auth:
   ```sh
   neon neon-auth domain add https://<your-app>.vercel.app --branch production --project-id <project-id>
   ```
4. The `/api/*` customer proxy is intentionally unauthenticated for this demo (phone identity, no customer login). Add per-IP rate limiting and request auth before public exposure; staff routes are protected by Neon Auth + `admin` role.

## Deviations from the guide

- Model provider is Groq (`MODEL=groq:openai/gpt-oss-120b`) instead of the guide's OpenAI model. No model name lives in code; `gpt-oss` models get `reasoning_format="parsed"`.
- Frontend is assistant-ui + Next.js (Vercel-ready), not Chainlit. Identity comes from the phone gate (or chat prompt in Studio); sent in run input; the `identify` node looks it up in plain Python and writes `customer_id` to state. Tools read ownership via `current_customer(runtime)` (state first, then runtime context) — never from a tool argument.
- Credit approval uses Neon Auth RBAC (`admin` role) with a staff console, beyond the guide's terminal-only requirement.
- `langgraph dev` uses its own in-memory thread store; the Neon `checkpoint*` tables are used by the CLI scripts (`PostgresSaver`).
- Tests were run against a separate Neon `dev` branch (TC-01…TC-15); production seed data remains intact.
