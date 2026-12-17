import { assertRole } from '../../../core/permissions';
import { IAttendanceRepository } from '../../../core/repositories';
import {
  ActorContext,
  AttendanceDay,
  AttendanceRecord,
  DepartmentAttendanceSummary,
  LeaveBalance
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { getDepartmentSubtreeIds } from './helpers';

const TODAY_WORK_DATE = '2026-12-16';

export class SqliteAttendanceRepository implements IAttendanceRepository {
  constructor(private engine: SqliteEngine) {}

  async getMonthlyCalendar(employeeId: string, yearMonth: string): Promise<AttendanceDay[]> {
    const records = this.engine.queryAll<{
      workDate: string;
      checkInTime: string | null;
      checkOutTime: string | null;
      status: AttendanceDay['status'];
      note: string;
    }>(
      `SELECT work_date AS workDate, check_in_time AS checkInTime, check_out_time AS checkOutTime,
              status, note
       FROM attendance_records
       WHERE employee_id = ? AND work_date LIKE ?`,
      [employeeId, `${yearMonth}%`]
    );
    const byDate = new Map(records.map((r) => [r.workDate, r]));
    const [yearStr, monthStr] = yearMonth.split('-');
    const daysInMonth = new Date(Number(yearStr), Number(monthStr), 0).getDate();

    const result: AttendanceDay[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const workDate = `${yearMonth}-${String(day).padStart(2, '0')}`;
      const rec = byDate.get(workDate);
      if (rec) {
        result.push({
          day,
          workDate,
          status: rec.status,
          checkInTime: rec.checkInTime,
          checkOutTime: rec.checkOutTime,
          label: rec.note
        });
      } else if (workDate === TODAY_WORK_DATE) {
        result.push({
          day,
          workDate,
          status: 'today',
          checkInTime: null,
          checkOutTime: null,
          label: '今日（待打卡）'
        });
      } else {
        const dow = new Date(`${workDate}T12:00:00`).getDay();
        const isWeekend = dow === 0 || dow === 6;
        result.push({
          day,
          workDate,
          status: isWeekend ? 'weekend' : 'future',
          checkInTime: null,
          checkOutTime: null,
          label: isWeekend ? '周末休息' : '计划工作日（09:30 - 18:30）'
        });
      }
    }
    return result;
  }

  async clockInOrOut(
    employeeId: string,
    type: 'check_in' | 'check_out'
  ): Promise<AttendanceRecord> {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const existing = this.engine.queryOne<{
      id: string;
      checkInTime: string | null;
      checkOutTime: string | null;
    }>(
      'SELECT id, check_in_time AS checkInTime, check_out_time AS checkOutTime FROM attendance_records WHERE employee_id = ? AND work_date = ?',
      [employeeId, TODAY_WORK_DATE]
    );

    const recordId = existing?.id ?? `att-${employeeId}-16`;
    const checkIn = type === 'check_in' ? existing?.checkInTime ?? hhmm : existing?.checkInTime ?? hhmm;
    const checkOut = type === 'check_out' ? hhmm : existing?.checkOutTime ?? null;
    const status = 'normal';
    const note = checkOut ? '今日已签退（正常出勤）' : '今日已上班打卡（工作中）';

    this.engine.run(
      `INSERT INTO attendance_records (id, employee_id, work_date, check_in_time, check_out_time, status, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(employee_id, work_date) DO UPDATE SET
         check_in_time = excluded.check_in_time,
         check_out_time = excluded.check_out_time,
         status = excluded.status,
         note = excluded.note`,
      [recordId, employeeId, TODAY_WORK_DATE, checkIn, checkOut, status, note]
    );

    return {
      id: recordId,
      employeeId,
      workDate: TODAY_WORK_DATE,
      checkInTime: checkIn,
      checkOutTime: checkOut,
      status,
      note
    };
  }

  async getLeaveBalances(employeeId: string, year: number): Promise<LeaveBalance[]> {
    const rows = this.engine.queryAll<{
      id: string;
      employeeId: string;
      leaveType: LeaveBalance['leaveType'];
      leaveName: string;
      year: number;
      totalDays: number;
      usedDays: number;
      hint: string;
    }>(
      `SELECT id, employee_id AS employeeId, leave_type AS leaveType, leave_name AS leaveName,
              year, total_days AS totalDays, used_days AS usedDays, hint
       FROM leave_balances
       WHERE employee_id = ? AND year = ?
       ORDER BY CASE leave_type WHEN 'annual' THEN 1 WHEN 'comp' THEN 2 ELSE 3 END`,
      [employeeId, year]
    );

    return rows.map((r) => ({
      ...r,
      totalDays: Number(r.totalDays),
      usedDays: Number(r.usedDays),
      remainingDays: Math.max(0, Number((Number(r.totalDays) - Number(r.usedDays)).toFixed(1)))
    }));
  }

  async getCompanySummary(
    actor: ActorContext,
    yearMonth: string
  ): Promise<DepartmentAttendanceSummary[]> {
    assertRole(actor, ['manager', 'super_admin'], '查看部门考勤月度汇总');

    const allowedDepts =
      actor.role === 'manager'
        ? new Set(getDepartmentSubtreeIds(this.engine, actor.departmentId))
        : null;

    const depts = this.engine
      .queryAll<{ id: string; name: string }>('SELECT id, name FROM departments ORDER BY id')
      .filter((d) => !allowedDepts || allowedDepts.has(d.id));

    const summaries: DepartmentAttendanceSummary[] = [];

    for (const d of depts) {
      const emps = this.engine.queryAll<{ id: string; attendanceToday: string }>(
        "SELECT id, attendance_today AS attendanceToday FROM employees WHERE department_id = ? AND employment_status != 'resigned'",
        [d.id]
      );
      if (emps.length === 0) continue;

      const onDutyToday = emps.filter((e) => e.attendanceToday === '在岗正常').length;
      const empIds = emps.map((e) => e.id);
      const placeholders = empIds.map(() => '?').join(', ');

      const lateRow = this.engine.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM attendance_records
         WHERE employee_id IN (${placeholders}) AND work_date LIKE ? AND status = 'late'`,
        [...empIds, `${yearMonth}%`]
      );
      const leaveRow = this.engine.queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM attendance_records
         WHERE employee_id IN (${placeholders}) AND work_date LIKE ? AND status = 'leave'`,
        [...empIds, `${yearMonth}%`]
      );

      const lateCount = Number(lateRow?.cnt ?? 0);
      const leaveDays = Number(leaveRow?.cnt ?? 0) * 0.5;
      const attendanceRate = Number(
        Math.max(90, 100 - lateCount * 0.6 - leaveDays * 0.8).toFixed(1)
      );

      summaries.push({
        departmentId: d.id,
        departmentName: d.name,
        headcount: emps.length,
        onDutyToday,
        leaveDaysMonth: leaveDays,
        lateCountMonth: lateCount,
        attendanceRate
      });
    }

    return summaries;
  }
}
