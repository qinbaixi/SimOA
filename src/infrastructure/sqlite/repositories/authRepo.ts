import { getDefaultWorkspaceForRole, ROLE_LABELS, assertRole, canAccessPage } from '../../../core/permissions';
import { IAuthRepository } from '../../../core/repositories';
import {
  ActorContext,
  DemoAccountCard,
  LayoutMode,
  NotFoundError,
  PageId,
  PermissionDeniedError,
  RoleType,
  SessionUser,
  UserAccountSummary,
  UserPreferences,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

const SESSION_KEY = 'simoa_active_user_id';

interface UserJoinRow {
  userId: string;
  username: string;
  passwordHash: string;
  role: RoleType;
  userStatus: 'active' | 'disabled';
  employeeId: string;
  departmentId: string;
  deptName: string;
  displayName: string;
  title: string;
  avatar: string;
}

export class SqliteAuthRepository implements IAuthRepository {
  private memoryUserId: string | null = null;

  constructor(private engine: SqliteEngine) {}

  private readStoredUserId(): string | null {
    try {
      if (typeof sessionStorage !== 'undefined') {
        return sessionStorage.getItem(SESSION_KEY) ?? this.memoryUserId;
      }
    } catch {
      // Fallback to memoryUserId when storage is restricted
    }
    return this.memoryUserId;
  }

  private writeStoredUserId(userId: string | null): void {
    this.memoryUserId = userId;
    try {
      if (typeof sessionStorage !== 'undefined') {
        if (userId) {
          sessionStorage.setItem(SESSION_KEY, userId);
        } else {
          sessionStorage.removeItem(SESSION_KEY);
        }
      }
    } catch {
      // Fallback to memoryUserId when storage is restricted
    }
  }

  private mapRowToSessionUser(row: UserJoinRow): SessionUser {
    return {
      userId: row.userId,
      username: row.username,
      role: row.role,
      roleLabel: ROLE_LABELS[row.role],
      employeeId: row.employeeId,
      departmentId: row.departmentId,
      deptName: row.deptName,
      displayName: row.displayName,
      title: row.title,
      avatar: row.avatar
    };
  }

  async listDemoAccounts(): Promise<DemoAccountCard[]> {
    const descriptions: Record<string, string> = {
      admin: '可查看全部 7 个管理页面，默认双卡并排，支持多页面卡片并行与账号权限管理',
      manager: '仅可见工作台、本部门团队（不可见全公司花名册）、假勤、团队审批与目标',
      employee: '仅可见个人工作台、我的假勤、我的审批记录与我的隐私工资条，界面极简零干扰'
    };
    const rows = this.engine.queryAll<UserJoinRow>(
      `SELECT u.id AS userId, u.username, u.password_hash AS passwordHash, u.role, u.status AS userStatus,
              u.employee_id AS employeeId, e.department_id AS departmentId, d.name AS deptName,
              e.name AS displayName, e.title, e.avatar
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE u.username IN ('admin', 'manager', 'employee')
       ORDER BY CASE u.username WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END`
    );

    return rows.map((row) => ({
      username: row.username,
      passwordHint: '123456',
      name: row.displayName,
      avatar: row.avatar,
      role: row.role,
      roleLabel: ROLE_LABELS[row.role],
      deptName: row.deptName,
      title: row.title,
      summary: descriptions[row.username] ?? '点击体验该角色工作区',
      pageCount: row.role === 'super_admin' ? 7 : row.role === 'manager' ? 5 : 4
    }));
  }

  async login(username: string, password: string): Promise<SessionUser> {
    const cleanUser = username.trim();
    if (!cleanUser) {
      throw new ValidationError('请输入登录账号');
    }
    const row = this.engine.queryOne<UserJoinRow>(
      `SELECT u.id AS userId, u.username, u.password_hash AS passwordHash, u.role, u.status AS userStatus,
              u.employee_id AS employeeId, e.department_id AS departmentId, d.name AS deptName,
              e.name AS displayName, e.title, e.avatar
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE u.username = ?`,
      [cleanUser]
    );
    if (!row) {
      throw new ValidationError('未找到该账号，请输入 admin、manager 或 employee');
    }
    if (row.userStatus !== 'active') {
      throw new PermissionDeniedError('该账号已被停用，请联系管理员');
    }
    if (password !== row.passwordHash) {
      throw new ValidationError('密码错误，演示账号默认密码为 123456');
    }
    this.writeStoredUserId(row.userId);
    return this.mapRowToSessionUser(row);
  }

  async logout(): Promise<void> {
    this.writeStoredUserId(null);
  }

  async getCurrentUser(): Promise<SessionUser | null> {
    const storedId = this.readStoredUserId();
    if (!storedId) return null;
    const row = this.engine.queryOne<UserJoinRow>(
      `SELECT u.id AS userId, u.username, u.password_hash AS passwordHash, u.role, u.status AS userStatus,
              u.employee_id AS employeeId, e.department_id AS departmentId, d.name AS deptName,
              e.name AS displayName, e.title, e.avatar
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE u.id = ? AND u.status = 'active'`,
      [storedId]
    );
    if (!row) {
      this.writeStoredUserId(null);
      return null;
    }
    return this.mapRowToSessionUser(row);
  }

  async listAccounts(actor: ActorContext): Promise<UserAccountSummary[]> {
    assertRole(actor, ['super_admin'], '查看账号权限列表');
    return this.engine.queryAll<UserAccountSummary>(
      `SELECT u.id, u.username, e.name, u.role, e.department_id AS departmentId,
              d.name AS deptName, u.status, u.employee_id AS employeeId
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id
       ORDER BY CASE u.role WHEN 'super_admin' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END, e.name`
    );
  }

  async updateUserRole(
    actor: ActorContext,
    userId: string,
    role: RoleType
  ): Promise<UserAccountSummary> {
    assertRole(actor, ['super_admin'], '修改账号权限级别');
    const existing = this.engine.queryOne<{ id: string; username: string; role: RoleType }>(
      'SELECT id, username, role FROM users WHERE id = ?',
      [userId]
    );
    if (!existing) {
      throw new NotFoundError('账号不存在');
    }
    if (existing.username === 'admin' && role !== 'super_admin') {
      throw new ValidationError('主管理员账号不可降级，以防系统权限锁死');
    }

    const defaults = getDefaultWorkspaceForRole(role);
    this.engine.transaction(() => {
      this.engine.run('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
      this.engine.run(
        'UPDATE user_preferences SET layout_mode = ?, open_cards_json = ? WHERE user_id = ?',
        [defaults.layoutMode, JSON.stringify(defaults.openCards), userId]
      );
    });

    const updated = this.engine.queryOne<UserAccountSummary>(
      `SELECT u.id, u.username, e.name, u.role, e.department_id AS departmentId,
              d.name AS deptName, u.status, u.employee_id AS employeeId
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE u.id = ?`,
      [userId]
    );
    if (!updated) throw new NotFoundError('账号不存在');
    return updated;
  }

  async getUserPreferences(userId: string): Promise<UserPreferences> {
    const user = this.engine.queryOne<{ role: RoleType }>('SELECT role FROM users WHERE id = ?', [
      userId
    ]);
    const role: RoleType = user?.role ?? 'employee';
    const defaults = getDefaultWorkspaceForRole(role);

    const row = this.engine.queryOne<{
      user_id: string;
      theme: 'light' | 'warm' | 'dark';
      accent: 'blue' | 'teal' | 'amber';
      layout_mode: LayoutMode;
      open_cards_json: string;
    }>('SELECT * FROM user_preferences WHERE user_id = ?', [userId]);

    if (!row) {
      return {
        userId,
        theme: 'light',
        accent: 'blue',
        layoutMode: defaults.layoutMode,
        openCards: defaults.openCards
      };
    }

    let parsedCards: PageId[] = defaults.openCards;
    try {
      const raw = JSON.parse(row.open_cards_json) as PageId[];
      const valid = raw.filter((id) => canAccessPage(role, id));
      if (valid.length > 0) parsedCards = valid;
    } catch {
      parsedCards = defaults.openCards;
    }

    return {
      userId: row.user_id,
      theme: row.theme,
      accent: row.accent,
      layoutMode: row.layout_mode,
      openCards: parsedCards
    };
  }

  async saveUserPreferences(
    userId: string,
    prefs: Partial<UserPreferences>
  ): Promise<UserPreferences> {
    const current = await this.getUserPreferences(userId);
    const next: UserPreferences = {
      userId,
      theme: prefs.theme ?? current.theme,
      accent: prefs.accent ?? current.accent,
      layoutMode: prefs.layoutMode ?? current.layoutMode,
      openCards: prefs.openCards ?? current.openCards
    };
    this.engine.run(
      `INSERT INTO user_preferences (user_id, theme, accent, layout_mode, open_cards_json)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         theme = excluded.theme,
         accent = excluded.accent,
         layout_mode = excluded.layout_mode,
         open_cards_json = excluded.open_cards_json`,
      [userId, next.theme, next.accent, next.layoutMode, JSON.stringify(next.openCards)]
    );
    return next;
  }
}
