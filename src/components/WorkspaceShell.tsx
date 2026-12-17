import React from 'react';
import { LogOut, Plus, Search, X } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { getAllowedPages, PAGE_DEFINITIONS } from '../core/permissions';
import { LayoutMode, PageId } from '../core/types/domain';
import { AdminCenterCard } from '../features/admin/AdminCenterCard';
import { ApprovalsCard } from '../features/approvals/ApprovalsCard';
import { CertificatePreviewModal } from '../features/approvals/CertificatePreviewModal';
import { UnifiedRequestModal } from '../features/approvals/UnifiedRequestModal';
import { AttendanceCard } from '../features/attendance/AttendanceCard';
import { DirectoryCard } from '../features/directory/DirectoryCard';
import { InsightsCard } from '../features/insights/InsightsCard';
import { EmployeeProfileDrawer } from '../features/organization/EmployeeProfileDrawer';
import { OnboardModal } from '../features/organization/OnboardModal';
import { OrganizationCard } from '../features/organization/OrganizationCard';
import { PayrollCard } from '../features/payroll/PayrollCard';
import { RecruitmentCard } from '../features/recruitment/RecruitmentCard';
import { TeamCard } from '../features/team/TeamCard';
import { WorkbenchCard } from '../features/workbench/WorkbenchCard';
import { CommandPalette } from './CommandPalette';
import { NotificationPopover } from './NotificationPopover';
import { PageCard } from './PageCard';
import { PageIcon } from './PageIcon';
import { ThemeControls } from './ThemeControls';

function renderCardContent(pageId: PageId): React.ReactNode {
  switch (pageId) {
    case 'workbench':
      return <WorkbenchCard />;
    case 'directory':
      return <DirectoryCard />;
    case 'team':
      return <TeamCard />;
    case 'organization':
      return <OrganizationCard />;
    case 'recruitment':
      return <RecruitmentCard />;
    case 'attendance':
      return <AttendanceCard />;
    case 'approvals':
      return <ApprovalsCard />;
    case 'payroll':
      return <PayrollCard />;
    case 'insights':
      return <InsightsCard />;
    case 'admin':
      return <AdminCenterCard />;
    default:
      return null;
  }
}

