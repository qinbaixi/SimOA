import React, { useEffect, useRef, useState } from 'react';
import { Database, Download, RotateCcw, Upload } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { PERMISSION_MATRIX_ROWS } from '../../core/permissions';
import { DatabaseStatus, RoleType, UserAccountSummary } from '../../core/types/domain';

export const AdminCenterCard: React.FC = () => {
  const { repos, currentUser, dataVersion, notifyDataChanged, showToast } = useApp();
  const [accounts, setAccounts] = useState<UserAccountSummary[]>([]);
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!repos || !currentUser || currentUser.role !== 'super_admin') return;
    let active = true;
    void Promise.all([
      repos.auth.listAccounts(currentUser),
      repos.databaseAdmin.getStorageStatus(currentUser)
    ]).then(([accs, st]) => {
      if (!active) return;
      setAccounts(accs);
      setDbStatus(st);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser || currentUser.role !== 'super_admin') return null;

  const handleToggleRole = async (acc: UserAccountSummary) => {
    if (!repos || acc.role === 'super_admin') return;
    const nextRole: RoleType = acc.role === 'manager' ? 'employee' : 'manager';
    try {
      await repos.auth.updateUserRole(currentUser, acc.id, nextRole);
      notifyDataChanged(
        `已调整「${acc.name}」权限为「${nextRole === 'manager' ? '部门主管' : '普通员工'}」`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '调整权限失败', 'error');
    }
  };

  const handleExportSqlite = async () => {
    if (!repos) return;
    try {
      const bytes = await repos.databaseAdmin.exportSqliteFile(currentUser);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `simoa_backup_${new Date().toISOString().slice(0, 10)}.sqlite`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`已导出标准 SQLite 文件（${(bytes.byteLength / 1024).toFixed(1)} KB）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出失败', 'error');
    }
  };

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !repos) return;
    try {
      const buf = await file.arrayBuffer();
      await repos.databaseAdmin.importSqliteFile(currentUser, new Uint8Array(buf));
      notifyDataChanged(`已从 ${file.name} 恢复本地 SQLite 数据库`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入失败', 'error');
    }
  };

  const handleReset = async () => {
    if (!repos) return;
    try {
      await repos.databaseAdmin.resetDemoData(currentUser);
      notifyDataChanged('已重置本地 SQLite 为初始演示数据集', 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '重置失败', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="banner badge-primary">
        <strong>最高权限专属控制台：</strong>在此管理成员账号权限级别，并可导出、导入或重置本地内置 SQLite 数据库。
      </div>

      {dbStatus ? (
        <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
              <Database size={15} style={{ color: 'var(--success)' }} />
              {dbStatus.engine}
            </span>
            <span className="badge badge-success">{dbStatus.persistence}</span>
          </div>

          <div className="stat-grid-4">
            <div className="stat-tile" style={{ background: 'var(--surface)' }}>
              <div className="stat-label">库体积</div>
              <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '3px' }}>
                {(dbStatus.dbSizeBytes / 1024).toFixed(1)} KB
              </div>
            </div>
            <div className="stat-tile" style={{ background: 'var(--surface)' }}>
              <div className="stat-label">业务表</div>
              <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '3px' }}>
                {dbStatus.totalTables} 张
              </div>
            </div>
            <div className="stat-tile" style={{ background: 'var(--surface)' }}>
              <div className="stat-label">员工数</div>
              <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '3px' }}>
                {dbStatus.employeeCount} 条
              </div>
            </div>
            <div className="stat-tile" style={{ background: 'var(--surface)' }}>
              <div className="stat-label">审批单</div>
              <div className="tabular-nums" style={{ fontWeight: 600, marginTop: '3px' }}>
                {dbStatus.approvalCount} 条
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => void handleExportSqlite()}>
              <Download size={14} /> 导出 .sqlite 文件
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> 导入恢复数据
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".sqlite,.db"
              style={{ display: 'none' }}
              onChange={(e) => void handleImportChange(e)}
            />
            <button type="button" className="btn btn-danger" onClick={() => void handleReset()}>
              <RotateCcw size={14} /> 重置演示数据
            </button>
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ fontSize: '12px', fontWeight: 600 }}>账号与角色分配（写入 SQLite 持久化）</div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>成员（账号）</th>
                <th>所属部门</th>
                <th>权限级别</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => (
                <tr key={acc.id}>
                  <td style={{ fontWeight: 500 }}>
                    {acc.name} <span className="muted-text">({acc.username})</span>
                  </td>
                  <td className="muted-text">{acc.deptName}</td>
                  <td>
                    {acc.role === 'super_admin' ? (
                      <span className="badge badge-primary">最高权限（锁定）</span>
                    ) : (
                      <button
                        type="button"
                        className={`badge ${acc.role === 'manager' ? 'badge-warning' : 'badge-success'}`}
                        onClick={() => void handleToggleRole(acc)}
                      >
                        {acc.role === 'manager' ? '部门主管（点击切换）' : '普通员工（点击切换）'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ fontSize: '12px', fontWeight: 600 }}>三级权限隔离矩阵参考</div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>业务域</th>
                <th>普通员工</th>
                <th>部门主管</th>
                <th>最高权限管理员</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSION_MATRIX_ROWS.map((row) => (
                <tr key={row.moduleName}>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{row.moduleName}</td>
                  <td className="muted-text">{row.employee}</td>
                  <td className="muted-text">{row.manager}</td>
                  <td>{row.superAdmin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
