import React, { useEffect, useState } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { ThemeControls } from '../../components/ThemeControls';
import { DemoAccountCard } from '../../core/types/domain';

export const LoginView: React.FC = () => {
  const { repos, login } = useApp();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('123456');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountCard[]>([]);

  useEffect(() => {
    if (!repos) return;
    let active = true;
    void repos.auth.listDemoAccounts().then((list) => {
      if (active) setDemoAccounts(list);
    });
    return () => {
      active = false;
    };
  }, [repos]);

  const handleLogin = async (u: string, p: string) => {
    setError('');
    setSubmitting(true);
    try {
      await login(u, p);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查账号和密码');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleLogin(username, password);
  };

  return (
    <div className="login-shell">
      <header className="login-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div className="brand-mark">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="8" height="8" rx="2" />
              <rect x="13" y="3" width="8" height="8" rx="2" />
              <rect x="3" y="13" width="8" height="8" rx="2" />
              <circle cx="17" cy="17" r="4" />
            </svg>
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>SimOA</div>
            <div className="muted-text" style={{ fontSize: '12px' }}>
              轻量级组织人事与多卡片协同办公平台
            </div>
          </div>
        </div>
        <ThemeControls />
      </header>

      <main className="login-main">
        <div className="login-grid">
          <section
            className="panel"
            style={{
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '24px'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <span className="badge badge-primary">
                  <Lock size={12} /> 分级权限登录
                </span>
                <h1 style={{ fontSize: '20px', fontWeight: 600, marginTop: '12px' }}>
                  登录 SimOA 工作区
                </h1>
                <p
                  className="muted-text"
                  style={{ fontSize: '12px', marginTop: '6px', lineHeight: 1.6 }}
                >
                  系统将依据登录账号权限动态加载菜单与卡片，仅最高权限管理员可访问全部组织、薪酬与系统管理页面。
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
              >
                <div>
                  <label className="field-label" htmlFor="simoa-login-username">
                    登录账号
                  </label>
                  <input
                    id="simoa-login-username"
                    className="field-input"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin / manager / employee"
                    autoComplete="username"
                  />
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px'
                    }}
                  >
                    <label
                      className="field-label"
                      htmlFor="simoa-login-password"
                      style={{ marginBottom: 0 }}
                    >
                      密码
                    </label>
                    <span className="muted-text" style={{ fontSize: '12px' }}>
                      演示密码：123456
                    </span>
                  </div>
                  <input
                    id="simoa-login-password"
                    className="field-input"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="输入密码（默认 123456）"
                    autoComplete="current-password"
                  />
                </div>

                {error ? <div className="banner badge-error">{error}</div> : null}

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                  style={{ width: '100%', padding: '10px 14px' }}
                >
                  {submitting ? '正在校验权限...' : '登录进入工作区'}
                </button>
              </form>
            </div>

            <div
              className="muted-text"
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: '14px',
                fontSize: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap'
              }}
            >
              <span>内置本地 SQLite WASM 引擎</span>
              <span>已就绪 · 自动保存</span>
            </div>
          </section>

          <section
            className="panel"
            style={{
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 600 }}>
                体验不同权限账号（点击一键进入）
              </h2>
              <p className="muted-text" style={{ fontSize: '12px', marginTop: '4px' }}>
                对比普通员工、部门主管与最高权限管理员的菜单隔离与卡片布局差异
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {demoAccounts.map((acc) => {
                const badgeCls =
                  acc.role === 'super_admin'
                    ? 'badge-primary'
                    : acc.role === 'manager'
                    ? 'badge-warning'
                    : 'badge-success';

                return (
                  <button
                    key={acc.username}
                    type="button"
                    className="demo-account-card"
                    disabled={submitting}
                    onClick={() => void handleLogin(acc.username, acc.passwordHint)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px',
                        flex: '1 1 260px',
                        minWidth: 0
                      }}
                    >
                      <div
                        className={`avatar-circle ${badgeCls}`}
                        style={{ width: '40px', height: '40px', fontSize: '14px' }}
                      >
                        {acc.avatar}
                      </div>
                      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap'
                          }}
                        >
                          <span style={{ fontWeight: 600, fontSize: '14px' }}>{acc.name}</span>
                          <span className={`badge ${badgeCls}`}>{acc.roleLabel}</span>
                          <span className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                            账号：{acc.username}
                          </span>
                        </div>
                        <p className="muted-text" style={{ fontSize: '12px', lineHeight: 1.55 }}>
                          {acc.summary}
                        </p>
                      </div>
                    </div>

                    <div
                      className="primary-text"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '12px',
                        fontWeight: 600
                      }}
                    >
                      <span className="tabular-nums">{acc.pageCount} 个页面</span>
                      <ChevronRight size={15} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
