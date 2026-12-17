import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { canAccessPage } from '../core/permissions';
import { NotificationItem } from '../core/types/domain';

export const NotificationPopover: React.FC = () => {
  const {
    repos,
    currentUser,
    dataVersion,
    unreadNotificationCount,
    openOrFocusCard,
    notifyDataChanged
  } = useApp();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!repos || !currentUser || !open) return;
    let active = true;
    void repos.notifications.listNotifications(currentUser).then((list) => {
      if (active) setItems(list);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, open, dataVersion]);

  useEffect(() => {
    if (!open) return;
    const handleOut = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOut);
    return () => document.removeEventListener('mousedown', handleOut);
  }, [open]);

  if (!currentUser) return null;

  const handleClickItem = async (item: NotificationItem) => {
    if (!repos) return;
    if (!item.isRead) {
      await repos.notifications.markRead(currentUser, item.id);
      notifyDataChanged();
    }
    setOpen(false);
    if (canAccessPage(currentUser.role, item.targetPage)) {
      openOrFocusCard(item.targetPage, currentUser.role !== 'employee');
    }
  };

  const handleMarkAll = async () => {
    if (!repos) return;
    await repos.notifications.markAllRead(currentUser);
    notifyDataChanged('消息通知已全部标为已读');
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn btn-secondary"
        aria-label="消息通知中心"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{ position: 'relative', padding: '7px 10px' }}
      >
        <Bell size={15} />
        {unreadNotificationCount > 0 ? (
          <span
            className="badge badge-error tabular-nums"
            style={{ padding: '1px 6px', fontSize: '11px' }}
          >
            {unreadNotificationCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="popover-panel"
          style={{ width: '330px', maxWidth: 'calc(100vw - 24px)', padding: 0 }}
          role="dialog"
          aria-label="站内消息通知"
        >
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 600 }}>消息中心</span>
            {unreadNotificationCount > 0 ? (
              <button
                type="button"
                className="primary-text"
                style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                onClick={() => void handleMarkAll()}
              >
                <CheckCheck size={13} /> 全部已读
              </button>
            ) : (
              <span className="muted-text" style={{ fontSize: '12px' }}>已全部处理</span>
            )}
          </div>

          <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
            {items.length === 0 ? (
              <div className="muted-text" style={{ padding: '24px', textAlign: 'center', fontSize: '12px' }}>
                暂无消息通知
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleClickItem(item)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '11px 14px',
                    borderBottom: '1px solid var(--border)',
                    background: item.isRead
                      ? 'transparent'
                      : 'color-mix(in srgb, var(--primary) 6%, transparent)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: item.isRead ? 500 : 600 }}>
                      {item.title}
                    </span>
                    {!item.isRead ? (
                      <span className="status-dot" style={{ background: 'var(--primary)' }} />
                    ) : null}
                  </div>
                  <div className="muted-text" style={{ fontSize: '12px', lineHeight: 1.45 }}>
                    {item.body}
                  </div>
                  <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                    {item.category} · {item.createdAt}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
