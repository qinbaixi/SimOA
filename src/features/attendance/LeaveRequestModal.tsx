import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { LeaveBalance, LeaveType } from '../../core/types/domain';

export const LeaveRequestModal: React.FC = () => {
  const {
    repos,
    currentUser,
    leaveModalOpen,
    setLeaveModalOpen,
    openOrFocusCard,
    notifyDataChanged,
    showToast
  } = useApp();

  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [leaveType, setLeaveType] = useState<LeaveType>('annual');
  const [startDate, setStartDate] = useState('2026-12-22');
  const [days, setDays] = useState(2);
  const [reason, setReason] = useState('处理个人事务，相关工作已提前交接');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!repos || !currentUser || !leaveModalOpen) return;
    let active = true;
    void repos.attendance.getLeaveBalances(currentUser.employeeId, 2026).then((list) => {
      if (active) setBalances(list);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, leaveModalOpen]);

  if (!leaveModalOpen || !currentUser) return null;

  const activeBal = balances.find((b) => b.leaveType === leaveType);
  const available = activeBal?.remainingDays ?? 0;
  const leaveName = activeBal?.leaveName ?? '假期';
  const remainingAfter = Number((available - days).toFixed(1));
  const insufficient = remainingAfter < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos || insufficient) return;
    setSubmitting(true);
    try {
      await repos.approvals.submitApproval(currentUser, {
        category: '请假申请',
        leaveType,
        startDate,
        days,
        reason
      });
      setLeaveModalOpen(false);
      if (currentUser.role !== 'employee') {
        openOrFocusCard('approvals', true);
      }
      notifyDataChanged('请假申请已写入本地 SQLite，审批中心已同步更新');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '提交失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="发起请假申请"
      onClick={() => setLeaveModalOpen(false)}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div>
            <h2 style={{ fontSize: '15px', fontWeight: 600 }}>发起请假申请（3 步极简向导）</h2>
            <p className="muted-text" style={{ fontSize: '12px', marginTop: '2px' }}>
              实时校验可用额度，提交后自动流转至审批中心
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭弹窗"
            onClick={() => setLeaveModalOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label className="field-label" htmlFor="lv-type">① 选择假期类型</label>
              <select
                id="lv-type"
                className="field-input"
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              >
                {balances.map((b) => (
                  <option key={b.id} value={b.leaveType}>
                    {b.leaveName}（当前可用 {b.remainingDays.toFixed(1)} 天）
                  </option>
                ))}
              </select>
            </div>

            <div className="stat-grid-2">
              <div>
                <label className="field-label" htmlFor="lv-date">② 开始日期</label>
                <input
                  id="lv-date"
                  type="date"
                  className="field-input tabular-nums"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="lv-days">申请天数</label>
                <select
                  id="lv-days"
                  className="field-input tabular-nums"
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                >
                  <option value={0.5}>0.5 天（半天）</option>
                  <option value={1}>1.0 天</option>
                  <option value={2}>2.0 天</option>
                  <option value={3}>3.0 天</option>
                  <option value={5}>5.0 天</option>
                </select>
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="lv-reason">③ 请假事由</label>
              <textarea
                id="lv-reason"
                rows={2}
                className="field-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <div className={`banner tabular-nums ${insufficient ? 'badge-error' : 'badge-success'}`}>
              {insufficient ? (
                <>
                  <strong>余额不足：</strong>当前剩余{leaveName} {available.toFixed(1)} 天，本次申请{' '}
                  {days.toFixed(1)} 天超出可用额度，请缩短天数或切换假期类型。
                </>
              ) : (
                <>
                  <strong>额度校验通过：</strong>当前剩余{leaveName} {available.toFixed(1)} 天，本次请假{' '}
                  {days.toFixed(1)} 天，审批通过后预计剩余 <strong>{remainingAfter.toFixed(1)} 天</strong>。
                </>
              )}
            </div>
          </div>

          <div
            style={{
              padding: '12px 20px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '8px'
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setLeaveModalOpen(false)}
            >
              取消
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={insufficient || submitting}
            >
              {submitting ? '提交中...' : '提交请假申请'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
