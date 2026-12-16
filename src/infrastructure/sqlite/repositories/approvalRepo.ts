import { assertRole } from '../../../core/permissions';
import { IApprovalRepository } from '../../../core/repositories';
import {
  ActorContext,
  ApprovalCategory,
  ApprovalRequestDetail,
  ApprovalStatus,
  ApprovalStep,
  ApprovalSummaryField,
  LeaveType,
  NotFoundError,
  PermissionDeniedError,
  SubmitApprovalDto,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

interface ApprovalRow {
  id: string;
  category: ApprovalCategory;
  title: string;
  applicantId: string;
  applicantName: string;
  applicantDeptId: string;
  applicantDeptName: string;
  status: ApprovalStatus;
  createdAt: string;
  summaryJson: string;
  impactNote: string;
  leaveType: LeaveType | null;
  leaveDays: number | null;
  startDate: string | null;
}

const LEAVE_LABELS: Record<LeaveType, string> = {
  annual: '年假',
  comp: '调休假',
  sick: '带薪病假'
};

export class SqliteApprovalRepository implements IApprovalRepository {
  constructor(private engine: SqliteEngine) {}

  private hydrateRequests(rows: ApprovalRow[]): ApprovalRequestDetail[] {
    return rows.map((row) => {
      let summary: ApprovalSummaryField[] = [];
      try {
        summary = JSON.parse(row.summaryJson) as ApprovalSummaryField[];
      } catch {
        summary = [];
      }
      const steps = this.engine.queryAll<ApprovalStep>(
        `SELECT id, step_order AS stepOrder, approver_name AS approverName,
                decision, comment, acted_at AS actedAt
         FROM approval_steps
         WHERE request_id = ?
         ORDER BY step_order ASC`,
        [row.id]
      );
      return {
        id: row.id,
        category: row.category,
        title: row.title,
        applicantId: row.applicantId,
        applicantName: row.applicantName,
        applicantDeptId: row.applicantDeptId,
        applicantDeptName: row.applicantDeptName,
        status: row.status,
        createdAt: row.createdAt,
        summary,
        impactNote: row.impactNote,
        leaveType: row.leaveType ?? undefined,
        leaveDays: row.leaveDays !== null ? Number(row.leaveDays) : undefined,
        startDate: row.startDate ?? undefined,
        steps
      };
    });
  }

  async listApprovals(
    actor: ActorContext,
    box: 'todo' | 'initiated' | 'done'
  ): Promise<ApprovalRequestDetail[]> {
    if (actor.role === 'employee' && box === 'todo') {
      return [];
    }

    let scopeWhere = '1 = 1';
    const params: string[] = [];

    if (actor.role === 'employee') {
      scopeWhere = 'r.applicant_id = ?';
      params.push(actor.employeeId);
    } else if (actor.role === 'manager') {
      scopeWhere = '(r.applicant_dept_id = ? OR r.applicant_id = ?)';
      params.push(actor.departmentId, actor.employeeId);
    }

    let boxWhere = '1 = 1';
    if (box === 'todo') {
      boxWhere = "r.status = 'pending'";
    } else if (box === 'initiated') {
      boxWhere = actor.role === 'employee' ? '1 = 1' : 'r.applicant_id = ?';
      if (actor.role !== 'employee') {
        params.push(actor.employeeId);
      }
    } else if (box === 'done') {
      boxWhere = "r.status != 'pending'";
    }

    const rows = this.engine.queryAll<ApprovalRow>(
      `SELECT r.id, r.category, r.title, r.applicant_id AS applicantId,
              e.name AS applicantName, r.applicant_dept_id AS applicantDeptId,
              d.name AS applicantDeptName, r.status, r.created_at AS createdAt,
              r.summary_json AS summaryJson, r.impact_note AS impactNote,
              r.leave_type AS leaveType, r.leave_days AS leaveDays, r.start_date AS startDate
       FROM approval_requests r
       JOIN employees e ON e.id = r.applicant_id
       JOIN departments d ON d.id = r.applicant_dept_id
       WHERE ${scopeWhere} AND ${boxWhere}
       ORDER BY r.rowid DESC`,
      params
    );

    return this.hydrateRequests(rows);
  }

  async submitApproval(
    actor: ActorContext,
    input: SubmitApprovalDto
  ): Promise<ApprovalRequestDetail> {
    if (input.days <= 0) {
      throw new ValidationError('申请天数必须大于 0');
    }
    const reason = input.reason.trim();
    if (!reason) {
      throw new ValidationError('请填写申请事由');
    }

    const id = 'apr-' + Date.now().toString(36);
    let title = '';
    let impactNote = '';
    let templateId = 'tpl-leave';
    let leaveType: LeaveType | null = null;
    const summary: ApprovalSummaryField[] = [];

    if (input.category === '请假申请') {
      leaveType = input.leaveType ?? 'annual';
      const bal = this.engine.queryOne<{ totalDays: number; usedDays: number }>(
        'SELECT total_days AS totalDays, used_days AS usedDays FROM leave_balances WHERE employee_id = ? AND leave_type = ? AND year = 2026',
        [actor.employeeId, leaveType]
      );
      const remaining = bal ? Number((Number(bal.totalDays) - Number(bal.usedDays)).toFixed(1)) : 0;
      if (remaining < input.days) {
        throw new ValidationError(
          `余额不足：当前剩余${LEAVE_LABELS[leaveType]} ${remaining.toFixed(1)} 天，无法申请 ${input.days.toFixed(1)} 天`
        );
      }
      title = `${actor.displayName} 申请${LEAVE_LABELS[leaveType]} ${input.days.toFixed(1)} 天`;
      impactNote = `审批通过后，将自动扣减${actor.displayName}「${LEAVE_LABELS[leaveType]}」${input.days.toFixed(1)} 天并同步考勤日历。`;
      summary.push(
        { label: '假期类型', value: LEAVE_LABELS[leaveType] },
        { label: '开始日期', value: input.startDate },
        { label: '申请时长', value: `${input.days.toFixed(1)} 天` },
        { label: '申请事由', value: reason }
      );
      if (input.handover?.trim()) {
        summary.push({ label: '工作交接', value: input.handover.trim() });
      }
    } else {
      templateId = 'tpl-overtime';
      leaveType = 'comp';
      title = `${actor.displayName} 申请加班换休 ${input.days.toFixed(1)} 天`;
      impactNote = `审批通过后，将自动增加${actor.displayName}「调休假」${input.days.toFixed(1)} 天。`;
      summary.push(
        { label: '加班日期', value: input.startDate },
        { label: '换休时长', value: `${input.days.toFixed(1)} 天调休` },
        { label: '加班内容', value: reason }
      );
    }

    const nowText = '刚刚';
    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO approval_requests (
          id, template_id, applicant_id, applicant_dept_id, category, title,
          summary_json, impact_note, leave_type, leave_days, start_date, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
        [
          id,
          templateId,
          actor.employeeId,
          actor.departmentId,
          input.category,
          title,
          JSON.stringify(summary),
          impactNote,
          leaveType,
          input.days,
          input.startDate,
          nowText
        ]
      );

      this.engine.run(
        `INSERT INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at)
         VALUES (?, ?, 1, ?, 'done', ?, ?)`,
        [`st-${id}-1`, id, `${actor.displayName} 发起申请`, reason, nowText]
      );
      this.engine.run(
        `INSERT INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at)
         VALUES (?, ?, 2, '主管 / 管理员审批', 'active', '待审批确认', '处理中')`,
        [`st-${id}-2`, id]
      );
    });

    const created = this.engine.queryAll<ApprovalRow>(
      `SELECT r.id, r.category, r.title, r.applicant_id AS applicantId,
              e.name AS applicantName, r.applicant_dept_id AS applicantDeptId,
              d.name AS applicantDeptName, r.status, r.created_at AS createdAt,
              r.summary_json AS summaryJson, r.impact_note AS impactNote,
              r.leave_type AS leaveType, r.leave_days AS leaveDays, r.start_date AS startDate
       FROM approval_requests r
       JOIN employees e ON e.id = r.applicant_id
       JOIN departments d ON d.id = r.applicant_dept_id
       WHERE r.id = ?`,
      [id]
    );
    return this.hydrateRequests(created)[0];
  }

  async actOnApproval(
    actor: ActorContext,
    requestId: string,
    action: 'approve' | 'reject',
    comment?: string
  ): Promise<ApprovalRequestDetail> {
    assertRole(actor, ['manager', 'super_admin'], '审批员工申请单');

    const req = this.engine.queryOne<ApprovalRow>(
      `SELECT r.id, r.category, r.title, r.applicant_id AS applicantId,
              e.name AS applicantName, r.applicant_dept_id AS applicantDeptId,
              d.name AS applicantDeptName, r.status, r.created_at AS createdAt,
              r.summary_json AS summaryJson, r.impact_note AS impactNote,
              r.leave_type AS leaveType, r.leave_days AS leaveDays, r.start_date AS startDate
       FROM approval_requests r
       JOIN employees e ON e.id = r.applicant_id
       JOIN departments d ON d.id = r.applicant_dept_id
       WHERE r.id = ?`,
      [requestId]
    );
    if (!req) {
      throw new NotFoundError('审批单据不存在');
    }
    if (actor.role === 'manager' && req.applicantDeptId !== actor.departmentId) {
      throw new PermissionDeniedError('权限不足：主管仅可审批本部门员工申请');
    }
    if (req.status !== 'pending') {
      throw new ValidationError('该审批单已处理，无需重复操作');
    }

    const nextStatus: ApprovalStatus = action === 'approve' ? 'approved' : 'rejected';
    const note = comment?.trim() || (action === 'approve' ? `由 ${actor.displayName} 审批同意` : `由 ${actor.displayName} 驳回`);

    this.engine.transaction(() => {
      this.engine.run('UPDATE approval_requests SET status = ? WHERE id = ?', [
        nextStatus,
        requestId
      ]);
      this.engine.run(
        `UPDATE approval_steps
         SET decision = ?, comment = ?, acted_at = '刚刚', approver_name = ?
         WHERE request_id = ? AND decision = 'active'`,
        [action === 'approve' ? 'done' : 'rejected', note, `${actor.displayName} 处理`, requestId]
      );
      if (action === 'approve') {
        this.engine.run(
          `UPDATE approval_steps
           SET decision = 'done', acted_at = '刚刚'
           WHERE request_id = ? AND decision = 'pending'`,
          [requestId]
        );

        if (req.category === '请假申请' && req.leaveType && req.leaveDays) {
          this.engine.run(
            'UPDATE leave_balances SET used_days = used_days + ? WHERE employee_id = ? AND leave_type = ? AND year = 2026',
            [req.leaveDays, req.applicantId, req.leaveType]
          );
          if (req.startDate) {
            this.engine.run(
              `INSERT INTO attendance_records (id, employee_id, work_date, check_in_time, check_out_time, status, note)
               VALUES (?, ?, ?, NULL, NULL, 'leave', ?)
               ON CONFLICT(employee_id, work_date) DO UPDATE SET
                 status = 'leave',
                 note = excluded.note`,
              [
                `att-${req.applicantId}-${req.startDate}`,
                req.applicantId,
                req.startDate,
                `${LEAVE_LABELS[req.leaveType]} ${req.leaveDays} 天（已批准）`
              ]
            );
          }
        } else if (req.category === '加班申请' && req.leaveDays) {
          this.engine.run(
            "UPDATE leave_balances SET total_days = total_days + ? WHERE employee_id = ? AND leave_type = 'comp' AND year = 2026",
            [req.leaveDays, req.applicantId]
          );
        } else if (req.category === '试用期转正') {
          this.engine.run(
            "UPDATE employees SET employment_status = 'regular', contract_warning = NULL WHERE id = ?",
            [req.applicantId]
          );
          this.engine.run(
            `INSERT INTO employee_events (id, employee_id, event_type, effective_date, title, summary, created_at)
             VALUES (?, ?, 'regularize', '2026-12-16', '试用期转正生效', ?, '2026-12-16')`,
            [
              'ev-' + Date.now().toString(36),
              req.applicantId,
              `审批单通过（${actor.displayName}确认），自动转为正式员工`
            ]
          );
        }
      }
    });

    const refreshed = this.engine.queryAll<ApprovalRow>(
      `SELECT r.id, r.category, r.title, r.applicant_id AS applicantId,
              e.name AS applicantName, r.applicant_dept_id AS applicantDeptId,
              d.name AS applicantDeptName, r.status, r.created_at AS createdAt,
              r.summary_json AS summaryJson, r.impact_note AS impactNote,
              r.leave_type AS leaveType, r.leave_days AS leaveDays, r.start_date AS startDate
       FROM approval_requests r
       JOIN employees e ON e.id = r.applicant_id
       JOIN departments d ON d.id = r.applicant_dept_id
       WHERE r.id = ?`,
      [requestId]
    );
    return this.hydrateRequests(refreshed)[0];
  }
}
