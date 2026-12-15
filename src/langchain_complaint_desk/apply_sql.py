from pathlib import Path

from .db import connect


def main(path: str) -> None:
    sql = Path(path).read_text()
    with connect() as conn, conn.cursor() as cur:
        cur.execute("select to_regclass('public.customers')")
        if cur.fetchone()[0] is not None and "create table" in sql.lower():
            raise SystemExit("Tables already exist. Refusing to re-run; use a fresh database.")
        cur.execute(sql)
    print(f"applied {path}")


if __name__ == "__main__":
    import sys

    main(sys.argv[1])
