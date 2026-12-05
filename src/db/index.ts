import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import path from "node:path";
import * as schema from "./schema";
import { backfillVarieties, tidyChoices } from "../../scripts/backfill.mjs";

// Local dev: `npm run dev` starts a local Postgres and sets DATABASE_URL (see scripts/dev.mjs).
// On Vercel: DATABASE_URL comes from the Neon integration. See HANDOFF.md.
export const LOCAL_DATABASE_URL = "postgres://tastebuds:tastebuds@localhost:54329/tastebuds";

/** Neon URLs use sslmode=require; spell out verify-full (what pg does today) so future pg versions keep it strict. */
function strictSsl(url: string) {
  return url.replace(/([?&])sslmode=(require|prefer|verify-ca)\b/, "$1sslmode=verify-full");
}

function create() {
  const url = strictSsl(process.env.DATABASE_URL || process.env.POSTGRES_URL || LOCAL_DATABASE_URL);
  const pool = new Pool({ connectionString: url, max: process.env.VERCEL ? 3 : 10 });
  return drizzle(pool, { schema });
}

type DB = ReturnType<typeof create>;
const g = globalThis as unknown as { __tbDb?: DB; __tbMigrated?: Promise<void> };

export const db: DB = g.__tbDb ?? (g.__tbDb = create());

export function runMigrations() {
  g.__tbMigrated ??= migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") }).then(async () => {
    await backfillVarieties(db.$client);
    await tidyChoices(db.$client);
  });
  return g.__tbMigrated;
}

export { schema };
