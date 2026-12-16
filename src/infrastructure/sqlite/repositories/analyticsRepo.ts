import { IAnalyticsRepository } from '../../../core/repositories';
import {
  ActorContext,
  DashboardAlert,
  DashboardOverview
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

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

    let pendingApprovals = 0;
    if (actor.role === 'super_admin') {
      pendingApprovals = Number(
        this.engine.queryOne<{ cnt: number }>(
          "SELECT COUNT(*) AS cnt FROM approval_requests WHERE status = 'pending'"
        )?.cnt ?? 0
      );
    } else if (actor.role === 'manager') {
      pendingApprovals = Number(
        this.engine.queryOne<{ cnt: number }>(
          "SELECT COUNT(*) AS cnt FROM approval_requests WHERE status = 'pending' AND (applicant_dept_id = ? OR applicant_id = ?)",
          [actor.departmentId, actor.employeeId]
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

    const teamMembers = empRows.filter((e) => e.departmentId === actor.departmentId);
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
}
