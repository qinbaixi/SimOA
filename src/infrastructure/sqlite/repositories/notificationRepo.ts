import { assertRole } from '../../../core/permissions';
import { INotificationRepository } from '../../../core/repositories';
import { ActorContext, AuditLogItem, NotificationItem } from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

export class SqliteNotificationRepository implements INotificationRepository {
  constructor(private engine: SqliteEngine) {}

  async listNotifications(actor: ActorContext): Promise<NotificationItem[]> {
    const rows = this.engine.queryAll<{
      id: string;
      userId: string;
      title: string;
      body: string;
      category: string;
      targetPage: NotificationItem['targetPage'];
      isRead: number;
      createdAt: string;
    }>(
      `SELECT id, user_id AS userId, title, body, category, target_page AS targetPage,
              is_read AS isRead, created_at AS createdAt
       FROM notifications
       WHERE user_id = ?
       ORDER BY is_read ASC, rowid DESC
       LIMIT 30`,
      [actor.userId]
    );
    return rows.map((r) => ({ ...r, isRead: Boolean(r.isRead) }));
  }

  async markRead(actor: ActorContext, id: string): Promise<void> {
    this.engine.run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [
      id,
      actor.userId
    ]);
  }

  async markAllRead(actor: ActorContext): Promise<void> {
    this.engine.run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [actor.userId]);
  }

  async listAuditLogs(actor: ActorContext, limit = 30): Promise<AuditLogItem[]> {
    assertRole(actor, ['super_admin'], '查看系统操作审计日志');
    return this.engine.queryAll<AuditLogItem>(
      `SELECT id, actor_name AS actorName, actor_role AS actorRole, action, target, detail,
              created_at AS createdAt
       FROM audit_logs
       ORDER BY rowid DESC
       LIMIT ?`,
      [limit]
    );
  }
}
