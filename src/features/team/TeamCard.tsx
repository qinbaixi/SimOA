import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  DepartmentAttendanceSummary,
  EmployeeSummary,
  EmploymentStatus
} from '../../core/types/domain';

export const TeamCard: React.FC = () => {
  const { repos, currentUser, dataVersion, openEmployeeProfile, openOrFocusCard } = useApp();
  const [members, setMembers] = useState<EmployeeSummary[]>([]);
  const [deptSummary, setDeptSummary] = useState<DepartmentAttendanceSummary[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EmploymentStatus | 'all'>('all');

  useEffect(() => {
    if (!repos || !currentUser || currentUser.role !== 'manager') return;
    let active = true;
    void Promise.all([
      repos.employees.listEmployees(currentUser, {
        search,
        status: statusFilter,
        page: 1,
        pageSize: 50
      }),
      repos.attendance.getCompanySummary(currentUser, '2026-12')
    ]).then(([res, sum]) => {
      if (!active) return;
      setMembers(res.items);
      setDeptSummary(sum);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion, search, statusFilter]);

  if (!currentUser) return null;

  const myDeptSum = deptSummary[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="banner badge-warning">
        数据权限范围：当前主管账号仅可查看「{currentUser.deptName}」下属成员与考勤概览。
      </div>

      {myDeptSum ? (
        <div className="stat-grid-3">
          <div className="stat-tile">
            <div className="stat-label">团队规模</div>
            <div className="stat-value tabular-nums">{myDeptSum.headcount} 人</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">今日在岗</div>
            <div className="stat-value tabular-nums" style={{ color: 'var(--success)' }}>
              {myDeptSum.onDutyToday} 人
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">本月出勤率</div>
            <div className="stat-value tabular-nums">{myDeptSum.attendanceRate.toFixed(1)}%</div>
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', flex: '1 1 180px' }}>
          <span
            className="muted-text"
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', display: 'inline-flex' }}
          >
            <Search size={14} />
          </span>
          <input
            type="text"
            className="field-input"
            style={{ paddingLeft: '32px' }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索团队成员或职位..."
          />
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {(
            [
              { k: 'all', label: '全部' },
              { k: 'regular', label: '正式' },
              { k: 'probation', label: '试用期' }
            ] as const
          ).map((f) => (
            <button
              key={f.k}
              type="button"
              className={`segmented-item ${statusFilter === f.k ? 'badge-primary' : ''}`}
              onClick={() => setStatusFilter(f.k)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>成员姓名</th>
              <th>职位</th>
              <th>用工状态</th>
              <th>今日考勤</th>
            </tr>
          </thead>
          <tbody>
            {members.map((emp) => (
              <tr
                key={emp.id}
                className="is-clickable"
                onClick={() => openEmployeeProfile(emp.id)}
              >
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="avatar-circle badge-primary">{emp.avatar}</span>
                    <div>
                      <div style={{ fontWeight: 600 }}>{emp.name}</div>
                      <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                        {emp.employeeNo}
                      </div>
                    </div>
                  </div>
                </td>
                <td>{emp.title}</td>
                <td>
                  <span
                    className={`badge ${
                      emp.employmentStatus === 'regular' ? 'badge-success' : 'badge-warning'
                    }`}
                  >
                    {emp.employmentStatus === 'regular' ? '正式' : '试用期'}
                  </span>
                </td>
                <td>{emp.attendanceToday}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => openOrFocusCard('payroll', true)}
        >
          查看团队季度 OKR
        </button>
      </div>
    </div>
  );
};
