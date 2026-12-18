import fs from 'fs';
import path from 'path';
import { RUN_ID } from './runId';

/**
 * Saved sessions, one folder per run: auth/<RUN_ID>/.
 * Two runs at the same time (two terminals, or CI jobs on one machine) can't
 * overwrite each other's sessions. Old run folders are removed by the main process.
 */
const ROOT = path.resolve(__dirname, '../auth');
const KEEP_RUNS = 3;

export const AUTH_DIR = path.join(ROOT, RUN_ID!);

export const AUTH = {
  /** Admin session (Playwright storage state). */
  admin: path.join(AUTH_DIR, 'admin.json'),
  /** ESS user session (Playwright storage state). */
  ess: path.join(AUTH_DIR, 'ess.json'),
  /** The ESS user's details (id, name, username, password). */
  essUser: path.join(AUTH_DIR, 'ess-user.json'),
  /** Held while a worker recreates the ESS user (see utils/essUser.ts). */
  essLock: path.join(AUTH_DIR, 'ess.lock'),
};

fs.mkdirSync(AUTH_DIR, { recursive: true });

// Main process only: remove old runs' session folders (they hold live cookies).
if (process.env.TEST_WORKER_INDEX === undefined) {
  const runs = fs.readdirSync(ROOT)
    .filter((d) => /^\d{4}-\d{2}-\d{2}_/.test(d) && fs.statSync(path.join(ROOT, d)).isDirectory())
    .sort();
  for (const old of runs.slice(0, Math.max(0, runs.length - KEEP_RUNS))) {
    fs.rmSync(path.join(ROOT, old), { recursive: true, force: true });
  }
  // Session files from before per-run folders.
  for (const legacy of ['admin.json', 'ess.json', 'ess-user.json']) fs.rmSync(path.join(ROOT, legacy), { force: true });
}

/** Fails with a clear message if setup has not run in this run. */
export function requireAuthFile(file: string) {
  if (!fs.existsSync(file)) {
    throw new Error(`${file} is missing: the "setup" project must run first (it runs automatically as a dependency).`);
  }
}
