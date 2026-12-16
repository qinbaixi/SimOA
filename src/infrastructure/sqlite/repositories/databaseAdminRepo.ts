import { assertRole } from '../../../core/permissions';
import { IDatabaseAdminRepository } from '../../../core/repositories';
import { ActorContext, DatabaseStatus } from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

export class SqliteDatabaseAdminRepository implements IDatabaseAdminRepository {
  constructor(private engine: SqliteEngine) {}

  async getStorageStatus(actor: ActorContext): Promise<DatabaseStatus> {
    assertRole(actor, ['super_admin'], '查看本地 SQLite 存储状态');
    const bytes = this.engine.exportBytes();
    const tableRow = this.engine.queryOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    );
    const empRow = this.engine.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM employees');
    const aprRow = this.engine.queryOne<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM approval_requests'
    );

    return {
      engine: 'sql.js (SQLite 3 WASM)',
      persistence: typeof indexedDB !== 'undefined' ? 'IndexedDB 自动二进制持久化' : '内存模式',
      dbSizeBytes: bytes.byteLength,
      totalTables: Number(tableRow?.cnt ?? 0),
      employeeCount: Number(empRow?.cnt ?? 0),
      approvalCount: Number(aprRow?.cnt ?? 0),
      lastSavedAt: this.engine.getLastSavedAt()
    };
  }

  async exportSqliteFile(actor: ActorContext): Promise<Uint8Array> {
    assertRole(actor, ['super_admin'], '导出 .sqlite 数据库文件');
    return this.engine.exportBytes();
  }

  async importSqliteFile(actor: ActorContext, bytes: Uint8Array): Promise<void> {
    assertRole(actor, ['super_admin'], '导入 .sqlite 数据库备份');
    await this.engine.importBytes(bytes);
  }

  async resetDemoData(actor: ActorContext): Promise<void> {
    assertRole(actor, ['super_admin'], '重置内置演示数据');
    await this.engine.resetDemoData();
  }
}
