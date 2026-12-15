from .db import connect


def main() -> None:
    with connect() as conn, conn.cursor() as cur:
        cur.execute("select version(), current_database()")
        version, database = cur.fetchone()
    print(version)
    print(f"database: {database}")


if __name__ == "__main__":
    main()
