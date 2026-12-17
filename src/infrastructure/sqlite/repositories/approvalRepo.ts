import { assertRole } from '../../../core/permissions';
import { IApprovalRepository } from '../../../core/repositories';
import {
  ActorContext,
  ApprovalCategory,
  ApprovalRequestDetail,
  ApprovalStatus,
  ApprovalStep,
  ApprovalSummaryField,
  ApprovalTemplate,
  LeaveType,
  NotFoundError,
  PermissionDeniedError,
  SaveApprovalTemplateDto,
  SubmitApprovalDto,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import {
  getDepartmentSubtreeIds,
  pushNotificationForEmployee,
  recordAuditLog
} from './helpers';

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

function addDays(isoDate: string, offset: number): string {
  const dt = new Date(`${isoDate}T12:00:00`);
  dt.setDate(dt.getDate() + offset);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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

  private getRequestById(id: string): ApprovalRow | null {
    return this.engine.queryOne<ApprovalRow>(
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
  }

  async listApprovals(
    actor: ActorContext,
    box: 'todo' | 'initiated' | 'done'
  ): Promise<ApprovalRequestDetail[]> {
    if (actor.role === 'employee' && box === 'todo') {
      return [];
    }

    const conditions: string[] = [];
    const params: string[] = [];

    if (actor.role === 'employee') {
      conditions.push('r.applicant_id = ?');
      params.push(actor.employeeId);
    } else if (actor.role === 'manager') {
      const subtree = getDepartmentSubtreeIds(this.engine, actor.departmentId);
      const placeholders = subtree.map(() => '?').join(', ');
      if (box === 'todo') {
        // Managers see pending approvals of their department excluding self
        conditions.push(`r.applicant_dept_id IN (${placeholders}) AND r.applicant_id != ?`);
        params.push(...subtree, actor.employeeId);
      } else if (box === 'initiated') {
        conditions.push('r.applicant_id = ?');
        params.push(actor.employeeId);
      } else {
        conditions.push(`(r.applicant_dept_id IN (${placeholders}) OR r.applicant_id = ?)`);
        params.push(...subtree, actor.employeeId);
      }
    } else if (box === 'initiated') {
      conditions.push('r.applicant_id = ?');
      params.push(actor.employeeId);
    }

    if (box === 'todo') {
      conditions.push("r.status = 'pending'");
    } else if (box === 'done') {
      conditions.push("r.status != 'pending'");
    }

    const whereClause = conditions.length > 0 ? conditions.join(' AND ') : '1 = 1';

    const rows = this.engine.queryAll<ApprovalRow>(
      `SELECT r.id, r.category, r.title, r.applicant_id AS applicantId,
              e.name AS applicantName, r.applicant_dept_id AS applicantDeptId,
              d.name AS applicantDeptName, r.status, r.created_at AS createdAt,
              r.summary_json AS summaryJson, r.impact_note AS impactNote,
              r.leave_type AS leaveType, r.leave_days AS leaveDays, r.start_date AS startDate
       FROM approval_requests r
       JOIN employees e ON e.id = r.applicant_id
       JOIN departments d ON d.id = r.applicant_dept_id
       WHERE ${whereClause}
       ORDER BY r.rowid DESC`,
      params
    );

    return this.hydrateRequests(rows);
  }

  async submitApproval(
    actor: ActorContext,
    input: SubmitApprovalDto
  ): Promise<ApprovalRequestDetail> {
    const reason = input.reason.trim();
    if (!reason) {
      throw new ValidationError('请填写申请事由或说明');
    }

    const id = 'apr-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
    let title = '';
    let impactNote = '';
    let templateId = 'tpl-leave';
    let leaveType: LeaveType | null = null;
    let leaveDays: number | null = null;
    const summary: ApprovalSummaryField[] = [];

    if (input.category === '请假申请') {
      const days = Number(input.days ?? 1);
      if (days <= 0) throw new ValidationError('请假天数必须大于 0');
      leaveType = input.leaveType ?? 'annual';
      leaveDays = days;
      const bal = this.engine.queryOne<{ totalDays: number; usedDays: number }>(
        'SELECT total_days AS totalDays, used_days AS usedDays FROM leave_balances WHERE employee_id = ? AND leave_type = ? AND year = 2026',
        [actor.employeeId, leaveType]
      );
      const remaining = bal ? Number((Number(bal.totalDays) - Number(bal.usedDays)).toFixed(1)) : 0;
      if (remaining < days) {
        throw new ValidationError(
          `余额不足：当前剩余${LEAVE_LABELS[leaveType]} ${remaining.toFixed(1)} 天，无法申请 ${days.toFixed(1)} 天`
        );
      }
      title = `${actor.displayName} 申请${LEAVE_LABELS[leaveType]} ${days.toFixed(1)} 天`;
      impactNote = `审批通过后，将自动扣减${actor.displayName}「${LEAVE_LABELS[leaveType]}」${days.toFixed(1)} 天并同步考勤日历。`;
      summary.push(
        { label: '假期类型', value: LEAVE_LABELS[leaveType] },
        { label: '开始日期', value: input.startDate },
        { label: '申请时长', value: `${days.toFixed(1)} 天` },
        { label: '请假事由', value: reason }
      );
      if (input.handover?.trim()) {
        summary.push({ label: '工作交接', value: input.handover.trim() });
      }
    } else if (input.category === '加班申请') {
      templateId = 'tpl-overtime';
      const hours = Number(input.hours ?? 4);
      const days = input.days ?? Number((hours / 8).toFixed(1));
      if (days <= 0) throw new ValidationError('加班折算时长必须大于 0');
      leaveType = 'comp';
      leaveDays = days;
      title = `${actor.displayName} 申请加班换休 ${hours} 小时`;
      impactNote = `审批通过后，将自动增加${actor.displayName}「调休假」${days.toFixed(1)} 天。`;
      summary.push(
        { label: '加班日期', value: input.startDate },
        { label: '换休时长', value: `${hours} 小时（+${days.toFixed(1)} 天调休）` },
        { label: '工作内容', value: reason }
      );
    } else if (input.category === '异常补卡') {
      templateId = 'tpl-makeup';
      const slot = input.makeupSlot ?? '上班补卡';
      title = `${actor.displayName} 申请${slot}（${input.startDate}）`;
      impactNote = `审批通过后，将自动修正 ${input.startDate} 的考勤记录为「正常出勤」。`;
      summary.push(
        { label: '补卡日期', value: input.startDate },
        { label: '补卡时段', value: slot },
        { label: '原因说明', value: reason }
      );
    } else if (input.category === '出差外出') {
      templateId = 'tpl-trip';
      const days = Math.max(0.5, Number(input.days ?? 1));
      leaveDays = days;
      const dest = input.destination?.trim() || '外埠客户现场';
      title = `${actor.displayName} 申请出差外出 ${days.toFixed(1)} 天（${dest}）`;
      impactNote = `审批通过后，将同步标记 ${input.startDate} 起 ${days.toFixed(1)} 天考勤状态为「出差公干」。`;
      summary.push(
        { label: '出差地点', value: dest },
        { label: '开始日期', value: input.startDate },
        { label: '预计天数', value: `${days.toFixed(1)} 天` },
        { label: '出差事由', value: reason }
      );
    } else if (input.category === '费用报销') {
      templateId = 'tpl-expense';
      const amount = Number(input.amount ?? 0);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new ValidationError('请输入有效的报销金额');
      }
      const expType = input.expenseType?.trim() || '差旅交通费';
      title = `${actor.displayName} 申请${expType}报销 ¥${amount.toFixed(2)}`;
      impactNote = '审批通过后将推送至财务结算批次打款。';
      summary.push(
        { label: '费用类别', value: expType },
        { label: '报销金额', value: `¥ ${amount.toFixed(2)}` },
        { label: '发生日期', value: input.startDate },
        { label: '费用明细', value: reason }
      );
    } else if (input.category === '人事证明') {
      templateId = 'tpl-cert';
      const certType = input.certificateType ?? '在职证明';
      title = `${actor.displayName} 申请开具《${certType}》`;
      impactNote = '审批通过后，可直接在审批中心点击「查看/打印证明」导出电子证明文件。';
      summary.push(
        { label: '证明类型', value: certType },
        { label: '使用日期', value: input.startDate },
        { label: '办理用途', value: reason }
      );
    } else {
      templateId = 'tpl-asset';
      const item = input.assetItem?.trim() || '办公配件套装';
      const qty = Math.max(1, Number(input.quantity ?? 1));
      title = `${actor.displayName} 申请领用「${item}」× ${qty}`;
      impactNote = '审批通过后由行政台账自动登记并通知领取。';
      summary.push(
        { label: '领用物品', value: item },
        { label: '申请数量', value: `${qty} 件` },
        { label: '领用说明', value: reason }
      );
    }

    const tplRow = this.engine.queryOne<{ workflowJson: string }>(
      'SELECT workflow_json AS workflowJson FROM approval_templates WHERE id = ? OR category = ? LIMIT 1',
      [templateId, input.category]
    );
    let flowNodes = ['部门主管审批', '行政运营归档'];
    if (tplRow) {
      try {
        const parsed = JSON.parse(tplRow.workflowJson) as string[];
        if (parsed.length > 0) flowNodes = parsed;
      } catch {
        // Fallback to default flow
      }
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
          leaveDays,
          input.startDate,
          nowText
        ]
      );

      this.engine.run(
        `INSERT INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at)
         VALUES (?, ?, 1, ?, 'done', ?, ?)`,
        [`st-${id}-1`, id, `${actor.displayName} 发起申请`, reason, nowText]
      );

      flowNodes.forEach((nodeLabel, idx) => {
        this.engine.run(
          `INSERT INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `st-${id}-${idx + 2}`,
            id,
            idx + 2,
            nodeLabel,
            idx === 0 ? 'active' : 'pending',
            idx === 0 ? '待审批确认' : '待流转',
            idx === 0 ? '处理中' : '待流转'
          ]
        );
      });

      recordAuditLog(this.engine, actor, '发起审批申请', title, `类别：${input.category}`);
    });

    const created = this.getRequestById(id);
    return this.hydrateRequests([created!])[0];
  }

  async withdrawApproval(actor: ActorContext, requestId: string): Promise<ApprovalRequestDetail> {
    const req = this.getRequestById(requestId);
    if (!req) throw new NotFoundError('审批单据不存在');
    if (req.applicantId !== actor.employeeId && actor.role !== 'super_admin') {
      throw new PermissionDeniedError('仅申请人本人可撤回待审批单据');
    }
    if (req.status !== 'pending') {
      throw new ValidationError('仅等待审批中的单据支持撤回');
    }

    this.engine.transaction(() => {
      this.engine.run("UPDATE approval_requests SET status = 'withdrawn' WHERE id = ?", [requestId]);
      this.engine.run(
        "UPDATE approval_steps SET decision = 'rejected', comment = '申请人已主动撤回', acted_at = '刚刚' WHERE request_id = ? AND decision = 'active'",
        [requestId]
      );
      recordAuditLog(this.engine, actor, '撤回申请单', req.title, '状态更新为已撤回');
    });

    return this.hydrateRequests([this.getRequestById(requestId)!])[0];
  }

  async actOnApproval(
    actor: ActorContext,
    requestId: string,
    action: 'approve' | 'reject',
    comment?: string
  ): Promise<ApprovalRequestDetail> {
    assertRole(actor, ['manager', 'super_admin'], '审批员工申请单');

    const req = this.getRequestById(requestId);
    if (!req) throw new NotFoundError('审批单据不存在');

    if (actor.role === 'manager') {
      const subtree = getDepartmentSubtreeIds(this.engine, actor.departmentId);
      if (!subtree.includes(req.applicantDeptId)) {
        throw new PermissionDeniedError('权限不足：主管仅可审批本部门员工申请');
      }
      if (req.applicantId === actor.employeeId) {
        throw new PermissionDeniedError('主管不可审批本人发起的申请，请联系上级或管理员处理');
      }
    }
    if (req.status !== 'pending') {
      throw new ValidationError('该审批单已处理，无需重复操作');
    }

    const nextStatus: ApprovalStatus = action === 'approve' ? 'approved' : 'rejected';
    const note =
      comment?.trim() ||
      (action === 'approve' ? `由 ${actor.displayName} 审批同意` : `由 ${actor.displayName} 驳回`);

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
            const spanDays = Math.max(1, Math.ceil(req.leaveDays));
            for (let offset = 0; offset < spanDays; offset++) {
              const dt = addDays(req.startDate, offset);
              this.engine.run(
                `INSERT INTO attendance_records (id, employee_id, work_date, check_in_time, check_out_time, status, note)
                 VALUES (?, ?, ?, NULL, NULL, 'leave', ?)
                 ON CONFLICT(employee_id, work_date) DO UPDATE SET
                   status = 'leave',
                   note = excluded.note`,
                [
                  `att-${req.applicantId}-${dt}`,
                  req.applicantId,
                  dt,
                  `${LEAVE_LABELS[req.leaveType]}（已批准）`
                ]
              );
            }
          }
        } else if (req.category === '异常补卡' && req.startDate) {
          this.engine.run(
            `INSERT INTO attendance_records (id, employee_id, work_date, check_in_time, check_out_time, status, note)
             VALUES (?, ?, ?, '09:20', '18:35', 'normal', '异常补卡已批准')
             ON CONFLICT(employee_id, work_date) DO UPDATE SET
               check_in_time = COALESCE(check_in_time, '09:20'),
               check_out_time = COALESCE(check_out_time, '18:35'),
               status = 'normal',
               note = '异常补卡已批准'`,
            [`att-${req.applicantId}-${req.startDate}`, req.applicantId, req.startDate]
          );
        } else if (req.category === '出差外出' && req.startDate) {
          const spanDays = Math.max(1, Math.ceil(req.leaveDays ?? 1));
          for (let offset = 0; offset < spanDays; offset++) {
            const dt = addDays(req.startDate, offset);
            this.engine.run(
              `INSERT INTO attendance_records (id, employee_id, work_date, check_in_time, check_out_time, status, note)
               VALUES (?, ?, ?, '09:30', '18:30', 'normal', '出差公干（已批准）')
               ON CONFLICT(employee_id, work_date) DO UPDATE SET
                 status = 'normal',
                 note = '出差公干（已批准）'`,
              [`att-${req.applicantId}-${dt}`, req.applicantId, dt]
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

      pushNotificationForEmployee(
        this.engine,
        req.applicantId,
        action === 'approve' ? `您的申请已通过：${req.title}` : `您的申请已被驳回：${req.title}`,
        note,
        req.category,
        'approvals'
      );
      recordAuditLog(
        this.engine,
        actor,
        action === 'approve' ? '同意审批' : '驳回审批',
        req.title,
        note
      );
    });

    return this.hydrateRequests([this.getRequestById(requestId)!])[0];
  }

  async listTemplates(actor: ActorContext): Promise<ApprovalTemplate[]> {
    assertRole(actor, ['super_admin'], '查看审批流程模板');
    const rows = this.engine.queryAll<{
      id: string;
      category: ApprovalCategory;
      name: string;
      workflowJson: string;
    }>('SELECT id, category, name, workflow_json AS workflowJson FROM approval_templates ORDER BY id');

    return rows.map((r) => ({
      id: r.id,
      category: r.category,
      name: r.name,
      steps: JSON.parse(r.workflowJson) as string[]
    }));
  }

  async saveTemplate(actor: ActorContext, dto: SaveApprovalTemplateDto): Promise<ApprovalTemplate> {
    assertRole(actor, ['super_admin'], '编辑审批流程模板');
    const name = dto.name.trim();
    const steps = dto.steps.map((s) => s.trim()).filter(Boolean);
    if (!name || steps.length === 0) {
      throw new ValidationError('请填写模板名称并至少保留一个审批节点');
    }

    const id = dto.id ?? 'tpl-' + Date.now().toString(36);
    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO approval_templates (id, category, name, workflow_json)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           category = excluded.category,
           name = excluded.name,
           workflow_json = excluded.workflow_json`,
        [id, dto.category, name, JSON.stringify(steps)]
      );
      recordAuditLog(this.engine, actor, '配置审批模板', name, `节点：${steps.join(' -> ')}`);
    });

    return { id, category: dto.category, name, steps };
  }
}
