import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withClient } from "./db.js";

const sourceRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const migrationsDir = path.resolve(sourceRoot, "..", "migrations");
const files = (await fs.readdir(migrationsDir)).filter((name) => /^\d+_.*\.sql$/.test(name)).sort();

await withClient(async (client) => {
  for (const file of files) await client.query(await fs.readFile(path.join(migrationsDir, file), "utf8"));
});

console.log(`NEXO migrations applied: ${files.join(", ")}`);
