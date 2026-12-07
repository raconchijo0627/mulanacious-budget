import { readFile } from "node:fs/promises";
import { getPool, withTransaction } from "./db.js";

const migrationName = "001_initial";
const migrationSql = await readFile(new URL("../database/migrations/001_initial.sql", import.meta.url), "utf8");

try {
  const alreadyApplied = await withTransaction(async (client) => {
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const { rows } = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [migrationName]);
    if (rows[0]) return true;
    await client.query(migrationSql);
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [migrationName]);
    return false;
  });
  console.log(alreadyApplied ? "Database schema is already current." : "Database migration applied.");
} finally {
  await getPool().end();
}
