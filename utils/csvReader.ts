import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { test } from '@playwright/test';
import { uniqueId, randomName } from './testData';
import { TestDataError } from './errors';

/**
 * Test data is kept in CSV files, one per module, in the test-data/ folder:
 *   test-data/admin.csv, test-data/pim.csv, ...
 *
 * Every file has a "testId" column (TC03, TC04, ...). The other columns are the
 * data. A test only fills the columns it needs; the rest stay empty.
 *
 * Tokens in a cell get a fresh value every time a row is read, so tests can run
 * in parallel and be rerun without "already exists" errors:
 *   {{unique}}  random letters, e.g.  "QA Job {{unique}}" -> "QA Job kxqbme"
 *   {{id}}      unique number,  e.g.  "ess{{id}}"         -> "ess48213057"
 * Within one row a token has the same value in every cell, so
 * employeeId "{{id}}" and workEmail "emp{{id}}@company.com" match.
 *
 * Lists go in one cell, split with "|":  "Admin|PIM|Recruitment".
 */

export type TestRow = Record<string, string>;

const DATA_DIR = path.resolve(__dirname, '../test-data');

// Each file is read and parsed once per worker, then reused.
const cache = new Map<string, TestRow[]>();

function loadFile(file: string): TestRow[] {
  const cached = cache.get(file);
  if (cached) return cached;

  const filePath = path.join(DATA_DIR, `${file}.csv`);
  if (!fs.existsSync(filePath)) {
    throw new TestDataError(`Test data file not found: ${filePath}`);
  }

  let rows: TestRow[];
  try {
    rows = parse(fs.readFileSync(filePath, 'utf-8'), {
      columns: true, // first line is the header
      bom: true, // files saved from Excel start with a BOM
      trim: true,
      skip_empty_lines: true,
      // A row with more or fewer cells than the header is an error, not silently shifted data.
    });
  } catch (error) {
    throw new TestDataError(`${filePath} is not valid CSV: ${(error as Error).message}`, { cause: error });
  }

  if (rows.length > 0 && !('testId' in rows[0])) {
    throw new TestDataError(`${filePath} has no "testId" column`);
  }

  cache.set(file, rows);
  return rows;
}

/** Replaces {{unique}} and {{id}} with fresh values; the same values in every cell of the row. */
function resolveTokens(row: TestRow, where: string): TestRow {
  const values: Record<string, string> = { unique: randomName(''), id: uniqueId() };
  const resolved: TestRow = {};

  for (const [column, cell] of Object.entries(row)) {
    resolved[column] = cell.replace(/\{\{(\w+)\}\}/g, (_, token: string) => {
      if (!(token in values)) throw new TestDataError(`Unknown token {{${token}}} in ${where}, column "${column}"`);
      return values[token];
    });
  }
  return resolved;
}

/**
 * Strict access, so data mistakes fail at once with a clear TestDataError
 * instead of later as an unclear UI failure:
 *   - a column that is not in the file (typo)  -> error
 *   - a column that is empty for this test     -> error
 * A test only reads the columns it uses, and those must be filled.
 */
function guard(row: TestRow, where: string): TestRow {
  return new Proxy(row, {
    get(target, prop, receiver) {
      if (typeof prop !== 'string' || prop === 'then' || prop === 'toJSON') return Reflect.get(target, prop, receiver);
      if (!(prop in target)) {
        throw new TestDataError(`Column "${prop}" not found in ${where}. Columns: ${Object.keys(target).join(', ')}`);
      }
      const value = Reflect.get(target, prop, receiver) as string;
      if (value === '') throw new TestDataError(`Column "${prop}" is empty in ${where}`);
      return value;
    },
  });
}

/**
 * All rows for a test case. Use it for data-driven tests (one test per row):
 *
 *   for (const data of getTestData('admin', 'TC03')) {
 *     test(`TC03 - adds a Job Title (${data.scenario})`, async ({ page }) => { ... });
 *   }
 *
 * Keep tokens out of test titles: titles must be the same every time the file loads.
 */
export function getTestData(file: string, testId: string): TestRow[] {
  const where = `test-data/${file}.csv (${testId})`;
  const rows = loadFile(file).filter((row) => row.testId === testId);
  if (rows.length === 0) throw new TestDataError(`No rows for ${where}`);
  const resolved = rows.map((row) => resolveTokens(row, where));
  attachToReport(where, resolved);
  return resolved.map((row) => guard(row, where));
}

/**
 * Attaches the data the test used (tokens already filled in) to the test's
 * report, as evidence. Password columns are masked. Does nothing outside a test.
 */
function attachToReport(where: string, rows: TestRow[]) {
  let info;
  try {
    info = test.info();
  } catch {
    return; // called at file level, e.g. to build data-driven tests
  }
  const masked = rows.map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, /password/i.test(k) && v ? '*****' : v])),
  );
  // attachments.push is synchronous, so the readers above can stay synchronous.
  info.attachments.push({
    name: `Test data: ${where}`,
    contentType: 'application/json',
    body: Buffer.from(JSON.stringify(masked.length === 1 ? masked[0] : masked, null, 2)),
  });
}

/** The one row for a test case. Throws if there is none, or more than one. */
export function getTestRow(file: string, testId: string): TestRow {
  const rows = getTestData(file, testId);
  if (rows.length > 1) throw new TestDataError(`Expected 1 row for test-data/${file}.csv (${testId}), found ${rows.length}`);
  return rows[0];
}

/** Splits a "|" list cell: "Admin|PIM" -> ["Admin", "PIM"]. */
export function list(cell: string | undefined): string[] {
  return (cell ?? '').split('|').map((s) => s.trim()).filter(Boolean);
}
