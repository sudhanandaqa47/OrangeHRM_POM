import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseError, errorText } from '../errors';
import { log } from '../logger';
import { retry } from '../resilience';
import { DbConfig, loadDbConfig } from './dbConfig';

/**
 * MySQL client (OrangeHRM runs on MySQL/MariaDB).
 *
 * - One connection pool per worker, created on first use (DbClient.get()).
 * - Parameterized queries only: values go in `params`, never into the SQL text,
 *   so test data can't break or inject into a query.
 * - Connection errors are retried; SQL errors are not (retrying won't fix them).
 * - Every failure is a DatabaseError naming the query; values are not logged.
 * - Call DbClient.close() when done (e.g. in afterAll), so the worker can exit.
 *
 *   const db = DbClient.get();
 *   const rows = await db.query<{ emp_firstname: string }>('SELECT emp_firstname FROM hs_hr_employee WHERE employee_id = ?', [id]);
 */
type Params = (string | number | boolean | Date | null)[];

const CONNECTION_ERRORS = /ECONNREFUSED|ECONNRESET|ETIMEDOUT|PROTOCOL_CONNECTION_LOST|ER_CON_COUNT_ERROR|EPIPE/;

export class DbClient {
  private static instance: DbClient | undefined;
  private readonly pool: Pool;

  private constructor(config: DbConfig) {
    this.pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      connectionLimit: config.connectionLimit,
      connectTimeout: config.timeoutMs,
      waitForConnections: true,
      dateStrings: true, // dates come back as text, exactly as stored
    });
    log.info(`Database pool created for ${config.user}@${config.host}:${config.port}/${config.database}`);
  }

  /** The worker's client. Throws a DatabaseError if the DB_* settings are missing. */
  static get(): DbClient {
    DbClient.instance ??= new DbClient(loadDbConfig());
    return DbClient.instance;
  }

  static async close() {
    if (!DbClient.instance) return;
    await DbClient.instance.pool.end();
    DbClient.instance = undefined;
    log.info('Database pool closed');
  }

  /** Runs once to check the database is reachable (e.g. in a health check). */
  async ping() {
    await this.run('SELECT 1', [], (conn) => conn.query('SELECT 1'));
  }

  /** SELECT: all rows. */
  async query<T extends object = Record<string, unknown>>(sql: string, params: Params = []): Promise<T[]> {
    const [rows] = await this.run(sql, params, (conn) => conn.query<RowDataPacket[]>(sql, params));
    return rows as T[];
  }

  /** SELECT expecting exactly one row. Throws if there are none or several. */
  async queryOne<T extends object = Record<string, unknown>>(sql: string, params: Params = []): Promise<T> {
    const rows = await this.query<T>(sql, params);
    if (rows.length !== 1) throw new DatabaseError(`Expected 1 row, got ${rows.length}: ${shortSql(sql)}`);
    return rows[0];
  }

  /** SELECT expecting zero or one row. */
  async queryOptional<T extends object = Record<string, unknown>>(sql: string, params: Params = []): Promise<T | undefined> {
    const rows = await this.query<T>(sql, params);
    if (rows.length > 1) throw new DatabaseError(`Expected at most 1 row, got ${rows.length}: ${shortSql(sql)}`);
    return rows[0];
  }

  /** INSERT / UPDATE / DELETE: returns affected rows and the new id (for inserts). */
  async execute(sql: string, params: Params = []): Promise<{ affectedRows: number; insertId: number }> {
    const [result] = await this.run(sql, params, (conn) => conn.execute<ResultSetHeader>(sql, params));
    return { affectedRows: result.affectedRows, insertId: result.insertId };
  }

  /**
   * Runs several statements as one unit: all are saved, or (on any error) none.
   *   await db.transaction(async (tx) => { await tx.execute(...); await tx.execute(...); });
   */
  async transaction<T>(work: (tx: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await this.connect();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback().catch((e) => log.error(`Rollback failed: ${errorText(e)}`));
      throw error instanceof DatabaseError ? error : new DatabaseError(`Transaction rolled back: ${errorText(error)}`, { cause: error });
    } finally {
      conn.release();
    }
  }

  /** Polls until the query returns at least one row (for data the app writes in the background). */
  async waitForRow<T extends object = Record<string, unknown>>(
    sql: string, params: Params = [], { timeoutMs = 15_000, intervalMs = 1_000 } = {},
  ): Promise<T> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const rows = await this.query<T>(sql, params);
      if (rows.length) return rows[0];
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    throw new DatabaseError(`No row within ${timeoutMs} ms: ${shortSql(sql)}`);
  }

  private async connect(): Promise<PoolConnection> {
    try {
      return await retry('connect to the database', () => this.pool.getConnection(), {
        retryIf: (e) => CONNECTION_ERRORS.test(errorText(e)) || CONNECTION_ERRORS.test(String((e as { code?: string }).code)),
      });
    } catch (error) {
      throw new DatabaseError(`Could not connect to the database: ${errorText(error)}`, { cause: error });
    }
  }

  private async run<R>(sql: string, params: Params, action: (conn: PoolConnection) => Promise<R>): Promise<R> {
    const conn = await this.connect();
    const started = Date.now();
    try {
      const result = await action(conn);
      log.info(`DB ${shortSql(sql)} (${params.length} params, ${Date.now() - started} ms)`);
      return result;
    } catch (error) {
      log.error(`DB query failed: ${shortSql(sql)}: ${errorText(error)}`);
      throw new DatabaseError(`Query failed: ${shortSql(sql)}\n  Cause: ${errorText(error)}`, { cause: error });
    } finally {
      conn.release();
    }
  }
}

/** SQL on one line, cut to 150 characters, for logs and errors. */
function shortSql(sql: string): string {
  const oneLine = sql.replace(/\s+/g, ' ').trim();
  return oneLine.length > 150 ? `${oneLine.slice(0, 147)}...` : oneLine;
}
