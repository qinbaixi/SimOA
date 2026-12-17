import {
  assertRole,
  canAccessPage,
  getAllowedPages,
  getDefaultWorkspaceForRole,
  ROLE_LABELS
} from '../../../core/permissions';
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
import { recordAuditLog } from './helpers';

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
      admin: '可查看全部 8 个管理页面，包含组织架构图、招聘管线、全员算薪、人力洞察与审计中心',
      manager: '仅可见工作台、本部门团队（不可见全公司花名册）、假勤、部门审批与目标',
      employee: '仅可见个人工作台、同事通讯录、我的假勤、7 类自助申请与隐私工资条'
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
      pageCount: getAllowedPages(row.role).length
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
      recordAuditLog(this.engine, actor, '调整账号权限', existing.username, `角色变更为 ${ROLE_LABELS[role]}`);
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

  async setUserStatus(
    actor: ActorContext,
    userId: string,
    status: 'active' | 'disabled'
  ): Promise<UserAccountSummary> {
    assertRole(actor, ['super_admin'], '停用或启用系统账号');
    const existing = this.engine.queryOne<{ id: string; username: string }>(
      'SELECT id, username FROM users WHERE id = ?',
      [userId]
    );
    if (!existing) throw new NotFoundError('账号不存在');
    if (existing.username === 'admin' && status === 'disabled') {
      throw new ValidationError('主管理员账号不可停用');
    }

    this.engine.transaction(() => {
      this.engine.run('UPDATE users SET status = ? WHERE id = ?', [status, userId]);
      recordAuditLog(
        this.engine,
        actor,
        status === 'active' ? '启用账号' : '停用账号',
        existing.username,
        status === 'active' ? '已恢复登录权限' : '已禁止登录系统'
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

  async createAccountForEmployee(
    actor: ActorContext,
    employeeId: string,
    username: string,
    role: RoleType
  ): Promise<UserAccountSummary> {
    assertRole(actor, ['super_admin'], '为员工开通登录账号');
    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 2) {
      throw new ValidationError('登录账号至少需要 2 个字符');
    }
    const emp = this.engine.queryOne<{ id: string; name: string }>(
      'SELECT id, name FROM employees WHERE id = ?',
      [employeeId]
    );
    if (!emp) throw new NotFoundError('员工不存在');

    const dupUser = this.engine.queryOne<{ id: string }>(
      'SELECT id FROM users WHERE username = ? OR employee_id = ?',
      [cleanUsername, employeeId]
    );
    if (dupUser) {
      throw new ValidationError('该登录名已存在或该员工已开通账号');
    }

    const userId = 'u-' + Date.now().toString(36);
    const defaults = getDefaultWorkspaceForRole(role);

    this.engine.transaction(() => {
      this.engine.run(
        "INSERT INTO users (id, username, password_hash, role, employee_id, status) VALUES (?, ?, '123456', ?, ?, 'active')",
        [userId, cleanUsername, role, employeeId]
      );
      this.engine.run(
        "INSERT INTO user_preferences (user_id, theme, accent, layout_mode, open_cards_json) VALUES (?, 'light', 'blue', ?, ?)",
        [userId, defaults.layoutMode, JSON.stringify(defaults.openCards)]
      );
      recordAuditLog(
        this.engine,
        actor,
        '开通登录账号',
        `${emp.name} (${cleanUsername})`,
        `初始权限：${ROLE_LABELS[role]}，初始密码 123456`
      );
    });

    const created = this.engine.queryOne<UserAccountSummary>(
      `SELECT u.id, u.username, e.name, u.role, e.department_id AS departmentId,
              d.name AS deptName, u.status, u.employee_id AS employeeId
       FROM users u
       JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE u.id = ?`,
      [userId]
    );
    return created!;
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
      const raw = (JSON.parse(row.open_cards_json) as string[]).map((id) =>
        id === 'design-system' ? 'admin' : id
      ) as PageId[];
      const valid = raw.filter((id) => canAccessPage(role, id));
      if (valid.length > 0) {
        parsedCards = Array.from(new Set(valid));
      }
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
