import { assertRole } from '../../../core/permissions';
import { IAnalyticsRepository } from '../../../core/repositories';
import {
  ActorContext,
  DashboardAlert,
  DashboardOverview,
  HrInsightsData
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { getDepartmentSubtreeIds } from './helpers';

export class SqliteAnalyticsRepository implements IAnalyticsRepository {
  constructor(private engine: SqliteEngine) {}

  async getOverviewMetrics(actor: ActorContext): Promise<DashboardOverview> {
    const empRows = this.engine.queryAll<{
      id: string;
      name: string;
      departmentId: string;
      departmentName: string;
      employmentStatus: 'probation' | 'regular' | 'resigned';
      hireDate: string;
      contractWarning: string | null;
      attendanceToday: string;
    }>(
      `SELECT e.id, e.name, e.department_id AS departmentId, d.name AS departmentName,
              e.employment_status AS employmentStatus, e.hire_date AS hireDate,
              e.contract_warning AS contractWarning, e.attendance_today AS attendanceToday
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.employment_status != 'resigned'`
    );

    const activeEmployees = empRows.length;
    const regularEmployees = empRows.filter((e) => e.employmentStatus === 'regular').length;
    const probationEmployees = empRows.filter((e) => e.employmentStatus === 'probation').length;
    const newHiresThisMonth = empRows.filter((e) => e.hireDate.startsWith('2026-12')).length;

    const managerSubtree =
      actor.role === 'manager'
        ? new Set(getDepartmentSubtreeIds(this.engine, actor.departmentId))
        : null;

    let pendingApprovals = 0;
    if (actor.role === 'super_admin') {
      pendingApprovals = Number(
        this.engine.queryOne<{ cnt: number }>(
          "SELECT COUNT(*) AS cnt FROM approval_requests WHERE status = 'pending'"
        )?.cnt ?? 0
      );
    } else if (actor.role === 'manager' && managerSubtree) {
      const ids = Array.from(managerSubtree);
      pendingApprovals = Number(
        this.engine.queryOne<{ cnt: number }>(
          `SELECT COUNT(*) AS cnt FROM approval_requests
           WHERE status = 'pending' AND applicant_dept_id IN (${ids.map(() => '?').join(', ')})
             AND applicant_id != ?`,
          [...ids, actor.employeeId]
        )?.cnt ?? 0
      );
    } else {
      pendingApprovals = Number(
        this.engine.queryOne<{ cnt: number }>(
          "SELECT COUNT(*) AS cnt FROM approval_requests WHERE status = 'pending' AND applicant_id = ?",
          [actor.employeeId]
        )?.cnt ?? 0
      );
    }

    const teamMembers = managerSubtree
      ? empRows.filter((e) => managerSubtree.has(e.departmentId))
      : empRows.filter((e) => e.departmentId === actor.departmentId);
    const teamOnDutyToday = teamMembers.filter((e) => e.attendanceToday === '在岗正常').length;

    const alerts: DashboardAlert[] =
      actor.role === 'super_admin'
        ? empRows
            .filter((e) => Boolean(e.contractWarning))
            .map((e) => ({
              id: `alert-${e.id}`,
              employeeId: e.id,
              employeeName: e.name,
              departmentName: e.departmentName,
              kind: e.employmentStatus === 'probation' ? 'probation' : 'contract',
              message: e.contractWarning!
            }))
        : actor.role === 'manager'
        ? teamMembers
            .filter((e) => Boolean(e.contractWarning))
            .map((e) => ({
              id: `alert-${e.id}`,
              employeeId: e.id,
              employeeName: e.name,
              departmentName: e.departmentName,
              kind: e.employmentStatus === 'probation' ? 'probation' : 'contract',
              message: e.contractWarning!
            }))
        : [];

    const onDutyAll = empRows.filter((e) => e.attendanceToday === '在岗正常').length;
    const attendanceRate =
      activeEmployees > 0 ? Number(((onDutyAll / activeEmployees) * 100).toFixed(1)) : 100;

    return {
      role: actor.role,
      activeEmployees,
      regularEmployees,
      probationEmployees,
      newHiresThisMonth,
      pendingApprovals,
      contractWarningsCount: alerts.length,
      teamTotal: teamMembers.length,
      teamOnDutyToday,
      attendanceRate,
      alerts
    };
  }

  async getHrInsights(actor: ActorContext): Promise<HrInsightsData> {
    assertRole(actor, ['manager', 'super_admin'], '查看人力洞察数据');

    const allowedDepts =
      actor.role === 'manager'
        ? new Set(getDepartmentSubtreeIds(this.engine, actor.departmentId))
        : null;

    const depts = this.engine
      .queryAll<{ id: string; name: string; headcountBudget: number }>(
        'SELECT id, name, headcount_budget AS headcountBudget FROM departments ORDER BY id'
      )
      .filter((d) => !allowedDepts || allowedDepts.has(d.id));

    const emps = this.engine
      .queryAll<{
        id: string;
        departmentId: string;
        employmentStatus: 'probation' | 'regular' | 'resigned';
        location: string;
        baseSalary: number;
      }>(
        `SELECT id, department_id AS departmentId, employment_status AS employmentStatus,
                location, base_salary AS baseSalary
         FROM employees
         WHERE employment_status != 'resigned'`
      )
      .filter((e) => !allowedDepts || allowedDepts.has(e.departmentId));

    const departmentHeadcount = depts
      .map((d) => {
        const deptEmps = emps.filter((e) => e.departmentId === d.id);
        return {
          departmentName: d.name,
          activeCount: deptEmps.length,
          budget: Number(d.headcountBudget),
          monthlyPayroll: deptEmps.reduce((sum, e) => sum + Number(e.baseSalary), 0)
        };
      })
      .filter((row) => row.activeCount > 0 || row.budget > 0);

    const locMap = new Map<string, number>();
    for (const emp of emps) {
      const city = emp.location.split('·')[0].trim() || emp.location;
      locMap.set(city, (locMap.get(city) ?? 0) + 1);
    }

    const approvalRows = this.engine.queryAll<{ category: string; cnt: number }>(
      'SELECT category, COUNT(*) AS cnt FROM approval_requests GROUP BY category ORDER BY cnt DESC'
    );

    return {
      totalActive: emps.length,
      totalBudget: depts.reduce((sum, d) => sum + Number(d.headcountBudget), 0),
      regularCount: emps.filter((e) => e.employmentStatus === 'regular').length,
      probationCount: emps.filter((e) => e.employmentStatus === 'probation').length,
      monthlyPayrollTotal: emps.reduce((sum, e) => sum + Number(e.baseSalary), 0),
      departmentHeadcount,
      locationDistribution: Array.from(locMap.entries()).map(([location, count]) => ({
        location,
        count
      })),
      approvalCategoryStats: approvalRows.map((r) => ({
        category: r.category,
        count: Number(r.cnt)
      }))
    };
  }
}
