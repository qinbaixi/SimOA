import { type SqlValue } from 'sql.js';
import { assertRole, getDefaultWorkspaceForRole } from '../../../core/permissions';
import { IEmployeeRepository } from '../../../core/repositories';
import {
  ActorContext,
  AdjustSalaryDto,
  ColleagueDirectoryItem,
  ContractDto,
  ContractRecord,
  EmployeeEvent,
  EmployeeProfile360,
  EmployeeQuery,
  EmployeeSummary,
  LifecycleEventDto,
  NotFoundError,
  OnboardEmployeeDto,
  PageResult,
  PermissionDeniedError,
  SalaryAdjustment,
  UpdateEmployeeDto,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { getDepartmentSubtreeIds, nowTimestamp, recordAuditLog } from './helpers';

interface EmployeeRow {
  id: string;
  employeeNo: string;
  name: string;
  avatar: string;
  email: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  title: string;
  employmentStatus: 'probation' | 'regular' | 'resigned';
  hireDate: string;
  tenureText: string;
  managerName: string;
  location: string;
  baseSalary: number;
  contractWarning: string | null;
  attendanceToday: string;
  contractEndDate: string | null;
  annualRemaining: number | null;
}

function mapSummary(row: EmployeeRow): EmployeeSummary {
  return {
    id: row.id,
    employeeNo: row.employeeNo,
    name: row.name,
    avatar: row.avatar,
    email: row.email,
    phone: row.phone,
    departmentId: row.departmentId,
    departmentName: row.departmentName,
    title: row.title,
    employmentStatus: row.employmentStatus,
    hireDate: row.hireDate,
    tenureText: row.tenureText,
    managerName: row.managerName,
    location: row.location,
    baseSalary: Number(row.baseSalary),
    contractEndDate: row.contractEndDate,
    contractWarning: row.contractWarning,
    annualRemaining: Number(row.annualRemaining ?? 0),
    attendanceToday: row.attendanceToday
  };
}

export class SqliteEmployeeRepository implements IEmployeeRepository {
  constructor(private engine: SqliteEngine) {}

  async listEmployees(
    actor: ActorContext,
    query: EmployeeQuery
  ): Promise<PageResult<EmployeeSummary>> {
    assertRole(actor, ['manager', 'super_admin'], '查看员工花名册');

    const conditions: string[] = ['1 = 1'];
    const params: SqlValue[] = [];

    if (actor.role === 'manager') {
      const ids = getDepartmentSubtreeIds(this.engine, actor.departmentId);
      conditions.push(`e.department_id IN (${ids.map(() => '?').join(', ')})`);
      params.push(...ids);
    } else if (query.departmentId && query.departmentId !== 'all') {
      const ids = getDepartmentSubtreeIds(this.engine, query.departmentId);
      conditions.push(`e.department_id IN (${ids.map(() => '?').join(', ')})`);
      params.push(...ids);
    }

    if (query.status && query.status !== 'all') {
      conditions.push('e.employment_status = ?');
      params.push(query.status);
    }

    if (query.search && query.search.trim()) {
      const like = `%${query.search.trim().toLowerCase()}%`;
      conditions.push(
        '(LOWER(e.name) LIKE ? OR LOWER(e.employee_no) LIKE ? OR LOWER(e.title) LIKE ? OR LOWER(d.name) LIKE ?)'
      );
      params.push(like, like, like, like);
    }

    const whereClause = conditions.join(' AND ');
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.max(1, query.pageSize ?? 50);
    const offset = (page - 1) * pageSize;

    const countRow = this.engine.queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRow?.total ?? 0);

    const rows = this.engine.queryAll<EmployeeRow>(
      `SELECT e.id, e.employee_no AS employeeNo, e.name, e.avatar, e.email, e.phone,
              e.department_id AS departmentId, d.name AS departmentName, e.title,
              e.employment_status AS employmentStatus, e.hire_date AS hireDate,
              e.tenure_text AS tenureText, e.manager_name AS managerName,
              e.location, e.base_salary AS baseSalary,
              e.contract_warning AS contractWarning, e.attendance_today AS attendanceToday,
              (SELECT c.end_date FROM contracts c WHERE c.employee_id = e.id ORDER BY c.start_date DESC LIMIT 1) AS contractEndDate,
              (SELECT lb.total_days - lb.used_days FROM leave_balances lb
               WHERE lb.employee_id = e.id AND lb.leave_type = 'annual' AND lb.year = 2026 LIMIT 1) AS annualRemaining
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE ${whereClause}
       ORDER BY CASE e.employment_status WHEN 'probation' THEN 0 WHEN 'regular' THEN 1 ELSE 2 END, e.hire_date DESC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    return {
      items: rows.map(mapSummary),
      total,
      page,
      pageSize
    };
  }

  async listColleagueDirectory(_actor: ActorContext): Promise<ColleagueDirectoryItem[]> {
    return this.engine.queryAll<ColleagueDirectoryItem>(
      `SELECT e.id, e.name, e.avatar, e.department_id AS departmentId, d.name AS departmentName,
              e.title, e.location, e.email, e.attendance_today AS attendanceToday
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.employment_status != 'resigned'
       ORDER BY d.id, e.hire_date ASC`
    );
  }

  async getEmployeeProfile(actor: ActorContext, id: string): Promise<EmployeeProfile360> {
    const row = this.engine.queryOne<EmployeeRow>(
      `SELECT e.id, e.employee_no AS employeeNo, e.name, e.avatar, e.email, e.phone,
              e.department_id AS departmentId, d.name AS departmentName, e.title,
              e.employment_status AS employmentStatus, e.hire_date AS hireDate,
              e.tenure_text AS tenureText, e.manager_name AS managerName,
              e.location, e.base_salary AS baseSalary,
              e.contract_warning AS contractWarning, e.attendance_today AS attendanceToday,
              (SELECT c.end_date FROM contracts c WHERE c.employee_id = e.id ORDER BY c.start_date DESC LIMIT 1) AS contractEndDate,
              (SELECT lb.total_days - lb.used_days FROM leave_balances lb
               WHERE lb.employee_id = e.id AND lb.leave_type = 'annual' AND lb.year = 2026 LIMIT 1) AS annualRemaining
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.id = ?`,
      [id]
    );

    if (!row) {
      throw new NotFoundError('未找到该员工档案');
    }

    if (actor.role === 'employee' && actor.employeeId !== id) {
      throw new PermissionDeniedError('权限不足：员工仅可查看个人档案');
    }
    if (actor.role === 'manager') {
      const allowedDepts = getDepartmentSubtreeIds(this.engine, actor.departmentId);
      if (!allowedDepts.includes(row.departmentId) && actor.employeeId !== id) {
        throw new PermissionDeniedError('权限不足：主管仅可查看本部门员工档案');
      }
    }

    const events = this.engine.queryAll<EmployeeEvent>(
      `SELECT id, employee_id AS employeeId, event_type AS eventType,
              effective_date AS effectiveDate, title, summary, created_at AS createdAt
       FROM employee_events
       WHERE employee_id = ?
       ORDER BY effective_date DESC, rowid DESC`,
      [id]
    );

    const contracts = this.engine.queryAll<ContractRecord>(
      `SELECT id, employee_id AS employeeId, contract_type AS contractType,
              start_date AS startDate, end_date AS endDate, status
       FROM contracts
       WHERE employee_id = ?
       ORDER BY start_date DESC`,
      [id]
    );

    const salaryAdjustments =
      actor.role === 'super_admin' || actor.employeeId === id
        ? await this.listSalaryAdjustments(actor, id)
        : [];

    return {
      ...mapSummary(row),
      events,
      contracts,
      salaryAdjustments
    };
  }

  async onboardEmployee(
    actor: ActorContext,
    input: OnboardEmployeeDto
  ): Promise<EmployeeProfile360> {
    assertRole(actor, ['super_admin'], '办理新员工入职');
    const name = input.name.trim();
    const title = input.title.trim();
    if (!name || !title) {
      throw new ValidationError('请填写完整的员工姓名与职位名称');
    }

    const dept = this.engine.queryOne<{ id: string; name: string }>(
      'SELECT id, name FROM departments WHERE id = ?',
      [input.departmentId]
    );
    if (!dept) {
      throw new ValidationError('所选部门不存在');
    }

    const empCount = Number(
      this.engine.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM employees')?.cnt ?? 0
    );
    const id = 'emp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
    const employeeNo = `EMP-${1070 + empCount}`;
    const avatar = name.slice(0, 1);
    const status = input.employmentStatus ?? 'probation';
    const hireDate = input.hireDate || '2026-12-16';
    const years = input.contractYears ?? 3;
    const endYear = Number(hireDate.slice(0, 4)) + years;
    const endDate = `${endYear}${hireDate.slice(4)}`;
    const baseSalary = Number(input.baseSalary ?? 18000);

    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO employees (
          id, employee_no, name, avatar, email, phone, department_id, title,
          employment_status, hire_date, tenure_text, manager_name, location,
          base_salary, contract_warning, attendance_today
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          employeeNo,
          name,
          avatar,
          input.email?.trim() || `${employeeNo.toLowerCase()}@simoa.work`,
          input.phone?.trim() || '138-0000-1070',
          dept.id,
          title,
          status,
          hireDate,
          '新入职',
          actor.displayName,
          input.location?.trim() || '上海 · 静安职场',
          baseSalary,
          status === 'probation' ? '新入职试用期（3 个月）' : null,
          '在岗正常'
        ]
      );

      this.engine.run(
        `INSERT INTO employee_events (id, employee_id, event_type, effective_date, title, summary, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          'ev-' + Date.now().toString(36),
          id,
          'onboard',
          hireDate,
          '入职建档',
          `正式加入${dept.name}担任${title}，自动生成初始合同与假期账户`,
          hireDate
        ]
      );

      this.engine.run(
        `INSERT INTO contracts (id, employee_id, contract_type, start_date, end_date, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          'ct-' + Date.now().toString(36),
          id,
          `固定期限劳动合同（${years}年）`,
          hireDate,
          endDate,
          'active'
        ]
      );

      this.engine.run(
        `INSERT INTO leave_balances (id, employee_id, leave_type, leave_name, year, total_days, used_days, hint)
         VALUES (?, ?, 'annual', '年假', 2026, 5.0, 0, '入职按比例核定年假')`,
        [`lb-${id}-annual`, id]
      );
      this.engine.run(
        `INSERT INTO leave_balances (id, employee_id, leave_type, leave_name, year, total_days, used_days, hint)
         VALUES (?, ?, 'comp', '调休假', 2026, 0.0, 0, '来自加班换休')`,
        [`lb-${id}-comp`, id]
      );
      this.engine.run(
        `INSERT INTO leave_balances (id, employee_id, leave_type, leave_name, year, total_days, used_days, hint)
         VALUES (?, ?, 'sick', '带薪病假', 2026, 5.0, 0, '需附二级以上医院证明')`,
        [`lb-${id}-sick`, id]
      );

      if (input.createLoginAccount) {
        const username =
          input.username?.trim().toLowerCase() || employeeNo.toLowerCase().replace('-', '');
        const userId = 'u-' + Date.now().toString(36);
        const defaults = getDefaultWorkspaceForRole('employee');
        this.engine.run(
          "INSERT OR IGNORE INTO users (id, username, password_hash, role, employee_id, status) VALUES (?, ?, '123456', 'employee', ?, 'active')",
          [userId, username, id]
        );
        this.engine.run(
          "INSERT OR IGNORE INTO user_preferences (user_id, theme, accent, layout_mode, open_cards_json) VALUES (?, 'light', 'blue', ?, ?)",
          [userId, defaults.layoutMode, JSON.stringify(defaults.openCards)]
        );
      }

      recordAuditLog(this.engine, actor, '办理员工入职', `${name} (${employeeNo})`, `${dept.name} · ${title}`);
    });

    return this.getEmployeeProfile(actor, id);
  }

  async updateEmployee(
    actor: ActorContext,
    id: string,
    input: UpdateEmployeeDto
  ): Promise<EmployeeSummary> {
    if (actor.role !== 'super_admin' && actor.employeeId !== id) {
      throw new PermissionDeniedError('权限不足：仅管理员或员工本人可修改联系方式');
    }
    const existing = this.engine.queryOne<{ id: string; name: string }>(
      'SELECT id, name FROM employees WHERE id = ?',
      [id]
    );
    if (!existing) throw new NotFoundError('员工不存在');

    this.engine.transaction(() => {
      if (input.phone !== undefined) {
        this.engine.run('UPDATE employees SET phone = ? WHERE id = ?', [input.phone.trim(), id]);
      }
      if (input.email !== undefined) {
        this.engine.run('UPDATE employees SET email = ? WHERE id = ?', [input.email.trim(), id]);
      }
      if (actor.role === 'super_admin') {
        if (input.title !== undefined) {
          this.engine.run('UPDATE employees SET title = ? WHERE id = ?', [input.title.trim(), id]);
        }
        if (input.location !== undefined) {
          this.engine.run('UPDATE employees SET location = ? WHERE id = ?', [
            input.location.trim(),
            id
          ]);
        }
        if (input.baseSalary !== undefined) {
          this.engine.run('UPDATE employees SET base_salary = ? WHERE id = ?', [
            Number(input.baseSalary),
            id
          ]);
        }
      }
      recordAuditLog(this.engine, actor, '更新员工档案', existing.name, '更新基础信息');
    });

    return this.getEmployeeProfile(actor, id);
  }

  async recordLifecycleTransition(
    actor: ActorContext,
    id: string,
    event: LifecycleEventDto
  ): Promise<EmployeeEvent> {
    assertRole(actor, ['super_admin'], '办理人事异动');
    const emp = this.engine.queryOne<{
      id: string;
      name: string;
      departmentId: string;
      title: string;
    }>(
      'SELECT id, name, department_id AS departmentId, title FROM employees WHERE id = ?',
      [id]
    );
    if (!emp) throw new NotFoundError('员工不存在');

    const eventId = 'ev-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    let title = '人事变动';
    let summary = event.note?.trim() || '';

    this.engine.transaction(() => {
      if (event.eventType === 'regularize') {
        title = '办理试用期转正';
        summary = summary || '试用期考核通过，正式转为正式员工';
        this.engine.run(
          "UPDATE employees SET employment_status = 'regular', contract_warning = NULL WHERE id = ?",
          [id]
        );
      } else if (event.eventType === 'transfer') {
        const targetId = event.targetDepartmentId;
        if (!targetId) throw new ValidationError('请选择调岗目标部门');
        const targetDept = this.engine.queryOne<{ id: string; name: string }>(
          'SELECT id, name FROM departments WHERE id = ?',
          [targetId]
        );
        if (!targetDept) throw new ValidationError('目标部门不存在');
        const nextTitle = event.newTitle?.trim() || emp.title;
        title = '部门调岗异动';
        summary = summary || `调入「${targetDept.name}」担任「${nextTitle}」`;
        this.engine.run('UPDATE employees SET department_id = ?, title = ? WHERE id = ?', [
          targetDept.id,
          nextTitle,
          id
        ]);
      } else if (event.eventType === 'resign') {
        title = '离职归档';
        summary = summary || '已完成工作交接并办理离职归档';
        this.engine.run(
          "UPDATE employees SET employment_status = 'resigned', attendance_today = '已离职', contract_warning = NULL WHERE id = ?",
          [id]
        );
        this.engine.run("UPDATE contracts SET status = 'terminated' WHERE employee_id = ?", [id]);
        this.engine.run("UPDATE users SET status = 'disabled' WHERE employee_id = ?", [id]);
      } else if (event.eventType === 'renew_contract') {
        title = '劳动合同续签确认';
        summary = summary || '已续签 3 年期固定期限劳动合同';
        const newEnd = '2029-12-31';
        this.engine.run('UPDATE employees SET contract_warning = NULL WHERE id = ?', [id]);
        this.engine.run(
          "UPDATE contracts SET end_date = ?, status = 'active' WHERE employee_id = ?",
          [newEnd, id]
        );
      }

      this.engine.run(
        `INSERT INTO employee_events (id, employee_id, event_type, effective_date, title, summary, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [eventId, id, event.eventType, event.effectiveDate, title, summary, event.effectiveDate]
      );
      recordAuditLog(this.engine, actor, title, emp.name, summary);
    });

    return {
      id: eventId,
      employeeId: id,
      eventType: event.eventType,
      effectiveDate: event.effectiveDate,
      title,
      summary,
      createdAt: event.effectiveDate
    };
  }

  async upsertContract(
    actor: ActorContext,
    employeeId: string,
    input: ContractDto
  ): Promise<ContractRecord> {
    assertRole(actor, ['super_admin'], '管理劳动合同');
    const emp = this.engine.queryOne<{ name: string }>(
      'SELECT name FROM employees WHERE id = ?',
      [employeeId]
    );
    if (!emp) throw new NotFoundError('员工不存在');
    const id = 'ct-' + Date.now().toString(36);
    this.engine.transaction(() => {
      this.engine.run(
        "UPDATE contracts SET status = 'renewed' WHERE employee_id = ? AND status IN ('active', 'expiring')",
        [employeeId]
      );
      this.engine.run(
        'INSERT INTO contracts (id, employee_id, contract_type, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?)',
        [id, employeeId, input.contractType, input.startDate, input.endDate, 'active']
      );
      this.engine.run('UPDATE employees SET contract_warning = NULL WHERE id = ?', [employeeId]);
      this.engine.run(
        `INSERT INTO employee_events (id, employee_id, event_type, effective_date, title, summary, created_at)
         VALUES (?, ?, 'renew_contract', ?, '签署新劳动合同', ?, ?)`,
        [
          'ev-' + Date.now().toString(36),
          employeeId,
          input.startDate,
          `${input.contractType}（${input.startDate} ~ ${input.endDate}）`,
          input.startDate
        ]
      );
      recordAuditLog(this.engine, actor, '签订/续签合同', emp.name, `${input.contractType} 至 ${input.endDate}`);
    });
    return {
      id,
      employeeId,
      contractType: input.contractType,
      startDate: input.startDate,
      endDate: input.endDate,
      status: 'active'
    };
  }

  async listSalaryAdjustments(
    actor: ActorContext,
    employeeId: string
  ): Promise<SalaryAdjustment[]> {
    if (actor.role !== 'super_admin' && actor.employeeId !== employeeId) {
      throw new PermissionDeniedError('权限不足：仅管理员或员工本人可查看调薪记录');
    }
    const rows = this.engine.queryAll<SalaryAdjustment>(
      `SELECT id, employee_id AS employeeId, effective_date AS effectiveDate,
              previous_salary AS previousSalary, new_salary AS newSalary,
              reason, operator_name AS operatorName, created_at AS createdAt
       FROM salary_adjustments
       WHERE employee_id = ?
       ORDER BY effective_date DESC, rowid DESC`,
      [employeeId]
    );
    return rows.map((r) => ({
      ...r,
      previousSalary: Number(r.previousSalary),
      newSalary: Number(r.newSalary)
    }));
  }

  async adjustSalary(
    actor: ActorContext,
    employeeId: string,
    dto: AdjustSalaryDto
  ): Promise<SalaryAdjustment> {
    assertRole(actor, ['super_admin'], '办理员工定调薪');
    const nextSalary = Number(dto.newSalary);
    if (!Number.isFinite(nextSalary) || nextSalary <= 0) {
      throw new ValidationError('请输入有效的调薪后月薪金额');
    }
    const reason = dto.reason.trim();
    if (!reason) {
      throw new ValidationError('请填写调薪说明');
    }

    const emp = this.engine.queryOne<{ id: string; name: string; baseSalary: number }>(
      'SELECT id, name, base_salary AS baseSalary FROM employees WHERE id = ?',
      [employeeId]
    );
    if (!emp) throw new NotFoundError('员工不存在');

    const prevSalary = Number(emp.baseSalary);
    const id = 'sa-' + Date.now().toString(36);
    const createdAt = nowTimestamp();

    this.engine.transaction(() => {
      this.engine.run('UPDATE employees SET base_salary = ? WHERE id = ?', [
        nextSalary,
        employeeId
      ]);
      this.engine.run(
        `INSERT INTO salary_adjustments (
          id, employee_id, effective_date, previous_salary, new_salary, reason, operator_name, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, employeeId, dto.effectiveDate, prevSalary, nextSalary, reason, actor.displayName, createdAt]
      );
      this.engine.run(
        `INSERT INTO employee_events (id, employee_id, event_type, effective_date, title, summary, created_at)
         VALUES (?, ?, 'salary_adjust', ?, '薪酬调整生效', ?, ?)`,
        [
          'ev-' + Date.now().toString(36),
          employeeId,
          dto.effectiveDate,
          `月度基本薪资由 ¥${prevSalary} 调整至 ¥${nextSalary}（${reason}）`,
          dto.effectiveDate
        ]
      );
      recordAuditLog(
        this.engine,
        actor,
        '办理员工调薪',
        emp.name,
        `¥${prevSalary} -> ¥${nextSalary}（${reason}）`
      );
    });

    return {
      id,
      employeeId,
      effectiveDate: dto.effectiveDate,
      previousSalary: prevSalary,
      newSalary: nextSalary,
      reason,
      operatorName: actor.displayName,
      createdAt
    };
  }
}
