import React, { useEffect, useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  AttendanceDay,
  DepartmentAttendanceSummary,
  LeaveBalance
} from '../../core/types/domain';

export const AttendanceCard: React.FC = () => {
  const { repos, currentUser, dataVersion, setLeaveModalOpen, notifyDataChanged } = useApp();
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [calendar, setCalendar] = useState<AttendanceDay[]>([]);
  const [selectedDay, setSelectedDay] = useState(16);
  const [companySummary, setCompanySummary] = useState<DepartmentAttendanceSummary[]>([]);

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    void (async () => {
      const [bal, cal] = await Promise.all([
        repos.attendance.getLeaveBalances(currentUser.employeeId, 2026),
        repos.attendance.getMonthlyCalendar(currentUser.employeeId, '2026-12')
      ]);
      if (!active) return;
      setBalances(bal);
      setCalendar(cal);
      if (currentUser.role === 'super_admin') {
        const sum = await repos.attendance.getCompanySummary(currentUser, '2026-12');
        if (active) setCompanySummary(sum);
      } else {
        setCompanySummary([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser) return null;

  const selectedDayInfo = calendar.find((d) => d.day === selectedDay) ?? null;
  const todayInfo = calendar.find((d) => d.day === 16) ?? null;

  const handlePunch = async () => {
    if (!repos) return;
    const isCheckedIn = Boolean(todayInfo?.checkInTime);
    const rec = await repos.attendance.clockInOrOut(
      currentUser.employeeId,
      isCheckedIn ? 'check_out' : 'check_in'
    );
    notifyDataChanged(
      isCheckedIn
        ? `下班打卡成功（${rec.checkOutTime}）`
        : `上班打卡成功（${rec.checkInTime}）`
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <div className="muted-text" style={{ fontSize: '12px' }}>
          假期余额与审批、考勤日历共享同一数据源
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => void handlePunch()}>
            <Clock size={14} />
            {todayInfo?.checkInTime
              ? todayInfo.checkOutTime
                ? '更新签退'
                : '下班打卡'
              : '上班打卡'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setLeaveModalOpen(true)}
          >
            <Plus size={14} /> 发起请假
          </button>
        </div>
      </div>

      <div className="stat-grid-3">
        {balances.map((b) => {
          const pct = b.totalDays > 0 ? Math.min(100, Math.round((b.remainingDays / b.totalDays) * 100)) : 0;
          return (
            <div key={b.id} className="stat-tile" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>{b.leaveName}</span>
                <span className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                  共 {b.totalDays.toFixed(1)} 天
                </span>
              </div>
              <div className="tabular-nums" style={{ fontSize: '18px', fontWeight: 600 }}>
                {b.remainingDays.toFixed(1)}{' '}
                <span className="muted-text" style={{ fontSize: '12px', fontWeight: 400 }}>
                  天可用
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600 }} className="tabular-nums">
            2026年12月 个人考勤日历
          </span>
          <div className="muted-text" style={{ display: 'flex', gap: '12px', fontSize: '12px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span className="status-dot" style={{ background: 'var(--success)' }} /> 正常
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span className="status-dot" style={{ background: 'var(--primary)' }} /> 休假/今日
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span className="status-dot" style={{ background: 'var(--warning)' }} /> 迟到
            </span>
          </div>
        </div>

        <div
          className="calendar-grid muted-text"
          style={{ textAlign: 'center', fontSize: '12px', fontWeight: 600 }}
        >
          <div>一</div>
          <div>二</div>
          <div>三</div>
          <div>四</div>
          <div>五</div>
          <div>六</div>
          <div>日</div>
        </div>

        <div className="calendar-grid">
          {/* 2026-12-01 is Tuesday */}
          <div />
          {calendar.map((d) => {
            const dotColor =
              d.status === 'normal'
                ? 'var(--success)'
                : d.status === 'late'
                ? 'var(--warning)'
                : d.status === 'leave' || d.status === 'today'
                ? 'var(--primary)'
                : '';
            const shortTag =
              d.day === 16
                ? d.checkInTime
                  ? '已打卡'
                  : '今日'
                : d.status === 'leave'
                ? '休假'
                : d.status === 'late'
                ? '迟到'
                : d.status === 'weekend'
                ? '休'
                : '';

            return (
              <button
                key={d.day}
                type="button"
                className={`calendar-cell ${selectedDay === d.day ? 'is-selected' : ''}`}
                onClick={() => setSelectedDay(d.day)}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    width: '100%'
                  }}
                >
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: '12px',
                      fontWeight: d.day === 16 ? 700 : 500,
                      color: d.day === 16 ? 'var(--primary)' : 'inherit'
                    }}
                  >
                    {d.day}
                  </span>
                  {dotColor ? <span className="status-dot" style={{ background: dotColor }} /> : null}
                </div>
                <span className="muted-text" style={{ fontSize: '12px' }}>
                  {shortTag}
                </span>
              </button>
            );
          })}
        </div>

        {selectedDayInfo ? (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              padding: '10px 12px',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: '8px',
              fontSize: '12px'
            }}
          >
            <div>
              <span className="tabular-nums" style={{ fontWeight: 600 }}>
                12月{selectedDayInfo.day}日：
              </span>
              <span className="muted-text">{selectedDayInfo.label}</span>
            </div>
            <div className="muted-text tabular-nums">
              上班 {selectedDayInfo.checkInTime ?? '未打卡'} · 下班{' '}
              {selectedDayInfo.checkOutTime ?? '未打卡'}
            </div>
          </div>
        ) : null}
      </div>

      {currentUser.role === 'super_admin' && companySummary.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 600 }}>
              全公司部门考勤月度汇总（仅最高权限管理员可见）
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>部门</th>
                  <th>在职</th>
                  <th>今日在岗</th>
                  <th>月度出勤率</th>
                </tr>
              </thead>
              <tbody>
                {companySummary.map((row) => (
                  <tr key={row.departmentId}>
                    <td style={{ fontWeight: 500 }}>{row.departmentName}</td>
                    <td className="tabular-nums">{row.headcount}</td>
                    <td className="tabular-nums">{row.onDutyToday}</td>
                    <td className="tabular-nums" style={{ fontWeight: 600, color: 'var(--success)' }}>
                      {row.attendanceRate.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
};
