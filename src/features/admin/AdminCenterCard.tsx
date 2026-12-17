import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { PERMISSION_MATRIX_ROWS, ROLE_LABELS } from '../../core/permissions';
import {
  AuditLogItem,
  DatabaseStatus,
  EmployeeSummary,
  RoleType,
  UserAccountSummary
} from '../../core/types/domain';
import { DesignSystemCard } from '../design/DesignSystemCard';

type AdminTab = 'accounts' | 'backup' | 'design';

export const AdminCenterCard: React.FC = () => {
  const { repos, currentUser, dataVersion, notifyDataChanged, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>('accounts');

  const [accounts, setAccounts] = useState<UserAccountSummary[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [provisionEmpId, setProvisionEmpId] = useState('');
  const [provisionUsername, setProvisionUsername] = useState('');
  const [provisionRole, setProvisionRole] = useState<RoleType>('employee');
  const [provisioning, setProvisioning] = useState(false);

  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [busyStorage, setBusyStorage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    if (!repos || !currentUser || currentUser.role !== 'super_admin') return;
    try {
      const [accList, empPage, status, logs] = await Promise.all([
        repos.auth.listAccounts(currentUser),
        repos.employees.listEmployees(currentUser, { status: 'all', page: 1, pageSize: 200 }),
        repos.databaseAdmin.getStorageStatus(currentUser),
        repos.notifications.listAuditLogs(currentUser, 50)
      ]);
      setAccounts(accList);
      setEmployees(empPage.items);
      setDbStatus(status);
      setAuditLogs(logs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载系统管理数据失败', 'error');
    }
  }, [repos, currentUser, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData, dataVersion]);

  const unprovisionedEmployees = useMemo(() => {
    const existingEmpIds = new Set(accounts.map((acc) => acc.employeeId));
    return employees.filter(
      (emp) => emp.employmentStatus !== 'resigned' && !existingEmpIds.has(emp.id)
    );
  }, [accounts, employees]);

  useEffect(() => {
    if (unprovisionedEmployees.length === 0) {
      setProvisionEmpId('');
      return;
    }
    if (!unprovisionedEmployees.some((e) => e.id === provisionEmpId)) {
      const first = unprovisionedEmployees[0];
      setProvisionEmpId(first.id);
      setProvisionUsername(first.email.split('@')[0] || first.employeeNo.toLowerCase());
    }
  }, [unprovisionedEmployees, provisionEmpId]);

  const filteredLogs = useMemo(() => {
    const kw = auditSearch.trim().toLowerCase();
    if (!kw) return auditLogs;
    return auditLogs.filter(
      (log) =>
        log.actorName.toLowerCase().includes(kw) ||
        log.action.toLowerCase().includes(kw) ||
        log.target.toLowerCase().includes(kw) ||
        log.detail.toLowerCase().includes(kw)
    );
  }, [auditLogs, auditSearch]);

  if (!currentUser || currentUser.role !== 'super_admin') {
    return (
      <div className="banner">
        权限受限：仅「最高权限管理员」可访问账号管理、操作审计与本地数据维护中心。
      </div>
    );
  }

  const handleRoleChange = async (userId: string, role: RoleType) => {
    if (!repos) return;
    try {
      await repos.auth.updateUserRole(currentUser, userId, role);
      notifyDataChanged(`已调整账号角色为「${ROLE_LABELS[role]}」`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '修改角色失败', 'error');
    }
  };

  const handleToggleStatus = async (acc: UserAccountSummary) => {
    if (!repos) return;
    const nextStatus = acc.status === 'active' ? 'disabled' : 'active';
    try {
      await repos.auth.setUserStatus(currentUser, acc.id, nextStatus);
      notifyDataChanged(
        nextStatus === 'active' ? `已恢复账号「${acc.username}」` : `已停用账号「${acc.username}」`,
        nextStatus === 'active' ? 'success' : 'warning'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新账号状态失败', 'error');
    }
  };

  const handleProvisionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos || !provisionEmpId || !provisionUsername.trim()) {
      showToast('请选择在职员工并输入登录用户名', 'warning');
      return;
    }
    setProvisioning(true);
    try {
      await repos.auth.createAccountForEmployee(
        currentUser,
        provisionEmpId,
        provisionUsername.trim(),
        provisionRole
      );
      setProvisionUsername('');
      notifyDataChanged('已成功开通员工登录账号（初始密码：123456）', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '开通登录账号失败', 'error');
    } finally {
      setProvisioning(false);
    }
  };

  const handleExportSqlite = async () => {
    if (!repos) return;
    setBusyStorage(true);
    try {
      const bytes = await repos.databaseAdmin.exportSqliteFile(currentUser);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `SimOA-backup-${new Date().toISOString().slice(0, 10)}.sqlite`;
      link.click();
      URL.revokeObjectURL(url);
      showToast('已导出本地数据库备份文件 (.sqlite)', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出备份失败', 'error');
    } finally {
      setBusyStorage(false);
    }
  };

  const handleImportSqlite = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !repos) return;
    setBusyStorage(true);
    try {
      const buf = await file.arrayBuffer();
      await repos.databaseAdmin.importSqliteFile(currentUser, new Uint8Array(buf));
      notifyDataChanged(`已从「${file.name}」恢复数据`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入备份失败，请确认文件格式正确', 'error');
    } finally {
      setBusyStorage(false);
    }
  };

  const handleResetDemo = async () => {
    if (!repos) return;
    setBusyStorage(true);
    try {
      await repos.databaseAdmin.resetDemoData(currentUser);
      setResetConfirmOpen(false);
      notifyDataChanged('已恢复出厂演示数据，所有业务模块已刷新', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '重置失败', 'error');
    } finally {
      setBusyStorage(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Sub-Tabs */}
      <div className="segmented" role="tablist" aria-label="系统管理视图">
        <button
          type="button"
          className={`segmented-item ${activeTab === 'accounts' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('accounts')}
        >
          账号与权限
        </button>
        <button
          type="button"
          className={`segmented-item ${activeTab === 'backup' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('backup')}
        >
          数据备份与审计
        </button>
        <button
          type="button"
          className={`segmented-item ${activeTab === 'design' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('design')}
        >
          主题与设计规范
        </button>
      </div>

      {/* Tab 1: Accounts & RBAC */}
      {activeTab === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>系统账号权限表</div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>员工姓名</th>
                    <th>登录账号</th>
                    <th>所属部门</th>
                    <th>当前角色</th>
                    <th>账号状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => {
                    const isSelf = acc.id === currentUser.userId;
                    return (
                      <tr key={acc.id}>
                        <td style={{ fontWeight: 600 }}>
                          {acc.name}
                          {isSelf && (
                            <span className="badge badge-primary" style={{ marginLeft: 6 }}>
                              当前登录
                            </span>
                          )}
                        </td>
                        <td className="tabular-nums">{acc.username}</td>
                        <td>{acc.deptName}</td>
                        <td>
                          <select
                            className="field-input"
                            style={{ padding: '4px 8px', minWidth: 132 }}
                            value={acc.role}
                            disabled={isSelf}
                            aria-label={`${acc.name} 角色选择`}
                            onChange={(e) => void handleRoleChange(acc.id, e.target.value as RoleType)}
                          >
                            <option value="employee">普通员工</option>
                            <option value="manager">部门主管</option>
                            <option value="super_admin">最高权限管理员</option>
                          </select>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              acc.status === 'active' ? 'badge-success' : 'badge-error'
                            }`}
                          >
                            {acc.status === 'active' ? '正常启用' : '已停用'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn btn-xs ${
                              acc.status === 'active' ? 'btn-secondary' : 'btn-primary'
                            }`}
                            disabled={isSelf}
                            onClick={() => void handleToggleStatus(acc)}
                          >
                            {acc.status === 'active' ? '停用' : '恢复启用'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="subtle-box" style={{ padding: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              为未开通账号的在职员工开通登录权限
            </div>
            {unprovisionedEmployees.length === 0 ? (
              <div className="muted-text" style={{ fontSize: 12 }}>
                当前所有在职员工均已具备系统登录账号。
              </div>
            ) : (
              <form
                onSubmit={handleProvisionAccount}
                className="stat-grid-4"
                style={{ alignItems: 'end' }}
              >
                <div>
                  <label className="field-label">选择在职员工</label>
                  <select
                    className="field-input"
                    value={provisionEmpId}
                    onChange={(e) => {
                      const empId = e.target.value;
                      setProvisionEmpId(empId);
                      const target = unprovisionedEmployees.find((item) => item.id === empId);
                      if (target) {
                        setProvisionUsername(
                          target.email.split('@')[0] || target.employeeNo.toLowerCase()
                        );
                      }
                    }}
                  >
                    {unprovisionedEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}（{emp.departmentName} · {emp.employeeNo}）
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">登录用户名</label>
                  <input
                    type="text"
                    className="field-input"
                    value={provisionUsername}
                    onChange={(e) => setProvisionUsername(e.target.value)}
                    placeholder="英文/数字用户名"
                  />
                </div>
                <div>
                  <label className="field-label">分配角色</label>
                  <select
                    className="field-input"
                    value={provisionRole}
                    onChange={(e) => setProvisionRole(e.target.value as RoleType)}
                  >
                    <option value="employee">普通员工</option>
                    <option value="manager">部门主管</option>
                    <option value="super_admin">最高权限管理员</option>
                  </select>
                </div>
                <div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={provisioning}>
                    {provisioning ? '开通中...' : '开通登录（默认密码 123456）'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>三级角色权限边界对照表</div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>业务模块</th>
                    <th>普通员工</th>
                    <th>部门主管</th>
                    <th>最高权限管理员</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_MATRIX_ROWS.map((row) => (
                    <tr key={row.moduleName}>
                      <td style={{ fontWeight: 600 }}>{row.moduleName}</td>
                      <td>{row.employee}</td>
                      <td>{row.manager}</td>
                      <td>{row.superAdmin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Backup, Storage & Audit Logs */}
      {activeTab === 'backup' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {dbStatus && (
            <div className="stat-grid-4">
              <div className="stat-tile">
                <span className="stat-label">本地引擎</span>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6 }}>{dbStatus.engine}</div>
              </div>
              <div className="stat-tile">
                <span className="stat-label">持久化策略</span>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6 }}>{dbStatus.persistence}</div>
              </div>
              <div className="stat-tile">
                <span className="stat-label">库体积 / 表数量</span>
                <div className="stat-value tabular-nums" style={{ fontSize: 16 }}>
                  {(dbStatus.dbSizeBytes / 1024).toFixed(1)} KB · {dbStatus.totalTables} 表
                </div>
              </div>
              <div className="stat-tile">
                <span className="stat-label">核心记录规模</span>
                <div className="stat-value tabular-nums" style={{ fontSize: 16 }}>
                  员工 {dbStatus.employeeCount} · 审批 {dbStatus.approvalCount}
                </div>
              </div>
            </div>
          )}

          <div
            className="subtle-box"
            style={{
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div className="row-gap-sm" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyStorage}
                onClick={() => void handleExportSqlite()}
              >
                导出本地数据备份 (.sqlite)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busyStorage}
                onClick={() => fileInputRef.current?.click()}
              >
                导入备份文件恢复
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".sqlite,.db"
                style={{ display: 'none' }}
                onChange={(e) => void handleImportSqlite(e)}
              />
              {!resetConfirmOpen ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busyStorage}
                  onClick={() => setResetConfirmOpen(true)}
                >
                  重置初始化演示数据
                </button>
              ) : (
                <div className="row-gap-sm" style={{ alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--error)', fontWeight: 600 }}>
                    确认清空当前编辑并恢复出厂演示数据？
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger btn-xs"
                    disabled={busyStorage}
                    onClick={() => void handleResetDemo()}
                  >
                    确认重置
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    disabled={busyStorage}
                    onClick={() => setResetConfirmOpen(false)}
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
            <div className="muted-text" style={{ fontSize: 12 }}>
              所有修改均会自动写入浏览器本地持久化仓库，导出的 .sqlite 文件可直接作为标准离线备份归档或迁移至后端服务。
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 8
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 600 }}>关键业务操作审计日志</div>
              <input
                type="search"
                className="field-input"
                style={{ width: 230 }}
                placeholder="筛选操作人、动作或目标..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                aria-label="筛选操作审计日志"
              />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>操作时间</th>
                    <th>操作人</th>
                    <th>角色</th>
                    <th>业务动作</th>
                    <th>目标对象</th>
                    <th>变更详情</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 20 }}>
                        暂无匹配的审计日志记录
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                          {log.createdAt}
                        </td>
                        <td style={{ fontWeight: 600 }}>{log.actorName}</td>
                        <td>
                          <span className="badge badge-muted">
                            {ROLE_LABELS[log.actorRole] ?? log.actorRole}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-primary">{log.action}</span>
                        </td>
                        <td>{log.target}</td>
                        <td className="muted-text">{log.detail}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Design System Showcase */}
      {activeTab === 'design' && <DesignSystemCard />}
    </div>
  );
};
