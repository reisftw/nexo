import pg from "pg";
const { Pool } = pg;
export const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 10, statement_timeout: 15000, idle_in_transaction_session_timeout: 15000 }) : null;
export async function query(text, params = []) { if (!pool) throw new Error("NEXO_DATABASE_NOT_CONFIGURED"); return pool.query(text, params); }
export async function withClient(fn) { if (!pool) throw new Error("NEXO_DATABASE_NOT_CONFIGURED"); const client = await pool.connect(); try { return await fn(client); } finally { client.release(); } }
