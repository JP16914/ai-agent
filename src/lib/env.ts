import { z } from "zod";

const booleanFromEnv = z.preprocess((value) => {
  if (value === undefined || value === "") {
    return undefined;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();

    if (normalized === "true") {
      return true;
    }

    if (normalized === "false") {
      return false;
    }
  }

  return value;
}, z.boolean());

const optionalSecret = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? undefined : value))
  .optional();

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  APP_BASE_URL: z.url().default("http://localhost:3000"),
  GITLAB_BASE_URL: z.url().default("https://gitlab.com"),
  GITLAB_PROJECT_ID: optionalSecret,
  GITLAB_READ_TOKEN: optionalSecret,
  GITLAB_WRITE_TOKEN: optionalSecret,
  MONGODB_URI: optionalSecret,
  MONGODB_DB_NAME: z.string().trim().min(1).default("devflow_agent"),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
  MAX_AGENT_ACTIONS_PER_RUN: z.coerce.number().int().min(1).max(10).default(3),
  AGENT_REQUIRE_WRITE_APPROVAL: booleanFromEnv.default(true)
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(
  env: Record<string, string | undefined> = process.env
): AppEnv {
  return envSchema.parse(env);
}
