import { assertRole } from '../../../core/permissions';
import { IAnnouncementRepository } from '../../../core/repositories';
import {
  ActorContext,
  Announcement,
  CreateAnnouncementDto,
  NotFoundError,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { pushNotificationForUser, recordAuditLog } from './helpers';

interface AnnouncementRow {
  id: string;
  title: string;
  category: Announcement['category'];
  content: string;
  isPinned: number;
  authorName: string;
  publishedAt: string;
  readByJson: string;
}

export class SqliteAnnouncementRepository implements IAnnouncementRepository {
  constructor(private engine: SqliteEngine) {}

  private mapRow(row: AnnouncementRow, userId: string): Announcement {
    let readBy: string[] = [];
    try {
      readBy = JSON.parse(row.readByJson) as string[];
    } catch {
      readBy = [];
    }
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      content: row.content,
      isPinned: Boolean(row.isPinned),
      authorName: row.authorName,
      publishedAt: row.publishedAt,
      isRead: readBy.includes(userId),
      readCount: readBy.length
    };
  }

  async listAnnouncements(actor: ActorContext): Promise<Announcement[]> {
    const rows = this.engine.queryAll<AnnouncementRow>(
      `SELECT id, title, category, content, is_pinned AS isPinned, author_name AS authorName,
              published_at AS publishedAt, read_by_json AS readByJson
       FROM announcements
       ORDER BY is_pinned DESC, published_at DESC, rowid DESC`
    );
    return rows.map((r) => this.mapRow(r, actor.userId));
  }

  async createAnnouncement(
    actor: ActorContext,
    dto: CreateAnnouncementDto
  ): Promise<Announcement> {
    assertRole(actor, ['super_admin'], '发布公司公告');
    const title = dto.title.trim();
    const content = dto.content.trim();
    if (!title || !content) {
      throw new ValidationError('请填写公告标题与正文内容');
    }

    const id = 'ann-' + Date.now().toString(36);
    const today = new Date().toISOString().slice(0, 10);
    const readBy = [actor.userId];

    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO announcements (id, title, category, content, is_pinned, author_name, published_at, read_by_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          title,
          dto.category,
          content,
          dto.isPinned ? 1 : 0,
          actor.displayName,
          today,
          JSON.stringify(readBy)
        ]
      );

      const activeUsers = this.engine.queryAll<{ id: string }>(
        "SELECT id FROM users WHERE status = 'active' AND id != ?",
        [actor.userId]
      );
      for (const u of activeUsers) {
        pushNotificationForUser(
          this.engine,
          u.id,
          `新公告：${title}`,
          content.slice(0, 64),
          dto.category,
          'workbench'
        );
      }

      recordAuditLog(this.engine, actor, '发布公司公告', title, `分类：${dto.category}`);
    });

    const created = this.engine.queryOne<AnnouncementRow>(
      `SELECT id, title, category, content, is_pinned AS isPinned, author_name AS authorName,
              published_at AS publishedAt, read_by_json AS readByJson
       FROM announcements WHERE id = ?`,
      [id]
    );
    if (!created) throw new NotFoundError('公告创建失败');
    return this.mapRow(created, actor.userId);
  }

  async markAsRead(actor: ActorContext, announcementId: string): Promise<void> {
    const row = this.engine.queryOne<{ readByJson: string }>(
      'SELECT read_by_json AS readByJson FROM announcements WHERE id = ?',
      [announcementId]
    );
    if (!row) return;
    let readBy: string[] = [];
    try {
      readBy = JSON.parse(row.readByJson) as string[];
    } catch {
      readBy = [];
    }
    if (!readBy.includes(actor.userId)) {
      readBy.push(actor.userId);
      this.engine.run('UPDATE announcements SET read_by_json = ? WHERE id = ?', [
        JSON.stringify(readBy),
        announcementId
      ]);
    }
  }

  async deleteAnnouncement(actor: ActorContext, announcementId: string): Promise<void> {
    assertRole(actor, ['super_admin'], '删除公司公告');
    const existing = this.engine.queryOne<{ title: string }>(
      'SELECT title FROM announcements WHERE id = ?',
      [announcementId]
    );
    if (!existing) throw new NotFoundError('公告不存在');
    this.engine.transaction(() => {
      this.engine.run('DELETE FROM announcements WHERE id = ?', [announcementId]);
      recordAuditLog(this.engine, actor, '删除公司公告', existing.title, '已从公告栏移除');
    });
  }
}
