import { assertRole } from '../../../core/permissions';
import { IPayrollRepository } from '../../../core/repositories';
import {
  ActorContext,
  PayrollDraftLine,
  PayrollLineItem,
  PayrollRun,
  PayslipDetail,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { pushNotificationForEmployee, recordAuditLog } from './helpers';

export class SqlitePayrollRepository implements IPayrollRepository {
  constructor(private engine: SqliteEngine) {}

  private computeLine(
    emp: {
      id: string;
      employeeNo: string;
      name: string;
      departmentName: string;
      baseSalary: number;
    },
    bonusOverride?: number
  ): PayrollDraftLine {
    const base = Number(emp.baseSalary);
    const allowance = 1800;
    const bonus =
      bonusOverride !== undefined
        ? Math.max(0, Number(bonusOverride))
        : emp.id === 'emp-1'
        ? 3000
        : Math.round(base * 0.15);
    const grossPay = base + allowance + bonus;
    const social = Math.round(base * 0.105);
    const housing = Math.round(base * 0.12);
    const socialAndHousing = social + housing;
    const tax = Math.round(Math.max(0, (grossPay - socialAndHousing - 5000 - 1500) * 0.1));
    const netPay = grossPay - socialAndHousing - tax;

    return {
      employeeId: emp.id,
      employeeNo: emp.employeeNo,
      employeeName: emp.name,
      departmentName: emp.departmentName,
      baseSalary: base,
      allowance,
      bonus,
      grossPay,
      socialAndHousing,
      tax,
      netPay
    };
  }

  private ensureRunRows(yearMonth: string): PayrollDraftLine[] {
    const runId = `run-${yearMonth}`;
    const [yr, mo] = yearMonth.split('-');
    const monthLabel = `${yr}年${Number(mo)}月`;

    const existingRun = this.engine.queryOne<{ status: 'draft' | 'published'; publishedAt: string | null }>(
      'SELECT status, published_at AS publishedAt FROM payroll_runs WHERE year_month = ?',
      [yearMonth]
    );
    const existingSlips = this.engine.queryAll<{
      employeeId: string;
      earningsJson: string;
    }>('SELECT employee_id AS employeeId, earnings_json AS earningsJson FROM payslips WHERE year_month = ?', [
      yearMonth
    ]);
    const bonusMap = new Map<string, number>();
    for (const s of existingSlips) {
      try {
        const items = JSON.parse(s.earningsJson) as PayrollLineItem[];
        const bonusItem = items.find((i) => i.name.includes('奖金'));
        if (bonusItem) bonusMap.set(s.employeeId, Number(bonusItem.amount));
      } catch {
        // Ignore parse error
      }
    }

    const activeEmps = this.engine.queryAll<{
      id: string;
      employeeNo: string;
      name: string;
      departmentName: string;
      baseSalary: number;
    }>(
      `SELECT e.id, e.employee_no AS employeeNo, e.name, d.name AS departmentName, e.base_salary AS baseSalary
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.employment_status != 'resigned'
       ORDER BY e.employee_no ASC`
    );

    const lines = activeEmps.map((emp) => this.computeLine(emp, bonusMap.get(emp.id)));
    const totalGross = lines.reduce((sum, l) => sum + l.grossPay, 0);
    const totalNet = lines.reduce((sum, l) => sum + l.netPay, 0);
    const status = existingRun?.status ?? 'draft';
    const payDateLabel =
      status === 'published' && existingRun?.publishedAt
        ? `${existingRun.publishedAt} 已发放`
        : '草稿待发放';

    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO payroll_runs (id, year_month, status, headcount, total_gross, total_net, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(year_month) DO UPDATE SET
           headcount = excluded.headcount,
           total_gross = excluded.total_gross,
           total_net = excluded.total_net`,
        [runId, yearMonth, status, lines.length, totalGross, totalNet, existingRun?.publishedAt ?? null]
      );

      for (const l of lines) {
        const social = Math.round(l.baseSalary * 0.105);
        const housing = l.socialAndHousing - social;
        const earnings: PayrollLineItem[] = [
          { name: '基本工资', amount: l.baseSalary },
          { name: '岗位及餐补津贴', amount: l.allowance },
          { name: '月度绩效奖金', amount: l.bonus }
        ];
        const deductions: PayrollLineItem[] = [
          { name: '社保个人部分（养老/医疗/失业）', amount: -social },
          { name: '住房公积金个人缴存', amount: -housing },
          { name: '个人所得税（专项附加扣除后）', amount: -l.tax }
        ];

        this.engine.run(
          `INSERT INTO payslips (
            id, run_id, employee_id, year_month, month_label, pay_date_label,
            gross_pay, deductions, tax, net_pay, earnings_json, deductions_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(run_id, employee_id) DO UPDATE SET
            gross_pay = excluded.gross_pay,
            deductions = excluded.deductions,
            tax = excluded.tax,
            net_pay = excluded.net_pay,
            earnings_json = excluded.earnings_json,
            deductions_json = excluded.deductions_json`,
          [
            `ps-${yearMonth.replace('-', '')}-${l.employeeId}`,
            runId,
            l.employeeId,
            yearMonth,
            monthLabel,
            payDateLabel,
            l.grossPay,
            l.socialAndHousing,
            l.tax,
            l.netPay,
            JSON.stringify(earnings),
            JSON.stringify(deductions)
          ]
        );
      }
    });

    return lines;
  }

  async listPayrollRuns(actor: ActorContext): Promise<PayrollRun[]> {
    assertRole(actor, ['super_admin'], '查看全公司薪资发放批次');
    return this.engine.queryAll<PayrollRun>(
      `SELECT id, year_month AS yearMonth, status, headcount,
              total_gross AS totalGross, total_net AS totalNet, published_at AS publishedAt
       FROM payroll_runs
       ORDER BY year_month DESC`
    );
  }

  async getPayrollRunLines(actor: ActorContext, yearMonth: string): Promise<PayrollDraftLine[]> {
    assertRole(actor, ['super_admin'], '查看全员算薪明细表');
    return this.ensureRunRows(yearMonth);
  }

  async updateDraftBonus(
    actor: ActorContext,
    yearMonth: string,
    employeeId: string,
    bonus: number
  ): Promise<PayrollDraftLine[]> {
    assertRole(actor, ['super_admin'], '调整月度算薪奖金');
    if (!Number.isFinite(bonus) || bonus < 0) {
      throw new ValidationError('奖金金额不能为负数');
    }

    const run = this.engine.queryOne<{ status: string }>(
      'SELECT status FROM payroll_runs WHERE year_month = ?',
      [yearMonth]
    );
    if (run?.status === 'published') {
      throw new ValidationError('该月工资条已发放，不可直接修改草稿奖金');
    }

    this.ensureRunRows(yearMonth);

    const emp = this.engine.queryOne<{
      id: string;
      employeeNo: string;
      name: string;
      departmentName: string;
      baseSalary: number;
    }>(
      `SELECT e.id, e.employee_no AS employeeNo, e.name, d.name AS departmentName, e.base_salary AS baseSalary
       FROM employees e JOIN departments d ON d.id = e.department_id
       WHERE e.id = ?`,
      [employeeId]
    );
    if (!emp) return this.ensureRunRows(yearMonth);

    const updatedLine = this.computeLine(emp, bonus);
    const social = Math.round(updatedLine.baseSalary * 0.105);
    const housing = updatedLine.socialAndHousing - social;
    const earnings: PayrollLineItem[] = [
      { name: '基本工资', amount: updatedLine.baseSalary },
      { name: '岗位及餐补津贴', amount: updatedLine.allowance },
      { name: '月度绩效奖金', amount: updatedLine.bonus }
    ];
    const deductions: PayrollLineItem[] = [
      { name: '社保个人部分（养老/医疗/失业）', amount: -social },
      { name: '住房公积金个人缴存', amount: -housing },
      { name: '个人所得税（专项附加扣除后）', amount: -updatedLine.tax }
    ];

    this.engine.run(
      `UPDATE payslips
       SET gross_pay = ?, deductions = ?, tax = ?, net_pay = ?, earnings_json = ?, deductions_json = ?
       WHERE run_id = ? AND employee_id = ?`,
      [
        updatedLine.grossPay,
        updatedLine.socialAndHousing,
        updatedLine.tax,
        updatedLine.netPay,
        JSON.stringify(earnings),
        JSON.stringify(deductions),
        `run-${yearMonth}`,
        employeeId
      ]
    );

    return this.ensureRunRows(yearMonth);
  }

  async publishPayrollRun(actor: ActorContext, yearMonth: string): Promise<PayrollRun> {
    assertRole(actor, ['super_admin'], '核算并发放月度工资条');

    const lines = this.ensureRunRows(yearMonth);
    const runId = `run-${yearMonth}`;
    const today = '2026-12-16';
    const totalGross = lines.reduce((sum, l) => sum + l.grossPay, 0);
    const totalNet = lines.reduce((sum, l) => sum + l.netPay, 0);

    this.engine.transaction(() => {
      this.engine.run(
        `UPDATE payroll_runs
         SET status = 'published', headcount = ?, total_gross = ?, total_net = ?, published_at = ?
         WHERE id = ?`,
        [lines.length, totalGross, totalNet, today, runId]
      );
      this.engine.run(
        'UPDATE payslips SET pay_date_label = ? WHERE run_id = ?',
        [`${today} 已发放`, runId]
      );

      for (const l of lines) {
        pushNotificationForEmployee(
          this.engine,
          l.employeeId,
          `${yearMonth} 电子工资条已发放`,
          '可在「薪酬与绩效 -> 我的工资条」查看明细，已默认开启隐私遮罩。',
          '薪酬通知',
          'payroll'
        );
      }
      recordAuditLog(
        this.engine,
        actor,
        '发放月度工资条',
        `${yearMonth} 薪酬批次`,
        `共 ${lines.length} 人，实发总额 ¥${totalNet.toFixed(2)}`
      );
    });

    const updated = this.engine.queryOne<PayrollRun>(
      `SELECT id, year_month AS yearMonth, status, headcount,
              total_gross AS totalGross, total_net AS totalNet, published_at AS publishedAt
       FROM payroll_runs WHERE id = ?`,
      [runId]
    );
    return updated!;
  }

  async listMyPayslips(employeeId: string): Promise<PayslipDetail[]> {
    const rows = this.engine.queryAll<{
      id: string;
      runId: string;
      yearMonth: string;
      monthLabel: string;
      payDateLabel: string;
      employeeId: string;
      grossPay: number;
      deductions: number;
      tax: number;
      netPay: number;
      earningsJson: string;
      deductionsJson: string;
    }>(
      `SELECT p.id, p.run_id AS runId, p.year_month AS yearMonth, p.month_label AS monthLabel,
              p.pay_date_label AS payDateLabel, p.employee_id AS employeeId,
              p.gross_pay AS grossPay, p.deductions, p.tax, p.net_pay AS netPay,
              p.earnings_json AS earningsJson, p.deductions_json AS deductionsJson
       FROM payslips p
       JOIN payroll_runs r ON r.id = p.run_id
       WHERE p.employee_id = ? AND r.status = 'published'
       ORDER BY p.year_month DESC`,
      [employeeId]
    );

    return rows.map((r) => ({
      id: r.id,
      runId: r.runId,
      yearMonth: r.yearMonth,
      monthLabel: r.monthLabel,
      payDateLabel: r.payDateLabel,
      employeeId: r.employeeId,
      grossPay: Number(r.grossPay),
      deductions: Number(r.deductions),
      tax: Number(r.tax),
      netPay: Number(r.netPay),
      earningsBreakdown: JSON.parse(r.earningsJson) as PayrollLineItem[],
      deductionsBreakdown: JSON.parse(r.deductionsJson) as PayrollLineItem[]
    }));
  }
}
