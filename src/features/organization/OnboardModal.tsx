import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { DepartmentNode, EmploymentStatus } from '../../core/types/domain';

export const OnboardModal: React.FC = () => {
  const {
    repos,
    currentUser,
    onboardModalOpen,
    setOnboardModalOpen,
    openEmployeeProfile,
    notifyDataChanged,
    showToast
  } = useApp();

  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('design');
  const [title, setTitle] = useState('');
  const [hireDate, setHireDate] = useState('2026-12-16');
  const [baseSalary, setBaseSalary] = useState('18000');
  const [location, setLocation] = useState('上海 · 静安职场');
  const [phone, setPhone] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>('probation');
  const [createLoginAccount, setCreateLoginAccount] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!repos || !currentUser || !onboardModalOpen || currentUser.role !== 'super_admin') return;
    let active = true;
    void repos.organization.getDepartmentTree(currentUser).then((tree) => {
      if (!active) return;
      setDepartments(tree);
      if (tree.length > 0 && !tree.some((d) => d.id === departmentId)) {
        setDepartmentId(tree[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, onboardModalOpen, departmentId]);

  if (!onboardModalOpen || !currentUser || currentUser.role !== 'super_admin') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos) return;
    setSubmitting(true);
    try {
      const profile = await repos.employees.onboardEmployee(currentUser, {
        name,
        departmentId,
        title,
        hireDate,
        location,
        phone,
        employmentStatus,
        baseSalary: Number(baseSalary) || 18000,
        createLoginAccount
      });
      setName('');
      setTitle('');
      setPhone('');
      setOnboardModalOpen(false);
      openEmployeeProfile(profile.id);
      notifyDataChanged(
        `${profile.name} 已入职建档${createLoginAccount ? '并开通登录账号（默认密码 123456）' : ''}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '入职建档失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="新员工入职建档"
      onClick={() => setOnboardModalOpen(false)}
    >
      <div className="modal-panel" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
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
            <h2 style={{ fontSize: '15px', fontWeight: 600 }}>新员工入职建档向导</h2>
            <p className="muted-text" style={{ fontSize: '12px', marginTop: '2px' }}>
              建档后自动生成初始劳动合同、假期余额与成长时间轴
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭弹窗"
            onClick={() => setOnboardModalOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="stat-grid-2">
              <div>
                <label className="field-label" htmlFor="ob-name">员工姓名</label>
                <input
                  id="ob-name"
                  className="field-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="请输入员工姓名"
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="ob-dept">所属部门</label>
                <select
                  id="ob-dept"
                  className="field-input"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="stat-grid-2">
              <div>
                <label className="field-label" htmlFor="ob-title">职位名称</label>
                <input
                  id="ob-title"
                  className="field-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：产品运营专员"
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="ob-status">初始用工状态</label>
                <select
                  id="ob-status"
                  className="field-input"
                  value={employmentStatus}
                  onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}
                >
                  <option value="probation">试用期（3 个月）</option>
                  <option value="regular">正式员工</option>
                </select>
              </div>
            </div>

            <div className="stat-grid-3">
              <div>
                <label className="field-label" htmlFor="ob-date">入职日期</label>
                <input
                  id="ob-date"
                  type="date"
                  className="field-input tabular-nums"
                  value={hireDate}
                  onChange={(e) => setHireDate(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="ob-salary">月度基本薪资（元）</label>
                <input
                  id="ob-salary"
                  type="number"
                  className="field-input tabular-nums"
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="ob-loc">办公职场</label>
                <input
                  id="ob-loc"
                  className="field-input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="ob-phone">联系电话（选填）</label>
              <input
                id="ob-phone"
                className="field-input tabular-nums"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="138-0000-0000"
              />
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={createLoginAccount}
                onChange={(e) => setCreateLoginAccount(e.target.checked)}
              />
              <span>同步开通 SimOA 员工自助登录账号（以工号小写为账号，默认密码 123456）</span>
            </label>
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
              onClick={() => setOnboardModalOpen(false)}
            >
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? '正在保存...' : '完成入职建档'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
