import envData from './env.json';

export type EnvName = keyof typeof envData;

export interface EnvConfig {
  name: EnvName;
  url: string;
  username: string;
  password: string;
}

/**
 * Reads ENV from the command line (e.g. `ENV=dev npx playwright test`).
 * Defaults to 'qa' when ENV is not given.
 */
function loadEnv(): EnvConfig {
  const name = (process.env.ENV ?? 'qa').trim().toLowerCase();

  if (!(name in envData)) {
    throw new Error(
      `Unknown ENV "${name}". Valid values: ${Object.keys(envData).join(', ')}`,
    );
  }

  const data = envData[name as EnvName];
  return { name: name as EnvName, ...data };
}

/** Loaded once per worker; import it anywhere instead of reading the file again. */
export const env: EnvConfig = loadEnv();
