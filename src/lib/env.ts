import { z } from "zod";

/**
 * Server configuration, validated once on first use. Documented in .env.example.
 * Read lazily so `next build` does not need a database to compile.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  APP_URL: z.url().transform((url) => url.replace(/\/+$/, "")),
  // Who a member of the public contacts after scanning a found asset. Optional.
  ASSET_OFFICE_EMAIL: z.preprocess(blankToUndefined, z.email().optional()),
  ASSET_OFFICE_PHONE: z.preprocess(blankToUndefined, z.string().trim().max(40).optional()),
});

function blankToUndefined(value: unknown) {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `  ${i.path.join(".")}: ${i.message}`)
        .join("\n");
      throw new Error(`Invalid server environment:\n${issues}`);
    }
    cached = parsed.data;
  }
  return cached;
}
