import fs from 'fs';
import path from 'path';

/**
 * One id per run (a timestamp), so all logs of a run go into logs/<RUN_ID>/.
 * The main Playwright process creates it and writes it to logs/.run-id; workers
 * (which have TEST_WORKER_INDEX set) read it from there, because they don't
 * inherit environment variables set while the config loads.
 * The main process also deletes old run folders, keeping the newest KEEP_RUNS.
 */
const KEEP_RUNS = 10;
const ROOT = path.resolve(__dirname, '../logs');
const ID_FILE = path.join(ROOT, '.run-id');

function newRunId(): string {
  const id = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
  fs.mkdirSync(ROOT, { recursive: true });
  const runs = fs.readdirSync(ROOT).filter((d) => fs.statSync(path.join(ROOT, d)).isDirectory()).sort();
  for (const old of runs.slice(0, Math.max(0, runs.length - (KEEP_RUNS - 1)))) {
    fs.rmSync(path.join(ROOT, old), { recursive: true, force: true });
  }
  fs.writeFileSync(ID_FILE, id);
  return id;
}

if (!process.env.RUN_ID) {
  const isWorker = process.env.TEST_WORKER_INDEX !== undefined;
  process.env.RUN_ID = isWorker && fs.existsSync(ID_FILE) ? fs.readFileSync(ID_FILE, 'utf-8').trim() : newRunId();
}

export const RUN_ID = process.env.RUN_ID;
