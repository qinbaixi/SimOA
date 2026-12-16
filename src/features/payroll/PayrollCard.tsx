import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { OkrGoal, PayrollRun, PayslipDetail } from '../../core/types/domain';

function formatMoney(amount: number): string {
  return `¥ ${amount.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export const PayrollCard: React.FC = () => {
  const { repos, currentUser, dataVersion, notifyDataChanged, showToast } = useApp();
  const [payslips, setPayslips] = useState<PayslipDetail[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [revealed, setRevealed] = useState(false);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [okrs, setOkrs] = useState<OkrGoal[]>([]);

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    void (async () => {
      const [slips, goals] = await Promise.all([
        repos.payroll.listMyPayslips(currentUser.employeeId),
        repos.performance.listObjectives(currentUser, '2026 Q4')
      ]);
      if (!active) return;
      setPayslips(slips);
      setOkrs(goals);
      setSelectedMonth((prev) =>
        slips.some((s) => s.yearMonth === prev) ? prev : slips[0]?.yearMonth ?? ''
      );
      if (currentUser.role === 'super_admin') {
        const r = await repos.payroll.listPayrollRuns(currentUser);
        if (active) setRuns(r);
      } else {
        setRuns([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser) return null;

  const activeSlip = payslips.find((s) => s.yearMonth === selectedMonth) ?? payslips[0] ?? null;
  const decRun = runs.find((r) => r.yearMonth === '2026-12');

  const handlePublishDec = async () => {
    if (!repos) return;
    try {
      await repos.payroll.publishPayrollRun(currentUser, '2026-12');
      setSelectedMonth('2026-12');
      notifyDataChanged('已完成 2026年12月全员薪资核算并发放电子工资条');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发放失败', 'error');
    }
  };

  const handleBoostKr = async (okrId: string, krId: string, currentProgress: number) => {
    if (!repos) return;
    try {
      const next = Math.min(100, currentProgress + 5);
      await repos.performance.updateKeyResultProgress(currentUser, okrId, krId, next);
      notifyDataChanged(`关键结果进度已更新至 ${next}%`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新进度失败', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {currentUser.role === 'super_admin' && decRun ? (
        <div
          className="banner badge-primary"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>
            <strong>HR 全局算薪（仅最高权限）：</strong>2026年12月应发总额{' '}
            <span className="tabular-nums">{formatMoney(decRun.totalGross)}</span> ·{' '}
            {decRun.headcount} 人（{decRun.status === 'published' ? '已发放' : '草稿待发放'}）
          </span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '5px 12px', fontSize: '12px' }}
            disabled={decRun.status === 'published'}
            onClick={() => void handlePublishDec()}
          >
            {decRun.status === 'published' ? '12月已发放' : '一键发放 12 月工资条'}
          </button>
        </div>
      ) : null}

      {activeSlip ? (
        <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '14px', fontWeight: 600 }}>我的电子工资条</span>
              <span className="badge badge-success">{activeSlip.payDateLabel}</span>
            </div>

            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <select
                className="field-input"
                style={{ width: 'auto', padding: '5px 10px', fontSize: '12px' }}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                {payslips.map((s) => (
                  <option key={s.id} value={s.yearMonth}>
                    {s.monthLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '5px 10px', fontSize: '12px' }}
                onClick={() => setRevealed((v) => !v)}
              >
                {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                {revealed ? '隐藏金额' : '显示金额'}
              </button>
            </div>
          </div>

          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px'
            }}
          >
            <div>
              <div className="muted-text" style={{ fontSize: '12px' }}>
                {activeSlip.monthLabel} 实发工资
              </div>
              <div className="tabular-nums" style={{ fontSize: '20px', fontWeight: 600, marginTop: '2px' }}>
                {revealed ? formatMoney(activeSlip.netPay) : '¥ **,***.**'}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="muted-text" style={{ fontSize: '12px' }}>应发合计</div>
              <div className="tabular-nums" style={{ fontSize: '14px', fontWeight: 500, marginTop: '2px' }}>
                {revealed ? formatMoney(activeSlip.grossPay) : '¥ **,***.**'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
            {activeSlip.earningsBreakdown.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingBottom: '4px',
                  borderBottom: '1px solid var(--border)'
                }}
              >
                <span>{item.name}</span>
                <span className="tabular-nums" style={{ fontWeight: 500 }}>
                  {revealed ? formatMoney(item.amount) : '¥ *,***.**'}
                </span>
              </div>
            ))}
            {activeSlip.deductionsBreakdown.map((item, idx) => (
              <div
                key={idx}
                className="muted-text"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingBottom: '4px',
                  borderBottom: '1px solid var(--border)'
                }}
              >
                <span>{item.name}</span>
                <span className="tabular-nums">
                  {revealed ? formatMoney(item.amount) : '- ¥ *,***.**'}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="muted-text" style={{ fontSize: '12px', fontWeight: 600 }}>
          季度目标与关键结果（2026 Q4 OKR）
        </div>
        {okrs.map((okr) => (
          <div
            key={okr.id}
            className="subtle-box"
            style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
              <div>
                <span className="badge badge-primary">
                  {okr.cycle} · {okr.ownerName}
                </span>
                <h4 style={{ fontSize: '13px', fontWeight: 600, marginTop: '6px' }}>{okr.title}</h4>
              </div>
              <span className="primary-text tabular-nums" style={{ fontSize: '16px', fontWeight: 600 }}>
                {okr.progress}%
              </span>
            </div>

            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${okr.progress}%` }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {okr.keyResults.map((kr) => (
                <div
                  key={kr.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '12px'
                  }}
                >
                  <span className="muted-text">{kr.text}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <span className="tabular-nums" style={{ fontWeight: 600 }}>{kr.progress}%</span>
                    {currentUser.role === 'super_admin' || okr.ownerId === currentUser.employeeId ? (
                      <button
                        type="button"
                        className="primary-text"
                        style={{ fontSize: '12px', textDecoration: 'underline' }}
                        onClick={() => void handleBoostKr(okr.id, kr.id, kr.progress)}
                      >
                        +5%
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
