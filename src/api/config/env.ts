import { z } from "zod";

const optionalUrl = z.string().url().optional();
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(18520),
  DATABASE_URL: optionalUrl,
  RETIRADAS_DATABASE_URL: optionalUrl,
  NEXO_HUBSOFT_ENABLED: z.enum(["0", "1"]).default("0"),
  NEXO_REVO_SYNC_ENABLED: z.enum(["0", "1"]).default("0"),
  NEXO_SYNC_INTERVAL_MS: z.coerce.number().int().positive().default(1800000),
  NEXO_REVO_SYNC_INTERVAL_MS: z.coerce.number().int().positive().default(21600000),
  NEXO_UPLOAD_DIR: z.string().min(1).optional()
});

export type Environment = z.infer<typeof schema>;
export function readEnvironment(source: NodeJS.ProcessEnv = process.env): Environment { return schema.parse(source); }
