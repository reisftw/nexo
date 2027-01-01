import pg from "pg";

const { Pool } = pg;
export const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 10, statement_timeout: 15000, idle_in_transaction_session_timeout: 15000 })
  : null;

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []): Promise<pg.QueryResult<T>> {
  if (!pool) throw new Error("NEXO_DATABASE_NOT_CONFIGURED");
  return pool.query<T>(text, params);
}

export async function withClient<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  if (!pool) throw new Error("NEXO_DATABASE_NOT_CONFIGURED");
  const client = await pool.connect();
  try { return await fn(client); } finally { client.release(); }
}
