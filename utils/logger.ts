import fs from 'fs';
import path from 'path';
import { RUN_ID } from '../config/runId';

/**
 * Execution logging. Every line goes to:
 *   1. logs/<run>/execution.log         the whole run: all workers, all tests
 *   2. logs/<run>/tests/<test>.log      one file per test (written when it ends)
 *   3. the test's "Execution log" attachment in the Allure and HTML reports
 *   4. the console, for WARN and ERROR (all levels with LOG_LEVEL=debug)
 *
 * <run> is a timestamp set once per run in playwright.config.ts (RUN_ID), so
 * all workers write into the same folder. config/runId.ts keeps the last 10 runs.
 *
 * Each worker runs one test at a time, so one per-test buffer per worker is enough.
 */
type Level = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export const LOG_ROOT = path.resolve(__dirname, '../logs');
const RUN_DIR = path.join(LOG_ROOT, RUN_ID!);
const RUN_LOG = path.join(RUN_DIR, 'execution.log');
const TEST_DIR = path.join(RUN_DIR, 'tests');

const printAll = process.env.LOG_LEVEL === 'debug';
const testLines: string[] = [];
let currentTest = '-';

fs.mkdirSync(TEST_DIR, { recursive: true });

function write(level: Level, message: string) {
  const time = new Date().toISOString().replace('T', ' ').slice(0, 23);
  const worker = process.env.TEST_WORKER_INDEX ?? '-';
  const line = `${time} ${level.padEnd(5)} ${message}`;
  testLines.push(line);

  // One appended line at a time: safe with several workers writing the same file.
  fs.appendFileSync(RUN_LOG, `${time} ${level.padEnd(5)} [w${worker}] [${currentTest}] ${message}\n`);

  if (printAll || level === 'WARN' || level === 'ERROR') {
    (level === 'ERROR' ? console.error : console.log)(`[w${worker}] [${currentTest}] ${line}`);
  }
}

export const log = {
  debug: (message: string) => write('DEBUG', message),
  info: (message: string) => write('INFO', message),
  warn: (message: string) => write('WARN', message),
  error: (message: string) => write('ERROR', message),

  /** Starts the log of a new test (called by the shared beforeEach hook). */
  startTest(testId: string, title: string) {
    testLines.length = 0;
    currentTest = testId;
    write('INFO', `===== START ${title}`);
  },

  /**
   * Ends the test's log (called by the shared afterEach hook): writes
   * logs/<run>/tests/<file>.log and returns the text, for the report attachment.
   */
  endTest(fileName: string, status: string): string {
    write(status === 'passed' ? 'INFO' : 'ERROR', `===== END (${status})`);
    const text = testLines.join('\n') + '\n';
    fs.writeFileSync(path.join(TEST_DIR, `${fileName.replace(/[^\w.-]+/g, '_').slice(0, 120)}.log`), text);
    currentTest = '-';
    return text;
  },

  /** Where this run's logs are. */
  runDir: RUN_DIR,
};
