import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);
const Env = z.object({
  POSTGRES_USER: z.string().min(1),
  POSTGRES_DB: z.string().min(1),
  POSTGRES_PASSWORD: z.string().min(16),
  POSTGRES_PORT: port,
  API_PORT: port,
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
});

export type Config = ReturnType<typeof readConfig>;

/** Reads settings once, at start. A wrong or missing one stops the server and names it, without printing its value. */
export function readConfig(env: Record<string, string | undefined>) {
  const read = Env.safeParse(env);
  if (!read.success) {
    const names = [...new Set(read.error.issues.map((i) => i.path.join('.')))].join(', ');
    throw new Error(`Missing or wrong settings in .env: ${names}. Run: npm run setup`);
  }
  const e = read.data;
  return {
    api: { host: '127.0.0.1', port: e.API_PORT },
    logLevel: e.LOG_LEVEL,
    database: { host: '127.0.0.1', port: e.POSTGRES_PORT, user: e.POSTGRES_USER, password: e.POSTGRES_PASSWORD, database: e.POSTGRES_DB },
  };
}
