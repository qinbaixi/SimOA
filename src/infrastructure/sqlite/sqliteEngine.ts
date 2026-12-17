import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from 'sql.js';
import { ValidationError } from '../../core/types/domain';
import {
  clearSqliteSnapshot,
  loadSqliteSnapshot,
  saveSqliteSnapshot
} from './idbStore';
import { runMigrations } from './migrations';
import { seedDemoData, seedV2DemoData } from './seed';

const SQLITE_HEADER = 'SQLite format 3\0';

export class SqliteEngine {
  private SQL: SqlJsStatic;
  private db: Database;
  private transactionDepth = 0;
  private lastSavedAt: string | null = null;
  private persistChain: Promise<void> = Promise.resolve();

  private constructor(SQL: SqlJsStatic, db: Database, lastSavedAt: string | null) {
    this.SQL = SQL;
    this.db = db;
    this.lastSavedAt = lastSavedAt;
  }

  static async create(options?: { useIndexedDb?: boolean }): Promise<SqliteEngine> {
    const useIdb = options?.useIndexedDb ?? typeof window !== 'undefined';
    const isBrowser = typeof window !== 'undefined';
    const SQL = await initSqlJs(
      isBrowser
        ? {
            locateFile: () => `${import.meta.env.BASE_URL}sql-wasm.wasm`
          }
        : undefined
    );

    let snapshot: { bytes: Uint8Array; savedAt: string | null } | null = null;
    if (useIdb) {
      snapshot = await loadSqliteSnapshot();
    }

    let db: Database;
    let initialPersistNeeded = false;
    if (snapshot?.bytes) {
      try {
        db = new SQL.Database(snapshot.bytes);
      } catch {
        db = new SQL.Database();
        initialPersistNeeded = true;
      }
    } else {
      db = new SQL.Database();
      initialPersistNeeded = true;
    }

    db.exec('PRAGMA foreign_keys = ON;');
    const prevVersion = (() => {
      try {
        return Number(db.exec('SELECT MAX(version) FROM schema_migrations')[0]?.values?.[0]?.[0] ?? 0);
      } catch {
        return 0;
      }
    })();

    runMigrations(db);
    seedDemoData(db);
    seedV2DemoData(db);

    const engine = new SqliteEngine(SQL, db, snapshot?.savedAt ?? null);
    if (useIdb && (initialPersistNeeded || prevVersion < 2)) {
      await engine.persistNow();
    }
    return engine;
  }

  getLastSavedAt(): string | null {
    return this.lastSavedAt;
  }

  queryAll<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as unknown as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T | null {
    const rows = this.queryAll<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  run(sql: string, params: SqlValue[] = []): void {
    this.db.run(sql, params);
    if (this.transactionDepth === 0) {
      this.schedulePersist();
    }
  }

  transaction<T>(fn: () => T): T {
    const isOuter = this.transactionDepth === 0;
    const spName = `sp_${this.transactionDepth}`;
    this.db.exec(isOuter ? 'BEGIN TRANSACTION;' : `SAVEPOINT ${spName};`);
    this.transactionDepth += 1;
    try {
      const result = fn();
      this.transactionDepth -= 1;
      this.db.exec(isOuter ? 'COMMIT;' : `RELEASE SAVEPOINT ${spName};`);
      if (isOuter) {
        this.schedulePersist();
      }
      return result;
    } catch (err) {
      this.transactionDepth = Math.max(0, this.transactionDepth - 1);
      try {
        this.db.exec(isOuter ? 'ROLLBACK;' : `ROLLBACK TO SAVEPOINT ${spName};`);
      } catch {
        // Ignore rollback errors if connection already rolled back
      }
      throw err;
    }
  }

  exportBytes(): Uint8Array {
    return this.db.export();
  }

  async importBytes(bytes: Uint8Array): Promise<void> {
    if (bytes.length < 16) {
      throw new ValidationError('导入失败：文件不是有效的 SQLite 数据库文件');
    }
    const header = new TextDecoder().decode(bytes.slice(0, 16));
    if (header !== SQLITE_HEADER) {
      throw new ValidationError('导入失败：文件头校验未通过，请选择标准 .sqlite 文件');
    }

    let candidate: Database;
    try {
      candidate = new this.SQL.Database(bytes);
      candidate.exec('PRAGMA foreign_keys = ON;');
      const tables = candidate
        .exec("SELECT name FROM sqlite_master WHERE type='table'")
        .flatMap((r) => r.values.map((v) => String(v[0])));
      for (const reqTable of ['users', 'employees', 'departments', 'approval_requests']) {
        if (!tables.includes(reqTable)) {
          throw new ValidationError(`导入失败：数据库缺少核心业务表「${reqTable}」`);
        }
      }
      runMigrations(candidate);
      seedV2DemoData(candidate);
    } catch (err) {
      if (err instanceof ValidationError) throw err;
      throw new ValidationError('导入失败：无法解析该 SQLite 文件内容');
    }

    this.db.close();
    this.db = candidate;
    await this.persistNow();
  }

  async resetDemoData(): Promise<void> {
    await clearSqliteSnapshot();
    this.db.close();
    this.db = new this.SQL.Database();
    this.db.exec('PRAGMA foreign_keys = ON;');
    runMigrations(this.db);
    seedDemoData(this.db);
    seedV2DemoData(this.db);
    await this.persistNow();
  }

  async flushPersistence(): Promise<void> {
    await this.persistChain;
  }

  private schedulePersist(): void {
    const bytes = this.db.export();
    this.persistChain = this.persistChain
      .then(async () => {
        this.lastSavedAt = await saveSqliteSnapshot(bytes);
      })
      .catch(() => {
        // Keep in-memory operations resilient when storage is restricted
      });
  }

  private async persistNow(): Promise<void> {
    const bytes = this.db.export();
    this.lastSavedAt = await saveSqliteSnapshot(bytes);
  }
}
