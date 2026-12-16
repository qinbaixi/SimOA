import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { DepartmentNode, EmployeeProfile360 } from '../../core/types/domain';

export const EmployeeProfileDrawer: React.FC = () => {
  const {
    repos,
    currentUser,
    selectedProfileEmpId,
    dataVersion,
    openEmployeeProfile,
    notifyDataChanged,
    showToast
  } = useApp();

  const [profile, setProfile] = useState<EmployeeProfile360 | null>(null);
  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [activeTab, setActiveTab] = useState<'basic' | 'timeline' | 'contract'>('basic');
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferDeptId, setTransferDeptId] = useState('');

  useEffect(() => {
    if (!repos || !currentUser || !selectedProfileEmpId) {
      setProfile(null);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const p = await repos.employees.getEmployeeProfile(currentUser, selectedProfileEmpId);
        if (!active) return;
        setProfile(p);
        setTransferDeptId(p.departmentId);
        if (currentUser.role === 'super_admin') {
          const tree = await repos.organization.getDepartmentTree(currentUser);
          if (active) setDepartments(tree);
        }
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : '加载档案失败', 'error');
          openEmployeeProfile(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, selectedProfileEmpId, dataVersion, openEmployeeProfile, showToast]);

  if (!selectedProfileEmpId || !profile || !currentUser) return null;

  const canManage = currentUser.role === 'super_admin';

  const handleTransition = async (
    eventType: 'regularize' | 'transfer' | 'resign' | 'renew_contract',
    extra?: { targetDepartmentId?: string; note?: string }
  ) => {
    if (!repos) return;
    try {
      await repos.employees.recordLifecycleTransition(currentUser, profile.id, {
        eventType,
        effectiveDate: '2026-12-16',
        targetDepartmentId: extra?.targetDepartmentId,
        note: extra?.note
      });
      setTransferOpen(false);
      const label =
        eventType === 'regularize'
          ? `${profile.name} 已办理转正`
          : eventType === 'transfer'
          ? `${profile.name} 已完成部门调岗`
          : eventType === 'renew_contract'
          ? `${profile.name} 已完成合同续签确认`
          : `${profile.name} 已办理离职归档`;
      notifyDataChanged(label, eventType === 'resign' ? 'warning' : 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="360度员工档案"
      onClick={() => openEmployeeProfile(null)}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '18px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div className="avatar-circle avatar-lg badge-primary">{profile.avatar}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '16px', fontWeight: 600 }}>{profile.name}</h2>
                <span
                  className={`badge ${
                    profile.employmentStatus === 'regular'
                      ? 'badge-success'
                      : profile.employmentStatus === 'probation'
                      ? 'badge-warning'
                      : 'badge-muted'
                  }`}
                >
                  {profile.employmentStatus === 'regular'
                    ? '正式员工'
                    : profile.employmentStatus === 'probation'
                    ? '试用期'
                    : '已离职'}
                </span>
              </div>
              <div className="muted-text" style={{ fontSize: '12px', marginTop: '3px' }}>
                {profile.title} · {profile.departmentName}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            aria-label="关闭抽屉"
            onClick={() => openEmployeeProfile(null)}
          >
            <X size={16} />
          </button>
        </div>

        {canManage ? (
          <div
            style={{
              padding: '10px 20px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap'
            }}
          >
            {profile.employmentStatus === 'probation' ? (
              <button
                type="button"
                className="badge badge-success"
                style={{ padding: '6px 12px' }}
                onClick={() => void handleTransition('regularize')}
              >
                办理转正
              </button>
            ) : null}

            {profile.employmentStatus !== 'resigned' ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                  onClick={() => setTransferOpen((v) => !v)}
                >
                  部门调岗
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                  onClick={() => void handleTransition('resign')}
                >
                  办理离职
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        {transferOpen ? (
          <div
            className="subtle-box"
            style={{
              margin: '12px 20px 0',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600 }}>选择调岗目标部门</div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                className="field-input"
                style={{ flex: '1 1 160px' }}
                value={transferDeptId}
                onChange={(e) => setTransferDeptId(e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  void handleTransition('transfer', { targetDepartmentId: transferDeptId })
                }
              >
                确认调岗
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setTransferOpen(false)}
              >
                取消
              </button>
            </div>
          </div>
        ) : null}

        <div className="tab-bar">
          {(
            [
              { id: 'basic', label: '基本信息' },
              { id: 'timeline', label: '成长时间轴' },
              { id: 'contract', label: '合同档案' }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tab-btn ${activeTab === t.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px' }}>
          {activeTab === 'basic' ? (
            <div className="stat-grid-2">
              <div className="stat-tile">
                <div className="stat-label">工号</div>
                <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '4px' }}>
                  {profile.employeeNo}
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">直属主管</div>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{profile.managerName}</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">入职日期与司龄</div>
                <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '4px' }}>
                  {profile.hireDate}（{profile.tenureText}）
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">剩余年假</div>
                <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '4px' }}>
                  {profile.annualRemaining.toFixed(1)} 天
                </div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">工作地点</div>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{profile.location}</div>
              </div>
              <div className="stat-tile">
                <div className="stat-label">今日考勤</div>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{profile.attendanceToday}</div>
              </div>
              <div className="stat-tile" style={{ gridColumn: '1 / -1' }}>
                <div className="stat-label">联系手机与企业邮箱</div>
                <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '4px' }}>
                  {profile.phone} · {profile.email}
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 'timeline' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {profile.events.map((ev) => (
                <div key={ev.id} className="timeline-item">
                  <span className="timeline-dot" style={{ background: 'var(--primary)' }} />
                  <div className="subtle-box" style={{ flex: 1, padding: '10px 12px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: '12px' }}>{ev.title}</span>
                      <span className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                        {ev.effectiveDate}
                      </span>
                    </div>
                    <p className="muted-text" style={{ fontSize: '12px', marginTop: '4px' }}>
                      {ev.summary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === 'contract' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {profile.contracts.map((c) => (
                <div
                  key={c.id}
                  className="subtle-box"
                  style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>{c.contractType}</span>
                    <span className={`badge ${c.status === 'expiring' ? 'badge-error' : 'badge-success'}`}>
                      {c.status === 'expiring' ? '即将到期' : c.status === 'terminated' ? '已终止' : '生效中'}
                    </span>
                  </div>
                  <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                    起止日期：{c.startDate} ~ {c.endDate}
                  </div>
                  {profile.contractWarning ? (
                    <div className="banner badge-warning">{profile.contractWarning}</div>
                  ) : null}
                </div>
              ))}

              {canManage && profile.employmentStatus !== 'resigned' ? (
                <div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void handleTransition('renew_contract')}
                  >
                    确认续签劳动合同
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
