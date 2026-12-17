import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { getAllowedPages } from '../core/permissions';
import { ColleagueDirectoryItem, SubmitApprovalDto } from '../core/types/domain';
import { PageIcon } from './PageIcon';

interface QuickCommand {
  id: string;
  group: '快捷办事' | '功能页面' | '同事联络';
  title: string;
  subtitle: string;
  run: () => void;
}

const REQUEST_SHORTCUTS: Array<{
  cat: SubmitApprovalDto['category'];
  title: string;
  subtitle: string;
}> = [
  { cat: '请假申请', title: '发起请假申请', subtitle: '年假、调休假、病假在线申请并自动计算余额' },
  { cat: '异常补卡', title: '申请异常补卡', subtitle: '修正迟到、漏打卡记录' },
  { cat: '加班申请', title: '申报加班换休', subtitle: '加班时长按规则折算调休假' },
  { cat: '出差外出', title: '申请出差外出', subtitle: '登记外埠拜访与日程同步' },
  { cat: '费用报销', title: '提交费用报销', subtitle: '差旅交通、办公采购报销单' },
  { cat: '人事证明', title: '申请开具在职/收入证明', subtitle: '审批通过后可一键打印电子证明' },
  { cat: '用品领用', title: '申请办公用品领用', subtitle: '领用电脑配件、办公耗材' }
];

export const CommandPalette: React.FC = () => {
  const {
    repos,
    currentUser,
    commandPaletteOpen,
    setCommandPaletteOpen,
    openOrFocusCard,
    openRequestModal,
    openEmployeeProfile,
    setOnboardModalOpen
  } = useApp();

  const [query, setQuery] = useState('');
  const [colleagues, setColleagues] = useState<ColleagueDirectoryItem[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!commandPaletteOpen) {
      setQuery('');
      return;
    }
    setTimeout(() => inputRef.current?.focus(), 20);
    if (!repos || !currentUser) return;
    let active = true;
    void repos.employees.listColleagueDirectory(currentUser).then((list) => {
      if (active) setColleagues(list);
    });
    return () => {
      active = false;
    };
  }, [commandPaletteOpen, repos, currentUser]);

  const commands = useMemo<QuickCommand[]>(() => {
    if (!currentUser) return [];
    const list: QuickCommand[] = [];

    for (const req of REQUEST_SHORTCUTS) {
      list.push({
        id: `req-${req.cat}`,
        group: '快捷办事',
        title: req.title,
        subtitle: req.subtitle,
        run: () => {
          setCommandPaletteOpen(false);
          openRequestModal(req.cat);
        }
      });
    }

    if (currentUser.role === 'super_admin') {
      list.push({
        id: 'act-onboard',
        group: '快捷办事',
        title: '办理新员工入职建档',
        subtitle: '录入员工信息并自动生成电子合同与假期账户',
        run: () => {
          setCommandPaletteOpen(false);
          setOnboardModalOpen(true);
        }
      });
    }

    for (const page of getAllowedPages(currentUser.role)) {
      list.push({
        id: `page-${page.id}`,
        group: '功能页面',
        title: `打开「${page.label}」`,
        subtitle: page.description,
        run: () => {
          setCommandPaletteOpen(false);
          openOrFocusCard(page.id, currentUser.role !== 'employee');
        }
      });
    }

    for (const c of colleagues) {
      list.push({
        id: `col-${c.id}`,
        group: '同事联络',
        title: `${c.name} · ${c.departmentName}`,
        subtitle: `${c.title} · ${c.email} · ${c.attendanceToday}`,
        run: () => {
          setCommandPaletteOpen(false);
          if (
            currentUser.role === 'super_admin' ||
            (currentUser.role === 'manager' && c.departmentId === currentUser.departmentId) ||
            c.id === currentUser.employeeId
          ) {
            openEmployeeProfile(c.id);
          } else {
            openOrFocusCard(currentUser.role === 'employee' ? 'directory' : 'team');
          }
        }
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [
    currentUser,
    colleagues,
    query,
    setCommandPaletteOpen,
    openRequestModal,
    setOnboardModalOpen,
    openOrFocusCard,
    openEmployeeProfile
  ]);

  if (!commandPaletteOpen || !currentUser) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全局快捷搜索"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="modal-panel"
        style={{ maxWidth: '580px', alignSelf: 'flex-start', marginTop: '6vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}
        >
          <Search size={16} className="muted-text" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索功能、同事姓名、请假、补卡、报销或证明..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: '14px'
            }}
          />
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭搜索"
            onClick={() => setCommandPaletteOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '8px' }}>
          {commands.length === 0 ? (
            <div className="muted-text" style={{ padding: '28px', textAlign: 'center', fontSize: '12px' }}>
              没有找到匹配的功能或同事，请换个关键词试试
            </div>
          ) : (
            commands.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={cmd.run}
                className="command-item"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span className="badge badge-muted" style={{ flexShrink: 0 }}>
                    {cmd.group === '快捷办事' ? <Sparkles size={11} /> : null}
                    {cmd.group === '功能页面' ? <PageIcon name="home" size={11} /> : null}
                    {cmd.group}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>{cmd.title}</div>
                    <div
                      className="muted-text"
                      style={{
                        fontSize: '12px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {cmd.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowRight size={14} className="muted-text" style={{ flexShrink: 0 }} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
