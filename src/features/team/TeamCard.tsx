import React, { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { EmployeeSummary } from '../../core/types/domain';

export const TeamCard: React.FC = () => {
  const { repos, currentUser, dataVersion, openEmployeeProfile } = useApp();
  const [members, setMembers] = useState<EmployeeSummary[]>([]);

  useEffect(() => {
    if (!repos || !currentUser || currentUser.role !== 'manager') return;
    let active = true;
    void repos.employees
      .listEmployees(currentUser, { page: 1, pageSize: 50 })
      .then((res) => {
        if (active) setMembers(res.items);
      });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="banner badge-warning">
        数据权限范围：当前主管账号仅可查看「{currentUser.deptName}」直属团队成员，无法查看其他部门与全公司人事花名册。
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
    </div>
  );
};
