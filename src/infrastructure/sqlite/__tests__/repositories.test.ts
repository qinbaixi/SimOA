import { beforeEach, describe, expect, it } from 'vitest';
import {
  PermissionDeniedError,
  ValidationError
} from '../../../core/types/domain';
import { createSqliteRepositories } from '../index';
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
});
