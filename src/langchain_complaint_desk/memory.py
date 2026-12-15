import os
from contextlib import contextmanager

from dotenv import load_dotenv
from langgraph.checkpoint.postgres import PostgresSaver

load_dotenv()


@contextmanager
def postgres_saver():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is not set. Add it to .env (see .env.example).")
    with PostgresSaver.from_conn_string(url) as saver:
        saver.setup()
        yield saver
