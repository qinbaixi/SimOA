import React from 'react';
import { AppProvider, useApp } from './app/AppContext';
import { ToastContainer } from './components/ToastContainer';
import { WorkspaceShell } from './components/WorkspaceShell';
import { LoginView } from './features/auth/LoginView';

const SimOARoot: React.FC = () => {
  const { bootLoading, bootError, currentUser } = useApp();

  if (bootLoading) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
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
          <h1 style={{ fontSize: '16px', fontWeight: 600 }}>正在启动 SimOA 本地 SQLite 引擎</h1>
          <p className="muted-text" style={{ fontSize: '12px' }}>
            首次启动将自动建表并载入演示组织数据，请稍候...
          </p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <h1 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--error)' }}>初始化失败</h1>
          <p className="muted-text" style={{ fontSize: '12px' }}>{bootError}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {currentUser ? <WorkspaceShell /> : <LoginView />}
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <SimOARoot />
    </AppProvider>
  );
};

export default App;
