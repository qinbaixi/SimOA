import React, { useEffect, useState } from 'react';
import { Download, FolderPlus, Plus, Search } from 'lucide-react';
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

  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<EmploymentStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [addingDept, setAddingDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');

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
      })
    ]).then(([tree, roster]) => {
      if (!active) return;
      setDepartments(tree);
      setEmployees(roster.items);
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
        parentId: null,
        headcountBudget: 12
      });
      setNewDeptName('');
      setAddingDept(false);
      setSelectedDept(created.id);
      notifyDataChanged(`已新增部门「${created.name}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建部门失败', 'error');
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
        <div style={{ position: 'relative', flex: '1 1 190px', minWidth: '180px' }}>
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
          style={{ padding: '10px 12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            className="field-input"
            style={{ flex: '1 1 180px' }}
            value={newDeptName}
            onChange={(e) => setNewDeptName(e.target.value)}
            placeholder="输入新部门名称，例如：解决方案部"
          />
          <button type="submit" className="btn btn-primary">
            确认创建
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setAddingDept(false)}>
            取消
          </button>
        </form>
      ) : null}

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
        点击任意员工行可滑出 360° 电子档案抽屉，办理转正、调岗、续签或离职。
      </div>
    </div>
  );
};
