import React, { useEffect, useState } from 'react';
import { Download, Edit3, FolderPlus, GitFork, List, Plus, Search } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { DepartmentNode, EmployeeSummary, EmploymentStatus } from '../../core/types/domain';

export const OrganizationCard: React.FC = () => {
  const {
    repos,
    currentUser,
    dataVersion,
    openEmployeeProfile,
    setOnboardModalOpen,
    notifyDataChanged,
    showToast
  } = useApp();

  const [viewMode, setViewMode] = useState<'roster' | 'chart'>('roster');
  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [allEmployees, setAllEmployees] = useState<EmployeeSummary[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<EmploymentStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  const [addingDept, setAddingDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptParent, setNewDeptParent] = useState<string>('');
  const [newDeptBudget, setNewDeptBudget] = useState('12');

  const [editingDept, setEditingDept] = useState<DepartmentNode | null>(null);
  const [editDeptName, setEditDeptName] = useState('');
  const [editDeptBudget, setEditDeptBudget] = useState('');
  const [editDeptManager, setEditDeptManager] = useState('');

  useEffect(() => {
    if (!repos || !currentUser || currentUser.role !== 'super_admin') return;
    let active = true;
    void Promise.all([
      repos.organization.getDepartmentTree(currentUser),
      repos.employees.listEmployees(currentUser, {
        departmentId: selectedDept,
        status: statusFilter,
        search,
        page: 1,
        pageSize: 100
      }),
      repos.employees.listEmployees(currentUser, { page: 1, pageSize: 200 })
    ]).then(([tree, roster, full]) => {
      if (!active) return;
      setDepartments(tree);
      setEmployees(roster.items);
      setAllEmployees(full.items);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion, selectedDept, statusFilter, search]);

  const totalHeadcount = departments
    .filter((d) => d.parentId === null)
    .reduce((sum, d) => sum + d.activeCount, 0);

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos || !currentUser || !newDeptName.trim()) return;
    try {
      const created = await repos.organization.createDepartment(currentUser, {
        name: newDeptName.trim(),
        parentId: newDeptParent || null,
        headcountBudget: Number(newDeptBudget) || 10
      });
      setNewDeptName('');
      setNewDeptParent('');
      setNewDeptBudget('12');
      setAddingDept(false);
      setSelectedDept(created.id);
      notifyDataChanged(`已新增部门「${created.name}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建部门失败', 'error');
    }
  };

  const openEditDept = (dept: DepartmentNode) => {
    setEditingDept(dept);
    setEditDeptName(dept.name);
    setEditDeptBudget(String(dept.headcountBudget));
    setEditDeptManager(dept.managerId ?? '');
  };

  const handleSaveEditDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos || !currentUser || !editingDept) return;
    try {
      await repos.organization.updateDepartment(currentUser, editingDept.id, {
        name: editDeptName.trim(),
        headcountBudget: Number(editDeptBudget) || editingDept.headcountBudget,
        managerId: editDeptManager || null
      });
      setEditingDept(null);
      notifyDataChanged(`已更新「${editDeptName.trim()}」部门设置`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '编辑部门失败', 'error');
    }
  };

  const handleExportCsv = () => {
    const header = ['工号', '姓名', '部门', '职位', '用工状态', '入职日期', '合同截止', '工作地点'];
    const rows = employees.map((e) => [
      e.employeeNo,
      e.name,
      e.departmentName,
      e.title,
      e.employmentStatus === 'regular'
        ? '正式'
        : e.employmentStatus === 'probation'
        ? '试用期'
        : '已离职',
      e.hireDate,
      e.contractEndDate ?? '-',
      e.location
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'simoa_employees.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${employees.length} 条员工花名册 CSV`);
  };

  const topDepts = departments.filter((d) => !d.parentId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div className="segmented">
          <button
            type="button"
            className={`segmented-item ${viewMode === 'roster' ? 'is-active' : ''}`}
            onClick={() => setViewMode('roster')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <List size={13} /> 员工花名册
            </span>
          </button>
          <button
            type="button"
            className={`segmented-item ${viewMode === 'chart' ? 'is-active' : ''}`}
            onClick={() => setViewMode('chart')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <GitFork size={13} /> 组织架构图
            </span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
            <Download size={14} /> 导出 CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setAddingDept((v) => !v)}
          >
            <FolderPlus size={14} /> 新建部门
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setOnboardModalOpen(true)}
          >
            <Plus size={14} /> 新增入职
          </button>
        </div>
      </div>

      {addingDept ? (
        <form
          onSubmit={(e) => void handleAddDept(e)}
          className="subtle-box"
          style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600 }}>新建部门 / 子部门</div>
          <div className="stat-grid-3">
            <input
              type="text"
              className="field-input"
              value={newDeptName}
              onChange={(e) => setNewDeptName(e.target.value)}
              placeholder="部门名称，如：解决方案部"
              required
            />
            <select
              className="field-input"
              value={newDeptParent}
              onChange={(e) => setNewDeptParent(e.target.value)}
            >
              <option value="">作为一级部门</option>
              {topDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  上级：{d.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              className="field-input tabular-nums"
              value={newDeptBudget}
              onChange={(e) => setNewDeptBudget(e.target.value)}
              placeholder="编制人数"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setAddingDept(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              确认创建
            </button>
          </div>
        </form>
      ) : null}

      {editingDept ? (
        <form
          onSubmit={(e) => void handleSaveEditDept(e)}
          className="subtle-box"
          style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600 }}>
            编辑部门：{editingDept.name}
          </div>
          <div className="stat-grid-3">
            <input
              type="text"
              className="field-input"
              value={editDeptName}
              onChange={(e) => setEditDeptName(e.target.value)}
              required
            />
            <select
              className="field-input"
              value={editDeptManager}
              onChange={(e) => setEditDeptManager(e.target.value)}
            >
              <option value="">暂未指定负责人</option>
              {allEmployees
                .filter((e) => e.employmentStatus !== 'resigned')
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    负责人：{e.name}
                  </option>
                ))}
            </select>
            <input
              type="number"
              min="1"
              className="field-input tabular-nums"
              value={editDeptBudget}
              onChange={(e) => setEditDeptBudget(e.target.value)}
              placeholder="编制人数"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setEditingDept(null)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              保存部门设置
            </button>
          </div>
        </form>
      ) : null}

      {viewMode === 'chart' ? (
        <div className="org-tree-canvas">
          <div className="org-root-node">
            <strong>SimOA 组织总架构</strong>
            <span className="badge badge-primary tabular-nums">在职 {totalHeadcount} 人</span>
          </div>

          <div className="org-branches-grid">
            {topDepts.map((dept) => {
              const children = departments.filter((c) => c.parentId === dept.id);
              const pct =
                dept.headcountBudget > 0
                  ? Math.min(100, Math.round((dept.activeCount / dept.headcountBudget) * 100))
                  : 0;
              return (
                <div key={dept.id} className="org-branch-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{dept.name}</div>
                      <div className="muted-text" style={{ fontSize: '12px', marginTop: '2px' }}>
                        负责人：{dept.managerName ?? '待指定'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      title="编辑部门"
                      onClick={() => openEditDept(dept)}
                    >
                      <Edit3 size={13} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                      <span className="muted-text">在职 / 编制</span>
                      <span className="tabular-nums" style={{ fontWeight: 600 }}>
                        {dept.activeCount} / {dept.headcountBudget}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {children.length > 0 ? (
                    <div className="org-children-list">
                      {children.map((ch) => (
                        <div key={ch.id} className="org-child-node">
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: 600 }}>{ch.name}</div>
                            <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                              {ch.activeCount} / {ch.headcountBudget} 人 · {ch.managerName ?? '待指定'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              title="编辑子部门"
                              onClick={() => openEditDept(ch)}
                            >
                              <Edit3 size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '3px 8px', fontSize: '12px' }}
                              onClick={() => {
                                setSelectedDept(ch.id);
                                setViewMode('roster');
                              }}
                            >
                              看成员
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: '100%', padding: '5px 10px', fontSize: '12px' }}
                    onClick={() => {
                      setSelectedDept(dept.id);
                      setViewMode('roster');
                    }}
                  >
                    查看该部门花名册
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div style={{ position: 'relative' }}>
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
              placeholder="搜索姓名、工号或职位..."
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <button
              type="button"
              className={`segmented-item ${selectedDept === 'all' ? 'badge-primary' : 'subtle-box'}`}
              onClick={() => setSelectedDept('all')}
            >
              全部部门 <span className="tabular-nums">{totalHeadcount}</span>
            </button>
            {departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                className={`segmented-item ${selectedDept === dept.id ? 'badge-primary' : 'subtle-box'}`}
                onClick={() => setSelectedDept(dept.id)}
              >
                {dept.parentId ? `↳ ${dept.name}` : dept.name}{' '}
                <span className="tabular-nums">{dept.activeCount}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(
              [
                { key: 'all', label: '全部状态' },
                { key: 'regular', label: '正式' },
                { key: 'probation', label: '试用期' },
                { key: 'resigned', label: '已离职' }
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                className={`segmented-item ${statusFilter === item.key ? 'badge-primary' : ''}`}
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>员工</th>
                  <th>部门与职位</th>
                  <th>用工状态</th>
                  <th>合同期限</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="muted-text" style={{ textAlign: 'center', padding: '24px' }}>
                      没有符合条件的员工记录
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr
                      key={emp.id}
                      className="is-clickable"
                      data-employee-row={emp.id}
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
                      <td>
                        <div style={{ fontWeight: 500 }}>{emp.title}</div>
                        <div className="muted-text" style={{ fontSize: '12px' }}>
                          {emp.departmentName}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            emp.employmentStatus === 'regular'
                              ? 'badge-success'
                              : emp.employmentStatus === 'probation'
                              ? 'badge-warning'
                              : 'badge-muted'
                          }`}
                        >
                          {emp.employmentStatus === 'regular'
                            ? '正式'
                            : emp.employmentStatus === 'probation'
                            ? '试用期'
                            : '已离职'}
                        </span>
                      </td>
                      <td>
                        {emp.contractWarning ? (
                          <span className="badge badge-error">需关注</span>
                        ) : (
                          <span className="muted-text tabular-nums">{emp.contractEndDate ?? '-'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="muted-text" style={{ fontSize: '12px' }}>
            点击任意员工行可滑出 360° 电子档案抽屉，支持编辑资料、调薪、转正、调岗、续签与离职办理。
          </div>
        </>
      )}
    </div>
  );
};
