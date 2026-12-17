import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Info, Plus } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  AttendanceDay,
  DepartmentAttendanceSummary,
  LeaveBalance
} from '../../core/types/domain';

const MONTHS = [
  { id: '2026-11', label: '2026年11月' },
  { id: '2026-12', label: '2026年12月' },
  { id: '2027-01', label: '2027年01月' }
];

function getMondayLeadingOffset(yearMonth: string): number {
  const dow = new Date(`${yearMonth}-01T12:00:00`).getDay();
  return dow === 0 ? 6 : dow - 1;
}

export const AttendanceCard: React.FC = () => {
  const { repos, currentUser, dataVersion, openRequestModal, notifyDataChanged } = useApp();
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [calendar, setCalendar] = useState<AttendanceDay[]>([]);
  const [monthIdx, setMonthIdx] = useState(1); // default 2026-12
  const [selectedDay, setSelectedDay] = useState(16);
  const [showRules, setShowRules] = useState(false);
  const [deptSummary, setDeptSummary] = useState<DepartmentAttendanceSummary[]>([]);

  const activeMonth = MONTHS[monthIdx];

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    void (async () => {
      const [bal, cal] = await Promise.all([
        repos.attendance.getLeaveBalances(currentUser.employeeId, 2026),
        repos.attendance.getMonthlyCalendar(currentUser.employeeId, activeMonth.id)
      ]);
      if (!active) return;
      setBalances(bal);
      setCalendar(cal);
      if (currentUser.role === 'super_admin' || currentUser.role === 'manager') {
        const sum = await repos.attendance.getCompanySummary(currentUser, activeMonth.id);
        if (active) setDeptSummary(sum);
      } else {
        setDeptSummary([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, activeMonth.id, dataVersion]);

  if (!currentUser) return null;

  const selectedDayInfo = calendar.find((d) => d.day === selectedDay) ?? calendar[0] ?? null;
  const todayInfo =
    activeMonth.id === '2026-12' ? calendar.find((d) => d.day === 16) ?? null : null;

  const normalCount = calendar.filter((d) => d.status === 'normal').length;
  const lateCount = calendar.filter((d) => d.status === 'late').length;
  const leaveCount = calendar.filter((d) => d.status === 'leave').length;
  const leadingBlanks = Array.from({ length: getMondayLeadingOffset(activeMonth.id) });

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
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '5px 10px', fontSize: '12px' }}
          onClick={() => setShowRules((v) => !v)}
        >
          <Info size={13} /> 班次与考勤规则
        </button>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => void handlePunch()}>
            <Clock size={14} />
            {todayInfo?.checkInTime
              ? todayInfo.checkOutTime
                ? '更新签退'
                : '下班打卡'
              : '今日打卡'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openRequestModal('请假申请')}
          >
            <Plus size={14} /> 发起请假
          </button>
        </div>
      </div>

      {showRules ? (
        <div className="banner badge-primary">
          <strong>考勤制度说明：</strong>标准班次 09:30 - 18:30（弹性 10 分钟内不计迟到）；漏打卡或迟到可点击对应日期直接发起「异常补卡」；加班每满 8 小时可申请换休 1 天调休假。
        </div>
      ) : null}

      <div className="stat-grid-3">
        {balances.map((b) => {
          const pct =
            b.totalDays > 0 ? Math.min(100, Math.round((b.remainingDays / b.totalDays) * 100)) : 0;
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="icon-btn"
              disabled={monthIdx === 0}
              aria-label="上一月"
              onClick={() => {
                setMonthIdx((i) => Math.max(0, i - 1));
                setSelectedDay(1);
              }}
            >
              <ChevronLeft size={14} />
            </button>
            <span style={{ fontSize: '13px', fontWeight: 600 }} className="tabular-nums">
              {activeMonth.label} 考勤日历
            </span>
            <button
              type="button"
              className="icon-btn"
              disabled={monthIdx === MONTHS.length - 1}
              aria-label="下一月"
              onClick={() => {
                setMonthIdx((i) => Math.min(MONTHS.length - 1, i + 1));
                setSelectedDay(1);
              }}
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="muted-text tabular-nums" style={{ display: 'flex', gap: '12px', fontSize: '12px' }}>
            <span>出勤 {normalCount} 天</span>
            <span>休假 {leaveCount} 次</span>
            <span style={{ color: lateCount > 0 ? 'var(--warning)' : 'inherit' }}>
              迟到 {lateCount} 次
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
          {leadingBlanks.map((_, idx) => (
            <div key={`blank-${idx}`} />
          ))}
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
              d.workDate === '2026-12-16'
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
                      fontWeight: d.workDate === '2026-12-16' ? 700 : 500,
                      color: d.workDate === '2026-12-16' ? 'var(--primary)' : 'inherit'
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
              alignItems: 'center',
              gap: '8px',
              fontSize: '12px'
            }}
          >
            <div>
              <span className="tabular-nums" style={{ fontWeight: 600 }}>
                {selectedDayInfo.workDate}：
              </span>
              <span className="muted-text">{selectedDayInfo.label}</span>
              <span className="muted-text tabular-nums" style={{ marginLeft: '10px' }}>
                上班 {selectedDayInfo.checkInTime ?? '未打卡'} · 下班{' '}
                {selectedDayInfo.checkOutTime ?? '未打卡'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {selectedDayInfo.status === 'late' || !selectedDayInfo.checkInTime ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '12px' }}
                  onClick={() => openRequestModal('异常补卡', selectedDayInfo.workDate)}
                >
                  申请补卡
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => openRequestModal('请假申请', selectedDayInfo.workDate)}
              >
                请假
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => openRequestModal('加班申请', selectedDayInfo.workDate)}
              >
                报加班
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {deptSummary.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 600 }}>
            {currentUser.role === 'super_admin'
              ? '全公司各部门考勤月度汇总'
              : '本部门考勤月度汇总'}
          </span>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>部门</th>
                  <th>在职</th>
                  <th>今日在岗</th>
                  <th>请假(天)</th>
                  <th>迟到(次)</th>
                  <th>出勤率</th>
                </tr>
              </thead>
              <tbody>
                {deptSummary.map((row) => (
                  <tr key={row.departmentId}>
                    <td style={{ fontWeight: 500 }}>{row.departmentName}</td>
                    <td className="tabular-nums">{row.headcount}</td>
                    <td className="tabular-nums">{row.onDutyToday}</td>
                    <td className="tabular-nums">{row.leaveDaysMonth.toFixed(1)}</td>
                    <td className="tabular-nums">{row.lateCountMonth}</td>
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
