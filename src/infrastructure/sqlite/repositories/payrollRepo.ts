import { assertRole } from '../../../core/permissions';
import { IPayrollRepository } from '../../../core/repositories';
import {
  ActorContext,
  PayrollLineItem,
  PayrollRun,
  PayslipDetail
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

export class SqlitePayrollRepository implements IPayrollRepository {
  constructor(private engine: SqliteEngine) {}

  async listPayrollRuns(actor: ActorContext): Promise<PayrollRun[]> {
    assertRole(actor, ['super_admin'], '查看全公司薪资发放批次');
    return this.engine.queryAll<PayrollRun>(
      `SELECT id, year_month AS yearMonth, status, headcount,
              total_gross AS totalGross, total_net AS totalNet, published_at AS publishedAt
       FROM payroll_runs
       ORDER BY year_month DESC`
    );
  }

  async publishPayrollRun(actor: ActorContext, yearMonth: string): Promise<PayrollRun> {
    assertRole(actor, ['super_admin'], '核算并发放月度工资条');

    const activeEmps = this.engine.queryAll<{ id: string; baseSalary: number }>(
      "SELECT id, base_salary AS baseSalary FROM employees WHERE employment_status != 'resigned'"
    );
    const runId = `run-${yearMonth}`;
    const [yr, mo] = yearMonth.split('-');
    const monthLabel = `${yr}年${Number(mo)}月`;
    const today = '2026-12-16';
    let totalGross = 0;
    let totalNet = 0;

    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO payroll_runs (id, year_month, status, headcount, total_gross, total_net, published_at)
         VALUES (?, ?, 'published', ?, 0, 0, ?)
         ON CONFLICT(year_month) DO UPDATE SET
           status = 'published',
           headcount = excluded.headcount,
           published_at = excluded.published_at`,
        [runId, yearMonth, activeEmps.length, today]
      );

      for (const emp of activeEmps) {
        const base = Number(emp.baseSalary);
        const allowance = 1800;
        const bonus = Math.round(base * 0.15);
        const gross = base + allowance + bonus;
        const social = Math.round(base * 0.105);
        const housing = Math.round(base * 0.12);
        const tax = Math.round(Math.max(0, (gross - social - housing - 5000 - 1500) * 0.1));
        const net = gross - social - housing - tax;

        totalGross += gross;
        totalNet += net;

        const earnings: PayrollLineItem[] = [
          { name: '基本工资', amount: base },
          { name: '岗位及餐补津贴', amount: allowance },
          { name: '月度绩效奖金', amount: bonus }
        ];
        const deductions: PayrollLineItem[] = [
          { name: '社保个人部分（养老/医疗/失业）', amount: -social },
          { name: '住房公积金个人缴存', amount: -housing },
          { name: '个人所得税（专项附加扣除后）', amount: -tax }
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
            deductions_json = excluded.deductions_json,
            pay_date_label = excluded.pay_date_label`,
          [
            `ps-${yearMonth.replace('-', '')}-${emp.id}`,
            runId,
            emp.id,
            yearMonth,
            monthLabel,
            `${today} 已发放`,
            gross,
            social + housing,
            tax,
            net,
            JSON.stringify(earnings),
            JSON.stringify(deductions)
          ]
        );
      }

      this.engine.run(
        'UPDATE payroll_runs SET total_gross = ?, total_net = ? WHERE id = ?',
        [totalGross, totalNet, runId]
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
