import { readFile } from "node:fs/promises";
import { getPool, withTransaction } from "./db.js";

const migrationNames = ["001_initial", "002_profile_unlock_timeout"];

try {
  for (const migrationName of migrationNames) {
    const migrationSql = await readFile(
      new URL(`../database/migrations/${migrationName}.sql`, import.meta.url),
      "utf8",
    );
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
    if (!alreadyApplied) console.log(`Applied database migration ${migrationName}.`);
  }
  console.log("Database schema is current.");
} finally {
  await getPool().end();
}
