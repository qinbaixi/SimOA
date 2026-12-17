import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../app/AppContext';
import {
  OkrGoal,
  PayrollDraftLine,
  PayrollRun,
  PayslipDetail
} from '../../core/types/domain';

type PayrollTab = 'payslip' | 'okr' | 'runs';

const OKR_CYCLES = ['2026 Q4', '2027 Q1'] as const;

function formatCurrency(value: number, masked = false): string {
  if (masked) return '****.**';
  return `¥${value.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function getOkrHealth(progress: number): { label: string; cls: string } {
  if (progress >= 75) return { label: '状态健康', cls: 'badge-success' };
  if (progress >= 45) return { label: '稳步推进', cls: 'badge-warning' };
  return { label: '需要关注', cls: 'badge-error' };
}

export const PayrollCard: React.FC = () => {
  const { repos, currentUser, dataVersion, notifyDataChanged, showToast } = useApp();
  const isAdmin = currentUser?.role === 'super_admin';

  const [activeTab, setActiveTab] = useState<PayrollTab>('payslip');

  // My Payslips state
  const [payslips, setPayslips] = useState<PayslipDetail[]>([]);
  const [selectedPayslipMonth, setSelectedPayslipMonth] = useState<string>('');
  const [maskSalary, setMaskSalary] = useState(false);

  // OKR state
  const [cycle, setCycle] = useState<string>('2026 Q4');
  const [okrs, setOkrs] = useState<OkrGoal[]>([]);
  const [showCreateOkr, setShowCreateOkr] = useState(false);
  const [newOkrTitle, setNewOkrTitle] = useState('');
  const [newKrTexts, setNewKrTexts] = useState<string[]>(['', '']);
  const [creatingOkr, setCreatingOkr] = useState(false);
  const [confirmDeleteOkrId, setConfirmDeleteOkrId] = useState<string | null>(null);

  // Admin Payroll Runs state
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [selectedRunMonth, setSelectedRunMonth] = useState<string>('');
  const [runLines, setRunLines] = useState<PayrollDraftLine[]>([]);
  const [bonusDrafts, setBonusDrafts] = useState<Record<string, string>>({});
  const [savingBonusEmpId, setSavingBonusEmpId] = useState<string | null>(null);
  const [publishingRun, setPublishingRun] = useState(false);

  useEffect(() => {
    if (!isAdmin && activeTab === 'runs') {
      setActiveTab('payslip');
    }
  }, [isAdmin, activeTab]);

  const loadPayslips = useCallback(async () => {
    if (!repos || !currentUser) return;
    try {
      const list = await repos.payroll.listMyPayslips(currentUser.employeeId);
      setPayslips(list);
      setSelectedPayslipMonth((prev) =>
        prev && list.some((p) => p.yearMonth === prev) ? prev : list[0]?.yearMonth ?? ''
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载工资条失败', 'error');
    }
  }, [repos, currentUser, showToast]);

  const loadOkrs = useCallback(async () => {
    if (!repos || !currentUser) return;
    try {
      const list = await repos.performance.listObjectives(currentUser, cycle);
      setOkrs(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载 OKR 失败', 'error');
    }
  }, [repos, currentUser, cycle, showToast]);

  const loadAdminPayroll = useCallback(async () => {
    if (!repos || !currentUser || currentUser.role !== 'super_admin') return;
    try {
      const runList = await repos.payroll.listPayrollRuns(currentUser);
      setRuns(runList);
      const targetMonth =
        selectedRunMonth && runList.some((r) => r.yearMonth === selectedRunMonth)
          ? selectedRunMonth
          : runList.find((r) => r.status === 'draft')?.yearMonth ?? runList[0]?.yearMonth ?? '';
      if (targetMonth && targetMonth !== selectedRunMonth) {
        setSelectedRunMonth(targetMonth);
      }
      if (targetMonth) {
        const lines = await repos.payroll.getPayrollRunLines(currentUser, targetMonth);
        setRunLines(lines);
        const nextDrafts: Record<string, string> = {};
        for (const line of lines) {
          nextDrafts[line.employeeId] = String(line.bonus);
        }
        setBonusDrafts(nextDrafts);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载算薪明细失败', 'error');
    }
  }, [repos, currentUser, selectedRunMonth, showToast]);

  useEffect(() => {
    void loadPayslips();
  }, [loadPayslips, dataVersion]);

  useEffect(() => {
    void loadOkrs();
  }, [loadOkrs, dataVersion]);

  useEffect(() => {
    if (isAdmin && activeTab === 'runs') {
      void loadAdminPayroll();
    }
  }, [isAdmin, activeTab, loadAdminPayroll, dataVersion]);

  const selectedPayslip = useMemo(
    () => payslips.find((p) => p.yearMonth === selectedPayslipMonth) ?? payslips[0] ?? null,
    [payslips, selectedPayslipMonth]
  );

  const selectedRun = useMemo(
    () => runs.find((r) => r.yearMonth === selectedRunMonth) ?? runs[0] ?? null,
    [runs, selectedRunMonth]
  );

  const handleUpdateKr = async (okrId: string, krId: string, progress: number) => {
    if (!repos || !currentUser) return;
    try {
      const updated = await repos.performance.updateKeyResultProgress(
        currentUser,
        okrId,
        krId,
        progress
      );
      setOkrs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新关键结果进度失败', 'error');
    }
  };

  const handleCreateOkr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos || !currentUser) return;
    const validKrs = newKrTexts.map((t) => t.trim()).filter(Boolean);
    if (!newOkrTitle.trim() || validKrs.length === 0) {
      showToast('请填写目标名称和至少 1 条关键结果', 'warning');
      return;
    }
    setCreatingOkr(true);
    try {
      await repos.performance.createObjective(currentUser, {
        cycle,
        title: newOkrTitle.trim(),
        keyResults: validKrs
      });
      setNewOkrTitle('');
      setNewKrTexts(['', '']);
      setShowCreateOkr(false);
      notifyDataChanged(`已新增 ${cycle} 季度目标`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建目标失败', 'error');
    } finally {
      setCreatingOkr(false);
    }
  };

  const handleDeleteOkr = async (okrId: string) => {
    if (!repos || !currentUser) return;
    try {
      await repos.performance.deleteObjective(currentUser, okrId);
      setConfirmDeleteOkrId(null);
      notifyDataChanged('已删除季度目标', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除目标失败', 'error');
    }
  };

  const handleSaveBonus = async (empId: string) => {
    if (!repos || !currentUser || !selectedRun) return;
    const parsed = Number(bonusDrafts[empId]);
    if (!Number.isFinite(parsed) || parsed < 0) {
      showToast('请输入不小于 0 的绩效奖金金额', 'warning');
      return;
    }
    setSavingBonusEmpId(empId);
    try {
      const updatedLines = await repos.payroll.updateDraftBonus(
        currentUser,
        selectedRun.yearMonth,
        empId,
        parsed
      );
      setRunLines(updatedLines);
      const runList = await repos.payroll.listPayrollRuns(currentUser);
      setRuns(runList);
      showToast('已更新员工本月绩效奖金并重算税前税后', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新绩效奖金失败', 'error');
    } finally {
      setSavingBonusEmpId(null);
    }
  };

  const handlePublishRun = async () => {
    if (!repos || !currentUser || !selectedRun) return;
    setPublishingRun(true);
    try {
      await repos.payroll.publishPayrollRun(currentUser, selectedRun.yearMonth);
      notifyDataChanged(
        `已正式发布 ${selectedRun.yearMonth} 工资条，全员现可查看个人明细`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发薪确认失败', 'error');
    } finally {
      setPublishingRun(false);
    }
  };

  const handleExportCsv = () => {
    if (!selectedRun || runLines.length === 0) return;
    const headers = [
      '工号',
      '姓名',
      '部门',
      '基本薪资',
      '岗位及餐补津贴',
      '月度绩效奖金',
      '应发合计',
      '社保公积金个人',
      '个人所得税',
      '实发净薪'
    ];
    const rows = runLines.map((line) => [
      line.employeeNo,
      line.employeeName,
      line.departmentName,
      line.baseSalary.toFixed(2),
      line.allowance.toFixed(2),
      line.bonus.toFixed(2),
      line.grossPay.toFixed(2),
      line.socialAndHousing.toFixed(2),
      line.tax.toFixed(2),
      line.netPay.toFixed(2)
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((cols) => cols.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SimOA-算薪明细-${selectedRun.yearMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${selectedRun.yearMonth} 算薪明细 CSV`, 'success');
  };

  if (!currentUser) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Tabs */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10
        }}
      >
        <div className="segmented" role="tablist" aria-label="薪酬与绩效模块切换">
          <button
            type="button"
            className={`segmented-item ${activeTab === 'payslip' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('payslip')}
          >
            我的工资条
          </button>
          <button
            type="button"
            className={`segmented-item ${activeTab === 'okr' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('okr')}
          >
            季度 OKR
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`segmented-item ${activeTab === 'runs' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('runs')}
            >
              全员算薪明细
            </button>
          )}
        </div>

        {activeTab === 'payslip' && (
          <div className="row-gap-sm no-print">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setMaskSalary((prev) => !prev)}
            >
              {maskSalary ? '显示金额' : '脱敏隐藏'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.print()}
              disabled={!selectedPayslip}
            >
              打印工资条
            </button>
          </div>
        )}
      </div>

      {/* Tab 1: Personal Payslip */}
      {activeTab === 'payslip' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {payslips.length === 0 ? (
            <div className="empty-state" style={{ padding: 32 }}>
              暂无已发放的个人工资条记录
            </div>
          ) : (
            <>
              <div className="row-gap-sm no-print" style={{ flexWrap: 'wrap' }}>
                {payslips.map((ps) => (
                  <button
                    key={ps.id}
                    type="button"
                    className={`btn btn-sm ${
                      selectedPayslip?.yearMonth === ps.yearMonth ? 'btn-primary' : 'btn-secondary'
                    }`}
                    onClick={() => setSelectedPayslipMonth(ps.yearMonth)}
                  >
                    {ps.monthLabel}
                  </button>
                ))}
              </div>

              {selectedPayslip && (
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                    background: 'var(--surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10
                    }}
                  >
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16 }}>
                        {selectedPayslip.monthLabel} 个人薪资单
                      </h3>
                      <div className="muted-text" style={{ fontSize: 12, marginTop: 4 }}>
                        {currentUser.displayName} · {currentUser.deptName} · {selectedPayslip.payDateLabel}
                      </div>
                    </div>
                    <span className="badge badge-success">已核算发放</span>
                  </div>

                  {/* Summary Tiles */}
                  <div className="stat-grid-4">
                    <div className="stat-tile">
                      <span className="stat-label">应发合计</span>
                      <div className="stat-value tabular-nums">
                        {formatCurrency(selectedPayslip.grossPay, maskSalary)}
                      </div>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-label">社保公积金</span>
                      <div className="stat-value tabular-nums">
                        -{formatCurrency(selectedPayslip.deductions, maskSalary)}
                      </div>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-label">个人所得税</span>
                      <div className="stat-value tabular-nums">
                        -{formatCurrency(selectedPayslip.tax, maskSalary)}
                      </div>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-label">实发净薪</span>
                      <div className="stat-value tabular-nums primary-text">
                        {formatCurrency(selectedPayslip.netPay, maskSalary)}
                      </div>
                    </div>
                  </div>

                  {/* Breakdown Columns */}
                  <div className="stat-grid-2">
                    <div className="subtle-box" style={{ padding: 12 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>收入构成明细</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {selectedPayslip.earningsBreakdown.map((item, idx) => (
                          <div
                            key={`earn-${idx}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 13
                            }}
                          >
                            <span className="muted-text">{item.name}</span>
                            <span className="tabular-nums" style={{ fontWeight: 500 }}>
                              {formatCurrency(item.amount, maskSalary)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="subtle-box" style={{ padding: 12 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>代扣代缴明细</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {selectedPayslip.deductionsBreakdown.map((item, idx) => (
                          <div
                            key={`ded-${idx}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 13
                            }}
                          >
                            <span className="muted-text">{item.name}</span>
                            <span
                              className="tabular-nums"
                              style={{ fontWeight: 500, color: 'var(--error)' }}
                            >
                              {maskSalary
                                ? '****.**'
                                : `${item.amount < 0 ? '-' : ''}${formatCurrency(
                                    Math.abs(item.amount),
                                    false
                                  )}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 2: Quarterly OKRs */}
      {activeTab === 'okr' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div className="row-gap-sm">
              {OKR_CYCLES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`btn btn-sm ${cycle === c ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setCycle(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreateOkr((prev) => !prev)}
            >
              {showCreateOkr ? '收起新建表单' : '+ 新建目标'}
            </button>
          </div>

          {showCreateOkr && (
            <form
              onSubmit={handleCreateOkr}
              className="subtle-box"
              style={{
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>新建 {cycle} 目标（OKR）</div>
              <div>
                <label className="field-label">目标名称 (O)</label>
                <input
                  type="text"
                  className="field-input"
                  placeholder="例如：O1：推动部门数字化流程效率提升 30%"
                  value={newOkrTitle}
                  onChange={(e) => setNewOkrTitle(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="field-label" style={{ marginBottom: 0 }}>
                    关键结果 (KR)
                  </label>
                  {newKrTexts.length < 3 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => setNewKrTexts((prev) => [...prev, ''])}
                    >
                      + 添加 KR
                    </button>
                  )}
                </div>
                {newKrTexts.map((text, index) => (
                  <div key={`new-kr-${index}`} className="row-gap-sm" style={{ width: '100%' }}>
                    <input
                      type="text"
                      className="field-input"
                      placeholder={`KR${index + 1}：可衡量的具体结果`}
                      value={text}
                      onChange={(e) =>
                        setNewKrTexts((prev) =>
                          prev.map((item, idx) => (idx === index ? e.target.value : item))
                        )
                      }
                    />
                    {newKrTexts.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() =>
                          setNewKrTexts((prev) => prev.filter((_, idx) => idx !== index))
                        }
                      >
                        移除
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="row-gap-sm" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowCreateOkr(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={creatingOkr}>
                  {creatingOkr ? '提交中...' : '确认创建'}
                </button>
              </div>
            </form>
          )}

          {okrs.length === 0 ? (
            <div className="empty-state" style={{ padding: 30 }}>
              {cycle} 暂无对齐目标，点击上方「+ 新建目标」立即制定本季度重点方向
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {okrs.map((okr) => {
                const health = getOkrHealth(okr.progress);
                const canDelete =
                  okr.ownerId === currentUser.employeeId || currentUser.role === 'super_admin';
                const canEditKr =
                  okr.ownerId === currentUser.employeeId ||
                  currentUser.role === 'manager' ||
                  currentUser.role === 'super_admin';
                return (
                  <div
                    key={okr.id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      padding: 14,
                      background: 'var(--surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10,
                        flexWrap: 'wrap'
                      }}
                    >
                      <div>
                        <div className="row-gap-sm" style={{ marginBottom: 4 }}>
                          <span className="badge badge-primary">{okr.cycle}</span>
                          <span className="badge badge-muted">负责人：{okr.ownerName}</span>
                          <span className={`badge ${health.cls}`}>{health.label}</span>
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 600 }}>{okr.title}</div>
                      </div>

                      <div className="row-gap-sm">
                        <strong className="primary-text tabular-nums" style={{ fontSize: 18 }}>
                          {okr.progress}%
                        </strong>
                        {canDelete &&
                          (confirmDeleteOkrId === okr.id ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-danger btn-xs"
                                onClick={() => void handleDeleteOkr(okr.id)}
                              >
                                确认删除
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => setConfirmDeleteOkrId(null)}
                              >
                                取消
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => setConfirmDeleteOkrId(okr.id)}
                            >
                              删除
                            </button>
                          ))}
                      </div>
                    </div>

                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, Math.max(0, okr.progress))}%` }}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {okr.keyResults.map((kr) => (
                        <div
                          key={kr.id}
                          className="subtle-box"
                          style={{
                            padding: '8px 10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 10
                            }}
                          >
                            <span style={{ fontSize: 13 }}>{kr.text}</span>
                            <span
                              className="tabular-nums"
                              style={{ fontSize: 12, fontWeight: 600, minWidth: 40, textAlign: 'right' }}
                            >
                              {kr.progress}%
                            </span>
                          </div>
                          {canEditKr && (
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={kr.progress}
                              aria-label={`${kr.text} 进度滑块`}
                              onChange={(e) =>
                                void handleUpdateKr(okr.id, kr.id, Number(e.target.value))
                              }
                              style={{ width: '100%', accentColor: 'var(--primary)' }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Super Admin Payroll Run & Full Breakdown */}
      {activeTab === 'runs' && isAdmin && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div className="row-gap-sm" style={{ flexWrap: 'wrap' }}>
              {runs.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  className={`btn btn-sm ${
                    selectedRun?.yearMonth === run.yearMonth ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => setSelectedRunMonth(run.yearMonth)}
                >
                  {run.yearMonth}
                  <span
                    className={`badge ${run.status === 'published' ? 'badge-success' : 'badge-warning'}`}
                    style={{ marginLeft: 6, padding: '1px 6px' }}
                  >
                    {run.status === 'published' ? '已发放' : '待发草稿'}
                  </span>
                </button>
              ))}
            </div>

            <div className="row-gap-sm">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleExportCsv}
                disabled={runLines.length === 0}
              >
                导出算薪明细 CSV
              </button>
              {selectedRun?.status === 'draft' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handlePublishRun()}
                  disabled={publishingRun}
                >
                  {publishingRun ? '核算发放中...' : '一键确认发薪'}
                </button>
              )}
            </div>
          </div>

          {selectedRun && (
            <>
              <div className="stat-grid-4">
                <div className="stat-tile">
                  <span className="stat-label">算薪人数</span>
                  <div className="stat-value tabular-nums">{selectedRun.headcount} 人</div>
                </div>
                <div className="stat-tile">
                  <span className="stat-label">全员应发总额</span>
                  <div className="stat-value tabular-nums">{formatCurrency(selectedRun.totalGross)}</div>
                </div>
                <div className="stat-tile">
                  <span className="stat-label">全员实发总额</span>
                  <div className="stat-value tabular-nums primary-text">
                    {formatCurrency(selectedRun.totalNet)}
                  </div>
                </div>
                <div className="stat-tile">
                  <span className="stat-label">批次状态</span>
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>
                    {selectedRun.status === 'published'
                      ? `已发放（${selectedRun.publishedAt ?? ''}）`
                      : '待核对草稿（可调整奖金）'}
                  </div>
                </div>
              </div>

              {selectedRun.status === 'draft' && (
                <div className="banner">
                  当前为待发草稿批次：可直接在下表修改任意员工的「月度绩效奖金」并点击保存，系统将自动重算税前、个税、实发与全公司汇总金额；核对无误后点击右上角「一键确认发薪」。
                </div>
              )}

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>工号</th>
                      <th>姓名</th>
                      <th>部门</th>
                      <th>基本薪资</th>
                      <th>岗位补贴</th>
                      <th>月度绩效奖金</th>
                      <th>应发合计</th>
                      <th>五险一金</th>
                      <th>个税</th>
                      <th>实发净薪</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runLines.map((line) => {
                      const draftVal = bonusDrafts[line.employeeId] ?? String(line.bonus);
                      const isDirty = Number(draftVal) !== line.bonus;
                      const isDraft = selectedRun.status === 'draft';
                      return (
                        <tr key={line.employeeId}>
                          <td className="tabular-nums">{line.employeeNo}</td>
                          <td style={{ fontWeight: 600 }}>{line.employeeName}</td>
                          <td>{line.departmentName}</td>
                          <td className="tabular-nums">{formatCurrency(line.baseSalary)}</td>
                          <td className="tabular-nums">{formatCurrency(line.allowance)}</td>
                          <td>
                            {isDraft ? (
                              <div className="row-gap-sm" style={{ alignItems: 'center' }}>
                                <input
                                  type="number"
                                  min={0}
                                  step={100}
                                  className="field-input tabular-nums"
                                  style={{ width: 96, padding: '4px 8px' }}
                                  value={draftVal}
                                  aria-label={`${line.employeeName} 月度绩效奖金`}
                                  onChange={(e) =>
                                    setBonusDrafts((prev) => ({
                                      ...prev,
                                      [line.employeeId]: e.target.value
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveBonus(line.employeeId);
                                    }
                                  }}
                                />
                                {isDirty && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    disabled={savingBonusEmpId === line.employeeId}
                                    onClick={() => void handleSaveBonus(line.employeeId)}
                                  >
                                    {savingBonusEmpId === line.employeeId ? '...' : '保存'}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="tabular-nums">{formatCurrency(line.bonus)}</span>
                            )}
                          </td>
                          <td className="tabular-nums" style={{ fontWeight: 500 }}>
                            {formatCurrency(line.grossPay)}
                          </td>
                          <td className="tabular-nums">{formatCurrency(line.socialAndHousing)}</td>
                          <td className="tabular-nums">{formatCurrency(line.tax)}</td>
                          <td className="tabular-nums primary-text" style={{ fontWeight: 600 }}>
                            {formatCurrency(line.netPay)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
