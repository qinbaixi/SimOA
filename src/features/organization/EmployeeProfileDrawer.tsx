import React, { useEffect, useState } from 'react';
import { Edit3, X } from 'lucide-react';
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
  const [activeTab, setActiveTab] = useState<'basic' | 'timeline' | 'contract' | 'salary'>('basic');

  const [editMode, setEditMode] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editLocation, setEditLocation] = useState('');

  const [actionPanel, setActionPanel] = useState<'transfer' | 'resign' | 'contract' | 'salary' | null>(null);
  const [transferDeptId, setTransferDeptId] = useState('');
  const [transferTitle, setTransferTitle] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const [resignDate, setResignDate] = useState('2026-12-31');
  const [resignReason, setResignReason] = useState('');

  const [contractType, setContractType] = useState('固定期限劳动合同（3年）');
  const [contractStart, setContractStart] = useState('2026-12-16');
  const [contractEnd, setContractEnd] = useState('2029-12-15');

  const [newSalary, setNewSalary] = useState('');
  const [salaryDate, setSalaryDate] = useState('2026-12-16');
  const [salaryReason, setSalaryReason] = useState('');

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
        setEditTitle(p.title);
        setEditPhone(p.phone);
        setEditEmail(p.email);
        setEditLocation(p.location);
        setTransferDeptId(p.departmentId);
        setTransferTitle(p.title);
        setNewSalary(String(p.baseSalary));
        setEditMode(false);
        setActionPanel(null);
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
  const canEditBasic = canManage || currentUser.employeeId === profile.id;
  const canSeeSalary = canManage || currentUser.employeeId === profile.id;

  const handleSaveBasic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos) return;
    try {
      await repos.employees.updateEmployee(currentUser, profile.id, {
        title: canManage ? editTitle : undefined,
        phone: editPhone,
        email: editEmail,
        location: canManage ? editLocation : undefined
      });
      setEditMode(false);
      notifyDataChanged(`已保存 ${profile.name} 的个人资料`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败', 'error');
    }
  };

  const handleTransition = async (
    eventType: 'regularize' | 'transfer' | 'resign',
    extra?: { effectiveDate?: string; targetDepartmentId?: string; newTitle?: string; note?: string }
  ) => {
    if (!repos) return;
    try {
      await repos.employees.recordLifecycleTransition(currentUser, profile.id, {
        eventType,
        effectiveDate: extra?.effectiveDate ?? '2026-12-16',
        targetDepartmentId: extra?.targetDepartmentId,
        newTitle: extra?.newTitle,
        note: extra?.note
      });
      setActionPanel(null);
      const label =
        eventType === 'regularize'
          ? `${profile.name} 已办理转正`
          : eventType === 'transfer'
          ? `${profile.name} 已完成部门调岗`
          : `${profile.name} 已办理离职归档`;
      notifyDataChanged(label, eventType === 'resign' ? 'warning' : 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleSaveContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos) return;
    try {
      await repos.employees.upsertContract(currentUser, profile.id, {
        contractType,
        startDate: contractStart,
        endDate: contractEnd
      });
      setActionPanel(null);
      notifyDataChanged(`已为 ${profile.name} 更新劳动合同档案`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '合同保存失败', 'error');
    }
  };

  const handleAdjustSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos) return;
    try {
      await repos.employees.adjustSalary(currentUser, profile.id, {
        effectiveDate: salaryDate,
        newSalary: Number(newSalary),
        reason: salaryReason
      });
      setSalaryReason('');
      setActionPanel(null);
      notifyDataChanged(`已完成 ${profile.name} 的薪酬调整并记录台账`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '调薪失败', 'error');
    }
  };

  return (
    <div
      className="overlay-backdrop no-print"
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
                  onClick={() => setActionPanel((v) => (v === 'transfer' ? null : 'transfer'))}
                >
                  部门调岗
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                  onClick={() => setActionPanel((v) => (v === 'resign' ? null : 'resign'))}
                >
                  办理离职
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        {actionPanel === 'transfer' ? (
          <div
            className="subtle-box"
            style={{ margin: '12px 20px 0', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600 }}>部门调岗异动</div>
            <div className="stat-grid-2">
              <select
                className="field-input"
                value={transferDeptId}
                onChange={(e) => setTransferDeptId(e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                className="field-input"
                value={transferTitle}
                onChange={(e) => setTransferTitle(e.target.value)}
                placeholder="新职位名称"
              />
            </div>
            <input
              className="field-input"
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="调岗原因说明（选填）"
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setActionPanel(null)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  void handleTransition('transfer', {
                    targetDepartmentId: transferDeptId,
                    newTitle: transferTitle,
                    note: transferNote
                  })
                }
              >
                确认调岗
              </button>
            </div>
          </div>
        ) : null}

        {actionPanel === 'resign' ? (
          <div
            className="subtle-box"
            style={{ margin: '12px 20px 0', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--error)' }}>
              确认办理离职归档（将同时停用登录账号并终止合同）
            </div>
            <div className="stat-grid-2">
              <input
                type="date"
                className="field-input tabular-nums"
                value={resignDate}
                onChange={(e) => setResignDate(e.target.value)}
              />
              <input
                className="field-input"
                value={resignReason}
                onChange={(e) => setResignReason(e.target.value)}
                placeholder="离职原因（如：个人发展）"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setActionPanel(null)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  void handleTransition('resign', {
                    effectiveDate: resignDate,
                    note: resignReason || '已完成工作交接与资产归还'
                  })
                }
              >
                确认离职
              </button>
            </div>
          </div>
        ) : null}

        <div className="tab-bar">
          {(
            [
              { id: 'basic', label: '基本信息' },
              { id: 'timeline', label: '成长时间轴' },
              { id: 'contract', label: '合同档案' },
              ...(canSeeSalary ? [{ id: 'salary' as const, label: '薪酬与调薪' }] : [])
            ] as Array<{ id: 'basic' | 'timeline' | 'contract' | 'salary'; label: string }>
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
            editMode ? (
              <form onSubmit={(e) => void handleSaveBasic(e)} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {canManage ? (
                  <div className="stat-grid-2">
                    <div>
                      <label className="field-label" htmlFor="ed-title">职位名称</label>
                      <input
                        id="ed-title"
                        className="field-input"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="ed-loc">工作地点</label>
                      <input
                        id="ed-loc"
                        className="field-input"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                      />
                    </div>
                  </div>
                ) : null}
                <div className="stat-grid-2">
                  <div>
                    <label className="field-label" htmlFor="ed-phone">联系手机</label>
                    <input
                      id="ed-phone"
                      className="field-input tabular-nums"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ed-email">企业邮箱</label>
                    <input
                      id="ed-email"
                      className="field-input"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setEditMode(false)}>
                    取消
                  </button>
                  <button type="submit" className="btn btn-primary">
                    保存资料
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {canEditBasic ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '12px' }}
                      onClick={() => setEditMode(true)}
                    >
                      <Edit3 size={12} /> 编辑资料
                    </button>
                  </div>
                ) : null}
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
              </div>
            )
          ) : null}

          {activeTab === 'timeline' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {profile.events.map((ev) => (
                <div key={ev.id} className="timeline-item">
                  <span className="timeline-dot" style={{ background: 'var(--primary)' }} />
                  <div className="subtle-box" style={{ flex: 1, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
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
                    <span
                      className={`badge ${
                        c.status === 'expiring'
                          ? 'badge-error'
                          : c.status === 'terminated' || c.status === 'renewed'
                          ? 'badge-muted'
                          : 'badge-success'
                      }`}
                    >
                      {c.status === 'expiring'
                        ? '即将到期'
                        : c.status === 'terminated'
                        ? '已终止'
                        : c.status === 'renewed'
                        ? '已换签归档'
                        : '生效中'}
                    </span>
                  </div>
                  <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                    起止日期：{c.startDate} ~ {c.endDate}
                  </div>
                </div>
              ))}

              {profile.contractWarning ? (
                <div className="banner badge-warning">{profile.contractWarning}</div>
              ) : null}

              {canManage && profile.employmentStatus !== 'resigned' ? (
                actionPanel === 'contract' ? (
                  <form
                    onSubmit={(e) => void handleSaveContract(e)}
                    className="subtle-box"
                    style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>签署新劳动合同 / 续签</div>
                    <select
                      className="field-input"
                      value={contractType}
                      onChange={(e) => setContractType(e.target.value)}
                    >
                      <option value="固定期限劳动合同（3年）">固定期限劳动合同（3年）</option>
                      <option value="固定期限劳动合同（5年）">固定期限劳动合同（5年）</option>
                      <option value="无固定期限劳动合同">无固定期限劳动合同</option>
                    </select>
                    <div className="stat-grid-2">
                      <input
                        type="date"
                        className="field-input tabular-nums"
                        value={contractStart}
                        onChange={(e) => setContractStart(e.target.value)}
                      />
                      <input
                        type="text"
                        className="field-input tabular-nums"
                        value={contractEnd}
                        onChange={(e) => setContractEnd(e.target.value)}
                        placeholder="截止日期或长期有效"
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button type="button" className="btn btn-secondary" onClick={() => setActionPanel(null)}>
                        取消
                      </button>
                      <button type="submit" className="btn btn-primary">
                        保存合同
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setActionPanel('contract')}
                    >
                      签订新合同 / 续签
                    </button>
                  </div>
                )
              ) : null}
            </div>
          ) : null}

          {activeTab === 'salary' && canSeeSalary ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="subtle-box"
                style={{
                  padding: '14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px'
                }}
              >
                <div>
                  <div className="muted-text" style={{ fontSize: '12px' }}>当前月度基本薪资</div>
                  <div className="tabular-nums" style={{ fontSize: '20px', fontWeight: 600, marginTop: '2px' }}>
                    ¥ {profile.baseSalary.toLocaleString('zh-CN')}
                  </div>
                </div>
                {canManage && profile.employmentStatus !== 'resigned' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setActionPanel((v) => (v === 'salary' ? null : 'salary'))}
                  >
                    办理调薪
                  </button>
                ) : null}
              </div>

              {actionPanel === 'salary' && canManage ? (
                <form
                  onSubmit={(e) => void handleAdjustSalary(e)}
                  className="subtle-box"
                  style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>录入调薪方案</div>
                  <div className="stat-grid-2">
                    <div>
                      <label className="field-label" htmlFor="sa-new">调整后月薪（元）</label>
                      <input
                        id="sa-new"
                        type="number"
                        min="1"
                        className="field-input tabular-nums"
                        value={newSalary}
                        onChange={(e) => setNewSalary(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="sa-date">生效日期</label>
                      <input
                        id="sa-date"
                        type="date"
                        className="field-input tabular-nums"
                        value={salaryDate}
                        onChange={(e) => setSalaryDate(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="sa-reason">调薪原因</label>
                    <input
                      id="sa-reason"
                      className="field-input"
                      value={salaryReason}
                      onChange={(e) => setSalaryReason(e.target.value)}
                      placeholder="例如：年度绩效晋升调薪"
                      required
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setActionPanel(null)}>
                      取消
                    </button>
                    <button type="submit" className="btn btn-primary">
                      确认调薪
                    </button>
                  </div>
                </form>
              ) : null}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600 }}>历史调薪台账</div>
                {profile.salaryAdjustments.length === 0 ? (
                  <div className="muted-text" style={{ fontSize: '12px' }}>暂无调薪变更记录</div>
                ) : (
                  profile.salaryAdjustments.map((sa) => (
                    <div key={sa.id} className="subtle-box" style={{ padding: '10px 12px', fontSize: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="tabular-nums" style={{ fontWeight: 600 }}>
                          ¥ {sa.previousSalary.toLocaleString('zh-CN')} → ¥ {sa.newSalary.toLocaleString('zh-CN')}
                        </span>
                        <span className="muted-text tabular-nums">{sa.effectiveDate}</span>
                      </div>
                      <div className="muted-text" style={{ marginTop: '4px' }}>
                        {sa.reason} · 操作人：{sa.operatorName}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
