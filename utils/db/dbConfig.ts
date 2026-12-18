import { DatabaseError } from '../errors';

/**
 * Database settings, from environment variables (never from committed files):
 *   DB_HOST, DB_PORT (default 3306), DB_USER, DB_PASSWORD, DB_NAME
 *   DB_CONNECTION_LIMIT (default 5), DB_TIMEOUT_MS (default 10000)
 *
 * e.g.  DB_HOST=localhost DB_USER=orangehrm DB_PASSWORD=*** DB_NAME=orangehrm npx playwright test
 *
 * The public OrangeHRM demo site gives no database access, so these are only
 * needed against an instance you control (e.g. OrangeHRM in Docker).
 */
export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit: number;
  timeoutMs: number;
}

/** True when the database settings are present. Tests can skip DB checks when they are not. */
export function isDbConfigured(): boolean {
  return Boolean(process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME);
}

export function loadDbConfig(): DbConfig {
  const missing = ['DB_HOST', 'DB_USER', 'DB_NAME'].filter((key) => !process.env[key]);
  if (missing.length) {
    throw new DatabaseError(`Database not configured: set ${missing.join(', ')} (see utils/db/dbConfig.ts)`);
  }
  return {
    host: process.env.DB_HOST!,
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER!,
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME!,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT ?? 5),
    timeoutMs: Number(process.env.DB_TIMEOUT_MS ?? 10_000),
  };
}
