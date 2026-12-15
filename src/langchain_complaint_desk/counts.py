from psycopg import sql

from .db import connect

TABLES = ("customers", "outages", "tickets", "ticket_events", "credits")


def main() -> None:
    with connect() as conn, conn.cursor() as cur:
        for table in TABLES:
            cur.execute(sql.SQL("select count(*) from {}").format(sql.Identifier(table)))
            print(f"{table}: {cur.fetchone()[0]}")


if __name__ == "__main__":
    main()