export const WorkspaceShell: React.FC = () => {
  const {
    currentUser,
    layoutMode,
    openCards,
    focusedCardId,
    highlightCardId,
    pendingBadgeCount,
    logout,
    setLayoutMode,
    openOrFocusCard,
    closeCard,
    moveCard,
    toggleFocusCard,
    applyPreset,
    openEmployeeProfile,
    openRequestModal,
    setCommandPaletteOpen
  } = useApp();

  if (!currentUser) return null;

  const allowedPages = getAllowedPages(currentUser.role);
  const cardsToRender = focusedCardId ? [focusedCardId] : openCards;
  const isMultiMode =
    (layoutMode === 'split' || layoutMode === 'grid') &&
    !focusedCardId &&
    openCards.length > 1;

  const roleBadgeCls =
    currentUser.role === 'super_admin'
      ? 'badge-primary'
      : currentUser.role === 'manager'
      ? 'badge-warning'
      : 'badge-success';

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar no-print">
        <div className="sidebar-brand">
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
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '15px', lineHeight: 1.2 }}>SimOA</div>
            <div className="muted-text" style={{ fontSize: '12px' }}>
              组织与协同办公平台
            </div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="权限受控主导航">
          {allowedPages.map((page) => {
            const isOpen = openCards.includes(page.id);
            const showBadge = page.id === 'approvals' && pendingBadgeCount > 0;
            return (
              <div key={page.id} className="nav-row">
                <button
                  type="button"
                  data-nav-id={page.id}
                  className={`nav-item ${isOpen ? 'is-open' : ''}`}
                  onClick={() => openOrFocusCard(page.id)}
                >
                  <PageIcon name={page.icon} size={16} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {page.label}
                  </span>
                  {showBadge ? (
                    <span className="badge badge-warning tabular-nums">{pendingBadgeCount}</span>
                  ) : null}
                  {isOpen ? <span className="nav-open-dot" /> : null}
                </button>

                {!isOpen && currentUser.role !== 'employee' ? (
                  <button
                    type="button"
                    className="icon-btn"
                    title={`并排打开 ${page.label}`}
                    aria-label={`并排打开 ${page.label}`}
                    onClick={() => openOrFocusCard(page.id, true)}
                  >
                    <Plus size={14} />
                  </button>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="subtle-box" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>{currentUser.roleLabel}</span>
              <span className="badge badge-primary tabular-nums">{allowedPages.length} 页可用</span>
            </div>
            <p className="muted-text" style={{ fontSize: '12px', lineHeight: 1.5 }}>
              {currentUser.role === 'super_admin'
                ? '全局权限：可访问全部管理页面，并支持多卡片并排对照办公。'
                : currentUser.role === 'manager'
                ? '部门权限：可查看本部门团队、审批与考勤数据。'
                : '个人自助：已自动精简为常用个人服务与通讯录。'}
            </p>
          </div>
        </div>
      </aside>

      <div className="workspace-main-col">
        <header className="topbar no-print">
          <div className="topbar-inner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="user-profile-trigger"
                title="点击查看个人档案"
                onClick={() => openEmployeeProfile(currentUser.employeeId)}
              >
                <span className={`avatar-circle ${roleBadgeCls}`} style={{ width: '28px', height: '28px' }}>
                  {currentUser.avatar}
                </span>
                <span style={{ fontWeight: 600, fontSize: '13px' }}>{currentUser.displayName}</span>
                <span className={`badge ${roleBadgeCls}`}>{currentUser.roleLabel}</span>
              </button>

              <button
                type="button"
                className="search-pill-trigger"
                onClick={() => setCommandPaletteOpen(true)}
              >
                <Search size={13} />
                <span>搜索功能、同事或快捷办事...</span>
                <kbd className="kbd-hint">⌘K</kbd>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openRequestModal('请假申请')}
              >
                <Plus size={14} /> 发起申请
              </button>
              <NotificationPopover />
              <ThemeControls compact />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void logout()}
              >
                <LogOut size={14} /> <span className="hide-sm">切换账号</span>
              </button>
            </div>
          </div>

          <nav className="mobile-nav-strip" aria-label="移动端导航">
            {allowedPages.map((page) => {
              const isOpen = openCards.includes(page.id);
              return (
                <button
                  key={page.id}
                  type="button"
                  className={`segmented-item ${isOpen ? 'badge-primary' : ''}`}
                  onClick={() => openOrFocusCard(page.id)}
                >
                  {page.label}
                </button>
              );
            })}
          </nav>
        </header>

        <div className="workspace-toolbar no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="muted-text" style={{ fontSize: '12px' }}>
              已打开卡片：
            </span>
            {openCards.map((id) => {
              const def = PAGE_DEFINITIONS.find((p) => p.id === id);
              if (!def) return null;
              const isFocused = focusedCardId === id || highlightCardId === id;
              return (
                <div key={id} className={`card-pill ${isFocused ? 'is-focused' : ''}`}>
                  <button
                    type="button"
                    className="card-pill-btn"
                    onClick={() => openOrFocusCard(id)}
                  >
                    <PageIcon name={def.icon} size={13} />
                    <span>{def.label}</span>
                  </button>
                  <button
                    type="button"
                    className="card-pill-close"
                    aria-label={`关闭 ${def.label}`}
                    onClick={() => closeCard(id)}
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            })}

            {currentUser.role === 'super_admin' ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                  onClick={() => applyPreset('split-core')}
                >
                  预设：审批+花名册
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                  onClick={() => applyPreset('quad')}
                >
                  预设：四卡工作区
                </button>
              </>
            ) : currentUser.role === 'manager' ? (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '5px 10px', fontSize: '12px' }}
                onClick={() => applyPreset('manager-core')}
              >
                预设：团队+审批
              </button>
            ) : null}
          </div>

          <div className="segmented" role="group" aria-label="多卡片布局模式">
            {(
              [
                { id: 'single', label: '单卡专注' },
                { id: 'split', label: '双卡并排' },
                { id: 'grid', label: '多卡平铺 2×2' }
              ] as Array<{ id: LayoutMode; label: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`segmented-item ${
                  layoutMode === mode.id && !focusedCardId ? 'is-active' : ''
                }`}
                onClick={() => setLayoutMode(mode.id)}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        <main className="workspace-deck no-print">
          {cardsToRender.length === 0 ? (
            <div
              className="panel"
              style={{
                maxWidth: '480px',
                margin: '32px auto',
                padding: '32px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}
            >
              <h2 style={{ fontSize: '16px', fontWeight: 600 }}>当前工作区暂无打开的页面卡片</h2>
              <p className="muted-text" style={{ fontSize: '12px' }}>
                点击左侧导航栏或下方快捷按钮，即可打开一张或多张业务卡片开始办公。
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {allowedPages.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => openOrFocusCard(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className={`card-deck-grid ${isMultiMode ? `mode-${layoutMode}` : ''}`}>
              {cardsToRender.map((pageId, index) => {
                const def = PAGE_DEFINITIONS.find((p) => p.id === pageId);
                if (!def) return null;
                return (
                  <PageCard
                    key={pageId}
                    definition={def}
                    role={currentUser.role}
                    index={index}
                    totalOpen={openCards.length}
                    isFocused={focusedCardId === pageId}
                    isHighlighted={highlightCardId === pageId}
                    isMultiScroll={isMultiMode}
                    onMoveLeft={() => moveCard(pageId, -1)}
                    onMoveRight={() => moveCard(pageId, 1)}
                    onToggleFocus={() => toggleFocusCard(pageId)}
                    onClose={() => closeCard(pageId)}
                  >
                    {renderCardContent(pageId)}
                  </PageCard>
                );
              })}
            </div>
          )}
        </main>
      </div>

      <EmployeeProfileDrawer />
      <UnifiedRequestModal />
      <OnboardModal />
      <CommandPalette />
      <CertificatePreviewModal />
    </div>
  );
};
