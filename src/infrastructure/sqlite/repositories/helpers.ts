import { ActorContext, PageId } from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

export function nowTimestamp(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function getDepartmentSubtreeIds(engine: SqliteEngine, rootDeptId: string): string[] {
  const all = engine.queryAll<{ id: string; parentId: string | null }>(
    'SELECT id, parent_id AS parentId FROM departments'
  );
  const result = new Set<string>([rootDeptId]);
  let added = true;
  while (added) {
    added = false;
    for (const dept of all) {
      if (dept.parentId && result.has(dept.parentId) && !result.has(dept.id)) {
        result.add(dept.id);
        added = true;
      }
    }
  }
  return Array.from(result);
}

export function recordAuditLog(
  engine: SqliteEngine,
  actor: ActorContext,
  action: string,
  target: string,
  detail: string
): void {
  const id = `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  engine.run(
    `INSERT INTO audit_logs (id, actor_name, actor_role, action, target, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, actor.displayName, actor.role, action, target, detail, nowTimestamp()]
  );
}

export function pushNotificationForUser(
  engine: SqliteEngine,
  userId: string,
  title: string,
  body: string,
  category: string,
  targetPage: PageId
): void {
  const id = `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  engine.run(
    `INSERT INTO notifications (id, user_id, title, body, category, target_page, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [id, userId, title, body, category, targetPage, nowTimestamp()]
  );
}

export function pushNotificationForEmployee(
  engine: SqliteEngine,
  employeeId: string,
  title: string,
  body: string,
  category: string,
  targetPage: PageId
): void {
  const user = engine.queryOne<{ id: string }>(
    "SELECT id FROM users WHERE employee_id = ? AND status = 'active' LIMIT 1",
    [employeeId]
  );
  if (user) {
    pushNotificationForUser(engine, user.id, title, body, category, targetPage);
  }
}
