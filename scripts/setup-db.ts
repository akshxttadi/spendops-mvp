import "dotenv/config";
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL before running npm run db:setup");

const sql = postgres(url, { ssl: "require", max: 1, prepare: false });
try {
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  for (const statement of schema.split(";").map((part) => part.trim()).filter(Boolean)) {
    await sql.unsafe(statement);
  }
  console.log("SpendOps tables and synthetic demo records are ready.");
} finally {
  await sql.end();
}
