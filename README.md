# langchain-complaint-desk

LangChain project scaffolded with `uv`, using an OpenAI chat model (`ChatOpenAI`).

## Setup

```sh
uv sync
cp .env.example .env   # then put your real OPENAI_API_KEY in .env
```

## Run

```sh
uv run langchain-complaint-desk
```

Or from Python:

```python
from langchain_complaint_desk.main import get_model

get_model().invoke("Hello!")
```

Set `OPENAI_MODEL` in `.env` to use a different model (default: `gpt-4.1-mini`).
