import React, { useEffect, useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  ApprovalRequestDetail,
  AttendanceDay,
  DashboardOverview,
  LeaveBalance
} from '../../core/types/domain';

export const WorkbenchCard: React.FC = () => {
  const {
    repos,
    currentUser,
    dataVersion,
    openOrFocusCard,
    openEmployeeProfile,
    setLeaveModalOpen,
    setOnboardModalOpen,
    notifyDataChanged
  } = useApp();

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [todayRecord, setTodayRecord] = useState<AttendanceDay | null>(null);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [recentApprovals, setRecentApprovals] = useState<ApprovalRequestDetail[]>([]);

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    (async () => {
      const [ov, cal, bal, todo, init] = await Promise.all([
        repos.analytics.getOverviewMetrics(currentUser),
        repos.attendance.getMonthlyCalendar(currentUser.employeeId, '2026-12'),
        repos.attendance.getLeaveBalances(currentUser.employeeId, 2026),
        repos.approvals.listApprovals(currentUser, 'todo'),
        repos.approvals.listApprovals(currentUser, 'initiated')
      ]);
      if (!active) return;
      setOverview(ov);
      setTodayRecord(cal.find((d) => d.workDate === '2026-12-16') ?? null);
      setBalances(bal);
      const combined = currentUser.role === 'employee' ? init : [...todo, ...init];
      const unique = combined.filter(
        (item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx
      );
      setRecentApprovals(unique.slice(0, 4));
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser || !overview) {
    return <div className="muted-text" style={{ fontSize: '12px' }}>正在加载工作台数据...</div>;
  }

  const handleClock = async () => {
    if (!repos) return;
    const isCheckedIn = Boolean(todayRecord?.checkInTime);
    const rec = await repos.attendance.clockInOrOut(
      currentUser.employeeId,
      isCheckedIn ? 'check_out' : 'check_in'
    );
    notifyDataChanged(
      isCheckedIn
        ? `下班打卡成功（${rec.checkOutTime}），已写入本地 SQLite`
        : `上班打卡成功（${rec.checkInTime}），已同步考勤日历`
    );
  };

  const checkedIn = Boolean(todayRecord?.checkInTime);
  const checkedOut = Boolean(todayRecord?.checkOutTime);
  const clockSummary = checkedIn
    ? checkedOut
      ? `上班 ${todayRecord?.checkInTime} · 下班 ${todayRecord?.checkOutTime}`
      : `已上班打卡 ${todayRecord?.checkInTime} · 工作中`
    : '尚未打卡 · 标准班次 09:30 - 18:30';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        <div>
          <h3 style={{ fontSize: '17px', fontWeight: 600 }}>上午好，{currentUser.displayName}</h3>
          <p className="muted-text tabular-nums" style={{ fontSize: '12px', marginTop: '3px' }}>
            2026年12月16日 · {currentUser.deptName} · {currentUser.roleLabel}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {currentUser.role === 'super_admin' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setOnboardModalOpen(true)}
            >
              <Plus size={14} /> 新增入职
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setLeaveModalOpen(true)}
            >
              <Plus size={14} /> 发起请假
            </button>
          )}
        </div>
      </div>

      {currentUser.role === 'super_admin' ? (
        <>
          <div className="stat-grid-4">
            <div className="stat-tile">
              <div className="stat-label">在职员工</div>
              <div className="stat-value tabular-nums">{overview.activeEmployees}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">待审批单据</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--warning)' }}>
                {overview.pendingApprovals}
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">试用期中</div>
              <div className="stat-value tabular-nums">{overview.probationEmployees}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">合同/试用预警</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--error)' }}>
                {overview.contractWarningsCount}
              </div>
            </div>
          </div>

          {overview.alerts.length > 0 ? (
            <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>智能人事待办提醒</span>
                <span className="muted-text" style={{ fontSize: '12px' }}>点击可滑出 360° 档案</span>
              </div>
              {overview.alerts.map((al) => (
                <div
                  key={al.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-warning">
                      {al.kind === 'probation' ? '试用期' : '合同预警'}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 600 }}>{al.employeeName}</span>
                    <span className="muted-text" style={{ fontSize: '12px' }}>{al.message}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => openEmployeeProfile(al.employeeId)}
                  >
                    查看档案
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openOrFocusCard('organization', true)}
            >
              并排打开组织与员工
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openOrFocusCard('admin', true)}
            >
              权限与数据备份
            </button>
          </div>
        </>
      ) : null}

      {currentUser.role === 'manager' ? (
        <>
          <div className="stat-grid-3">
            <div className="stat-tile">
              <div className="stat-label">{currentUser.deptName}成员</div>
              <div className="stat-value tabular-nums">{overview.teamTotal} 人</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">今日在岗</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--success)' }}>
                {overview.teamOnDutyToday} 人
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">待我审批</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--warning)' }}>
                {overview.pendingApprovals} 条
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openOrFocusCard('team', true)}
            >
              并排查看我的团队
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openOrFocusCard('approvals', true)}
            >
              处理部门审批
            </button>
          </div>
        </>
      ) : null}

      {currentUser.role === 'employee' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '12px'
          }}
        >
          <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>今日考勤打卡</span>
              <span className={`badge ${checkedIn ? 'badge-success' : 'badge-primary'}`}>
                {checkedIn ? (checkedOut ? '已签退' : '已打卡') : '待打卡'}
              </span>
            </div>
            <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
              {clockSummary}
            </div>
            <div>
              <button type="button" className="btn btn-primary" onClick={() => void handleClock()}>
                <Clock size={14} />
                {checkedIn ? (checkedOut ? '更新下班打卡' : '立即下班打卡') : '立即上班打卡'}
              </button>
            </div>
          </div>

          <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>我的假期余额</span>
              <button
                type="button"
                className="primary-text"
                style={{ fontSize: '12px', fontWeight: 600 }}
                onClick={() => openOrFocusCard('attendance')}
              >
                考勤日历
              </button>
            </div>
            <div className="stat-grid-3">
              {balances.map((b) => (
                <div
                  key={b.id}
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '8px',
                    textAlign: 'center'
                  }}
                >
                  <div className="muted-text" style={{ fontSize: '12px' }}>{b.leaveName}</div>
                  <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 600, marginTop: '2px' }}>
                    {b.remainingDays.toFixed(1)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', fontWeight: 600 }}>近期审批动态</span>
          <button
            type="button"
            className="primary-text"
            style={{ fontSize: '12px', fontWeight: 500 }}
            onClick={() => openOrFocusCard('approvals', currentUser.role !== 'employee')}
          >
            进入审批中心
          </button>
        </div>

        {recentApprovals.length === 0 ? (
          <div className="muted-text" style={{ fontSize: '12px' }}>暂无审批记录</div>
        ) : (
          recentApprovals.map((apr) => (
            <div
              key={apr.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                paddingTop: '8px',
                borderTop: '1px solid var(--border)',
                fontSize: '12px'
              }}
            >
              <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {apr.title}
              </span>
              <span
                className={`badge ${
                  apr.status === 'pending'
                    ? 'badge-warning'
                    : apr.status === 'approved'
                    ? 'badge-success'
                    : 'badge-error'
                }`}
              >
                {apr.status === 'pending' ? '待审批' : apr.status === 'approved' ? '已同意' : '已驳回'}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
