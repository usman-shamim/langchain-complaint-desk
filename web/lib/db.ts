import { Pool } from "pg";

export type ComplaintRow = {
  id: number;
  customer_name: string;
  customer_area: string;
  category: string;
  status: string;
  summary: string;
  created_at: Date;
};

const globalForPool = globalThis as unknown as { deskPool?: Pool };

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set for the staff console");
  }
  if (!globalForPool.deskPool) {
    globalForPool.deskPool = new Pool({ connectionString, max: 3 });
  }
  return globalForPool.deskPool;
}

export async function getRecentComplaints(limit = 25): Promise<ComplaintRow[]> {
  const { rows } = await getPool().query<ComplaintRow>(
    `
    select
      t.id,
      c.name as customer_name,
      c.area as customer_area,
      t.category,
      t.status,
      t.summary,
      t.created_at
    from tickets t
    join customers c on c.id = t.customer_id
    order by t.created_at desc, t.id desc
    limit $1
    `,
    [limit],
  );
  return rows;
}
