import initSqlJs from 'sql.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  PermissionDeniedError,
  ValidationError
} from '../../../core/types/domain';
import { createSqliteRepositories } from '../index';
import { seedDemoData } from '../seed';
import { SqliteEngine } from '../sqliteEngine';

describe('SimOA SQLite Repositories & RBAC', () => {
  let engine: SqliteEngine;

  beforeEach(async () => {
    engine = await SqliteEngine.create({ useIndexedDb: false });
  });

  it('authenticates users and persists per-user theme and card preferences', async () => {
    const repos = createSqliteRepositories(engine);

    await expect(repos.auth.login('admin', 'wrong')).rejects.toThrow(ValidationError);

    const admin = await repos.auth.login('admin', '123456');
    expect(admin.role).toBe('super_admin');
    expect(admin.displayName).toBe('陈序');

    await repos.auth.saveUserPreferences(admin.userId, {
      theme: 'warm',
      accent: 'teal',
      layoutMode: 'grid',
      openCards: ['workbench', 'approvals', 'organization']
    });

    const prefs = await repos.auth.getUserPreferences(admin.userId);
    expect(prefs.theme).toBe('warm');
    expect(prefs.accent).toBe('teal');
    expect(prefs.layoutMode).toBe('grid');
    expect(prefs.openCards).toEqual(['workbench', 'approvals', 'organization']);
  });

  it('enforces strict RBAC isolation across employee, manager, and super_admin', async () => {
    const repos = createSqliteRepositories(engine);
    const employee = await repos.auth.login('employee', '123456');
    const manager = await repos.auth.login('manager', '123456');
    const admin = await repos.auth.login('admin', '123456');

    // Employee cannot view full roster, act on approvals, publish payroll, or export DB
    await expect(repos.employees.listEmployees(employee, {})).rejects.toThrow(PermissionDeniedError);
    await expect(repos.employees.getEmployeeProfile(employee, 'emp-2')).rejects.toThrow(
      PermissionDeniedError
    );
    await expect(repos.approvals.actOnApproval(employee, 'apr-101', 'approve')).rejects.toThrow(
      PermissionDeniedError
    );
    await expect(repos.payroll.publishPayrollRun(employee, '2026-12')).rejects.toThrow(
      PermissionDeniedError
    );
    await expect(repos.databaseAdmin.exportSqliteFile(employee)).rejects.toThrow(
      PermissionDeniedError
    );

    // Manager is strictly scoped to own department ('growth')
    const managerRoster = await repos.employees.listEmployees(manager, { departmentId: 'all' });
    expect(managerRoster.items.length).toBeGreaterThan(0);
    expect(managerRoster.items.every((e) => e.departmentId === 'growth')).toBe(true);
    await expect(repos.employees.getEmployeeProfile(manager, 'emp-2')).rejects.toThrow(
      PermissionDeniedError
    );
    await expect(repos.approvals.actOnApproval(manager, 'apr-101', 'approve')).rejects.toThrow(
      PermissionDeniedError
    );

    // Super admin sees all employees
    const adminRoster = await repos.employees.listEmployees(admin, {});
    expect(adminRoster.total).toBeGreaterThan(managerRoster.total);
  });

  it('performs transactional cross-module updates on leave approval, probation approval, and payroll run', async () => {
    const repos = createSqliteRepositories(engine);
    const employee = await repos.auth.login('employee', '123456');
    const admin = await repos.auth.login('admin', '123456');

    // Leave overflow guard
    await expect(
      repos.approvals.submitApproval(employee, {
        category: '请假申请',
        leaveType: 'annual',
        startDate: '2026-12-24',
        days: 20,
        reason: '长假'
      })
    ).rejects.toThrow(ValidationError);

    // Valid leave submission & approval deducts balance
    const beforeBal = await repos.attendance.getLeaveBalances(employee.employeeId, 2026);
    const annualBefore = beforeBal.find((b) => b.leaveType === 'annual')!.remainingDays;

    const req = await repos.approvals.submitApproval(employee, {
      category: '请假申请',
      leaveType: 'annual',
      startDate: '2026-12-22',
      days: 2,
      reason: '个人事务'
    });
    await repos.approvals.actOnApproval(admin, req.id, 'approve', '同意');

    const afterBal = await repos.attendance.getLeaveBalances(employee.employeeId, 2026);
    const annualAfter = afterBal.find((b) => b.leaveType === 'annual')!.remainingDays;
    expect(annualAfter).toBe(Number((annualBefore - 2).toFixed(1)));

    // Probation approval updates employee status & timeline
    await repos.approvals.actOnApproval(admin, 'apr-101', 'approve', '转正通过');
    const profile = await repos.employees.getEmployeeProfile(admin, 'emp-2');
    expect(profile.employmentStatus).toBe('regular');
    expect(profile.events[0].title).toBe('试用期转正生效');

    // Publishing 2026-12 payroll run makes Dec payslip visible to employee
    await repos.payroll.publishPayrollRun(admin, '2026-12');
    const slips = await repos.payroll.listMyPayslips(employee.employeeId);
    expect(slips.some((s) => s.yearMonth === '2026-12')).toBe(true);
  });

  it('exports valid SQLite binary bytes and restores via importSqliteFile', async () => {
    const repos = createSqliteRepositories(engine);
    const admin = await repos.auth.login('admin', '123456');

    await repos.employees.onboardEmployee(admin, {
      name: '顾星辞',
      departmentId: 'design',
      title: '产品运营专员',
      hireDate: '2026-12-16'
    });

    const exported = await repos.databaseAdmin.exportSqliteFile(admin);
    const header = new TextDecoder().decode(exported.slice(0, 16));
    expect(header).toBe('SQLite format 3\0');

    // Reset and verify custom employee disappears, then import exported snapshot back
    await repos.databaseAdmin.resetDemoData(admin);
    const afterReset = await repos.employees.listEmployees(admin, { search: '顾星辞' });
    expect(afterReset.total).toBe(0);

    await repos.databaseAdmin.importSqliteFile(admin, exported);
    const afterImport = await repos.employees.listEmployees(admin, { search: '顾星辞' });
    expect(afterImport.total).toBe(1);
  });

  it('handles announcements creation and per-user read receipts with RBAC', async () => {
    const repos = createSqliteRepositories(engine);
    const admin = await repos.auth.login('admin', '123456');
    const employee = await repos.auth.login('employee', '123456');

    await expect(
      repos.announcements.createAnnouncement(employee, {
        title: '越权公告',
        category: '公司通知',
        content: '不应允许'
      })
    ).rejects.toThrow(PermissionDeniedError);

    const created = await repos.announcements.createAnnouncement(admin, {
      title: '2027 年春节放假及值班安排',
      category: '节假安排',
      content: '请各位同事提前协调项目交付节点并及时提交假期计划。',
      isPinned: true
    });
    expect(created.isPinned).toBe(true);

    const empBefore = await repos.announcements.listAnnouncements(employee);
    const targetBefore = empBefore.find((a) => a.id === created.id)!;
    expect(targetBefore.isRead).toBe(false);
    const initialReadCount = targetBefore.readCount;

    await repos.announcements.markAsRead(employee, created.id);

    const empAfter = await repos.announcements.listAnnouncements(employee);
    const targetAfter = empAfter.find((a) => a.id === created.id)!;
    expect(targetAfter.isRead).toBe(true);
    expect(targetAfter.readCount).toBe(initialReadCount + 1);
  });

  it('enforces recruitment RBAC and atomically converts preboarding candidate to formal employee', async () => {
    const repos = createSqliteRepositories(engine);
    const admin = await repos.auth.login('admin', '123456');
    const manager = await repos.auth.login('manager', '123456');
    const employee = await repos.auth.login('employee', '123456');

    await expect(repos.recruitment.listCandidates(employee)).rejects.toThrow(PermissionDeniedError);
    // Manager is strictly scoped to own department subtree and cannot onboard/create
    const mgrCands = await repos.recruitment.listCandidates(manager);
    expect(mgrCands.every((c) => c.departmentId === 'growth')).toBe(true);
    await expect(repos.recruitment.convertToEmployee(manager, 'cand-1', true)).rejects.toThrow(
      PermissionDeniedError
    );

    const profile = await repos.recruitment.convertToEmployee(admin, 'cand-1', true);
    expect(profile.name).toBe('顾星辞');
    expect(profile.departmentId).toBe('design');
    expect(profile.contracts.length).toBeGreaterThan(0);
    expect(profile.events.some((ev) => ev.eventType === 'onboard')).toBe(true);

    const candidates = await repos.recruitment.listCandidates(admin);
    const converted = candidates.find((c) => c.id === 'cand-1')!;
    expect(converted.stage).toBe('onboarded');

    // Provisioned login account works immediately
    const accounts = await repos.auth.listAccounts(admin);
    const createdAcc = accounts.find((acc) => acc.employeeId === profile.id);
    expect(createdAcc).toBeDefined();
    expect(createdAcc?.status).toBe('active');

    const newSession = await repos.auth.login(createdAcc!.username, '123456');
    expect(newSession.employeeId).toBe(profile.id);
    expect(newSession.role).toBe('employee');
  });

  it('supports unified approval workflows: makeup punch sync, withdrawal, manager self-approval block, and templates', async () => {
    const repos = createSqliteRepositories(engine);
    const admin = await repos.auth.login('admin', '123456');
    const manager = await repos.auth.login('manager', '123456');
    const employee = await repos.auth.login('employee', '123456');

    // 1. Makeup punch sync fixes 2026-12-08 late day
    const calBefore = await repos.attendance.getMonthlyCalendar(employee.employeeId, '2026-12');
    expect(calBefore.find((d) => d.day === 8)?.status).toBe('late');

    const makeupReq = await repos.approvals.submitApproval(employee, {
      category: '异常补卡',
      startDate: '2026-12-08',
      makeupSlot: '上班补卡',
      reason: '地铁故障延误已出站刷卡'
    });
    await repos.approvals.actOnApproval(admin, makeupReq.id, 'approve', '核实通过');

    const calAfter = await repos.attendance.getMonthlyCalendar(employee.employeeId, '2026-12');
    const fixedDay = calAfter.find((d) => d.day === 8)!;
    expect(fixedDay.status).toBe('normal');
    expect(fixedDay.label).toContain('补卡');

    // 2. Withdraw own pending expense request
    const expReq = await repos.approvals.submitApproval(employee, {
      category: '费用报销',
      startDate: '2026-12-16',
      expenseType: '差旅交通',
      amount: 320,
      reason: '客户拜访打车费'
    });
    const withdrawn = await repos.approvals.withdrawApproval(employee, expReq.id);
    expect(withdrawn.status).toBe('withdrawn');

    // 3. Manager self-approval block
    const mgrReq = await repos.approvals.submitApproval(manager, {
      category: '出差外出',
      startDate: '2026-12-23',
      days: 1,
      destination: '杭州',
      reason: '渠道合作伙伴拜访'
    });
    const mgrTodo = await repos.approvals.listApprovals(manager, 'todo');
    const mgrInitiated = await repos.approvals.listApprovals(manager, 'initiated');
    expect(mgrTodo.some((r) => r.id === mgrReq.id)).toBe(false);
    expect(mgrInitiated.some((r) => r.id === mgrReq.id)).toBe(true);
    await expect(repos.approvals.actOnApproval(manager, mgrReq.id, 'approve')).rejects.toThrow(
      PermissionDeniedError
    );

    // 4. Approval template customization reflected in new request
    const tpls = await repos.approvals.listTemplates(admin);
    const leaveTpl = tpls.find((t) => t.category === '请假申请')!;
    await repos.approvals.saveTemplate(admin, {
      id: leaveTpl.id,
      category: '请假申请',
      name: '定制请假流',
      steps: ['直属主管审批', 'HRBP复核', 'CEO终审']
    });
    const customLeave = await repos.approvals.submitApproval(employee, {
      category: '请假申请',
      leaveType: 'annual',
      startDate: '2026-12-28',
      days: 1,
      reason: '个人安排'
    });
    expect(customLeave.steps.map((s) => s.approverName)).toEqual([
      `${employee.displayName} 发起申请`,
      '直属主管审批',
      'HRBP复核',
      'CEO终审'
    ]);
  });

  it('supports salary adjustment, draft bonus payroll editing, OKR lifecycle, safe directory, audit logs & notifications', async () => {
    const repos = createSqliteRepositories(engine);
    const admin = await repos.auth.login('admin', '123456');
    const employee = await repos.auth.login('employee', '123456');

    // Salary adjustment
    const adj = await repos.employees.adjustSalary(admin, 'emp-1', {
      effectiveDate: '2026-12-16',
      newSalary: 28000,
      reason: '年度调薪'
    });
    expect(adj.newSalary).toBe(28000);
    const emp1Profile = await repos.employees.getEmployeeProfile(admin, 'emp-1');
    expect(emp1Profile.baseSalary).toBe(28000);
    expect(emp1Profile.salaryAdjustments.some((s) => s.reason === '年度调薪')).toBe(true);

    // Payroll draft bonus editing & publish preservation
    const lines = await repos.payroll.getPayrollRunLines(admin, '2026-12');
    expect(lines.length).toBeGreaterThan(0);
    const updatedLines = await repos.payroll.updateDraftBonus(admin, '2026-12', 'emp-1', 6000);
    expect(updatedLines.find((l) => l.employeeId === 'emp-1')?.bonus).toBe(6000);

    await repos.payroll.publishPayrollRun(admin, '2026-12');
    const empSlips = await repos.payroll.listMyPayslips('emp-1');
    const decSlip = empSlips.find((s) => s.yearMonth === '2026-12')!;
    expect(decSlip.earningsBreakdown.find((i) => i.name.includes('奖金'))?.amount).toBe(6000);

    // OKR create & delete
    const newOkr = await repos.performance.createObjective(employee, {
      cycle: '2027 Q1',
      title: 'O1：打造设计系统自动化走查工具',
      keyResults: ['KR1：覆盖全部核心页面', 'KR2：主题对比度测试 100% 通过']
    });
    expect(newOkr.keyResults.length).toBe(2);
    const q1Okrs = await repos.performance.listObjectives(employee, '2027 Q1');
    expect(q1Okrs.some((o) => o.id === newOkr.id)).toBe(true);
    await repos.performance.deleteObjective(employee, newOkr.id);
    const q1AfterDelete = await repos.performance.listObjectives(employee, '2027 Q1');
    expect(q1AfterDelete.some((o) => o.id === newOkr.id)).toBe(false);

    // Safe colleague directory excludes salary fields
    const directory = await repos.employees.listColleagueDirectory(employee);
    expect(directory.length).toBeGreaterThan(5);
    expect('baseSalary' in (directory[0] as unknown as Record<string, unknown>)).toBe(false);

    // Audit logs & notifications
    const logs = await repos.notifications.listAuditLogs(admin, 20);
    expect(logs.some((l) => l.action.includes('调薪'))).toBe(true);
    expect(logs.some((l) => l.action.includes('发薪') || l.action.includes('发布'))).toBe(true);

    const empNotifs = await repos.notifications.listNotifications(employee);
    expect(empNotifs.length).toBeGreaterThan(0);
    await repos.notifications.markAllRead(employee);
    const empNotifsRead = await repos.notifications.listNotifications(employee);
    expect(empNotifsRead.every((n) => n.isRead)).toBe(true);
  });

  it('migrates legacy v1 SQLite snapshot to v2 cleanly and preserves compatibility with withdrawn status', async () => {
    const repos = createSqliteRepositories(engine);
    const admin = await repos.auth.login('admin', '123456');

    // Construct an authentic v1 database without v2 tables and with v1 approval_requests CHECK constraint
    const SQL = await initSqlJs();
    const v1Db = new SQL.Database();
    v1Db.exec(`
      CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE departments (id TEXT PRIMARY KEY, name TEXT NOT NULL, parent_id TEXT, manager_id TEXT, headcount_budget INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE employees (id TEXT PRIMARY KEY, employee_no TEXT NOT NULL UNIQUE, name TEXT NOT NULL, avatar TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, department_id TEXT NOT NULL, title TEXT NOT NULL, employment_status TEXT NOT NULL CHECK (employment_status IN ('probation', 'regular', 'resigned')), hire_date TEXT NOT NULL, tenure_text TEXT NOT NULL, manager_name TEXT NOT NULL, location TEXT NOT NULL, base_salary REAL NOT NULL DEFAULT 0, contract_warning TEXT, attendance_today TEXT NOT NULL DEFAULT '在岗正常');
      CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('employee', 'manager', 'super_admin')), employee_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active');
      CREATE TABLE user_preferences (user_id TEXT PRIMARY KEY, theme TEXT NOT NULL DEFAULT 'light', accent TEXT NOT NULL DEFAULT 'blue', layout_mode TEXT NOT NULL DEFAULT 'single', open_cards_json TEXT NOT NULL);
      CREATE TABLE employee_events (id TEXT PRIMARY KEY, employee_id TEXT NOT NULL, event_type TEXT NOT NULL, effective_date TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE contracts (id TEXT PRIMARY KEY, employee_id TEXT NOT NULL, contract_type TEXT NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL, status TEXT NOT NULL);
      CREATE TABLE attendance_records (id TEXT PRIMARY KEY, employee_id TEXT NOT NULL, work_date TEXT NOT NULL, check_in_time TEXT, check_out_time TEXT, status TEXT NOT NULL, note TEXT NOT NULL, UNIQUE(employee_id, work_date));
      CREATE TABLE leave_balances (id TEXT PRIMARY KEY, employee_id TEXT NOT NULL, leave_type TEXT NOT NULL, leave_name TEXT NOT NULL, year INTEGER NOT NULL, total_days REAL NOT NULL, used_days REAL NOT NULL DEFAULT 0, hint TEXT NOT NULL, UNIQUE(employee_id, leave_type, year));
      CREATE TABLE approval_templates (id TEXT PRIMARY KEY, category TEXT NOT NULL, name TEXT NOT NULL, workflow_json TEXT NOT NULL);
      CREATE TABLE approval_requests (id TEXT PRIMARY KEY, template_id TEXT NOT NULL, applicant_id TEXT NOT NULL, applicant_dept_id TEXT NOT NULL, category TEXT NOT NULL, title TEXT NOT NULL, summary_json TEXT NOT NULL, impact_note TEXT NOT NULL, leave_type TEXT, leave_days REAL, start_date TEXT, status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')), created_at TEXT NOT NULL);
      CREATE TABLE approval_steps (id TEXT PRIMARY KEY, request_id TEXT NOT NULL, step_order INTEGER NOT NULL, approver_name TEXT NOT NULL, decision TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', acted_at TEXT NOT NULL DEFAULT '');
      CREATE TABLE payroll_runs (id TEXT PRIMARY KEY, year_month TEXT NOT NULL UNIQUE, status TEXT NOT NULL, headcount INTEGER NOT NULL, total_gross REAL NOT NULL, total_net REAL NOT NULL, published_at TEXT);
      CREATE TABLE payslips (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, employee_id TEXT NOT NULL, year_month TEXT NOT NULL, month_label TEXT NOT NULL, pay_date_label TEXT NOT NULL, gross_pay REAL NOT NULL, deductions REAL NOT NULL, tax REAL NOT NULL, net_pay REAL NOT NULL, earnings_json TEXT NOT NULL, deductions_json TEXT NOT NULL, UNIQUE(run_id, employee_id));
      CREATE TABLE okr_goals (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, cycle TEXT NOT NULL, title TEXT NOT NULL, progress INTEGER NOT NULL DEFAULT 0, key_results_json TEXT NOT NULL);
      INSERT INTO schema_migrations VALUES (1, '2026-12-01T00:00:00.000Z');
    `);
    seedDemoData(v1Db);
    const v1Bytes = v1Db.export();
    v1Db.close();

    // Import v1 snapshot into active engine -> triggers automatic v1 -> v2 migration
    await repos.databaseAdmin.importSqliteFile(admin, v1Bytes);

    const employee = await repos.auth.login('employee', '123456');
    const candidates = await repos.recruitment.listCandidates(admin);
    expect(candidates.length).toBeGreaterThan(0);

    const anns = await repos.announcements.listAnnouncements(employee);
    expect(anns.length).toBeGreaterThan(0);

    // Confirm upgraded CHECK constraint accepts 'withdrawn'
    const newReq = await repos.approvals.submitApproval(employee, {
      category: '用品领用',
      startDate: '2026-12-16',
      assetItem: '人体工学鼠标',
      quantity: 1,
      reason: '旧设备左键双击失灵'
    });
    const withdrawn = await repos.approvals.withdrawApproval(employee, newReq.id);
    expect(withdrawn.status).toBe('withdrawn');
  });
});
