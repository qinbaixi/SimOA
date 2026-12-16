import React, { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { ApprovalRequestDetail } from '../../core/types/domain';

export const ApprovalsCard: React.FC = () => {
  const { repos, currentUser, dataVersion, notifyDataChanged, showToast } = useApp();
  const isEmployee = currentUser?.role === 'employee';

  const [box, setBox] = useState<'todo' | 'initiated' | 'done'>(
    isEmployee ? 'initiated' : 'todo'
  );
  const [items, setItems] = useState<ApprovalRequestDetail[]>([]);
  const [counts, setCounts] = useState({ todo: 0, initiated: 0, done: 0 });
  const [selectedId, setSelectedId] = useState<string>('');
  const [comment, setComment] = useState('');
  const [acting, setActing] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setBox(currentUser.role === 'employee' ? 'initiated' : 'todo');
    setSelectedId('');
  }, [currentUser]);

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    void (async () => {
      const [todoList, initList, doneList] = await Promise.all([
        repos.approvals.listApprovals(currentUser, 'todo'),
        repos.approvals.listApprovals(currentUser, 'initiated'),
        repos.approvals.listApprovals(currentUser, 'done')
      ]);
      if (!active) return;
      setCounts({
        todo: todoList.length,
        initiated: initList.length,
        done: doneList.length
      });
      const currentList = box === 'todo' ? todoList : box === 'initiated' ? initList : doneList;
      setItems(currentList);
      setSelectedId((prev) =>
        currentList.some((i) => i.id === prev) ? prev : currentList[0]?.id ?? ''
      );
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, box, dataVersion]);

  if (!currentUser) return null;

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  const handleAct = async (action: 'approve' | 'reject') => {
    if (!repos || !selected) return;
    setActing(true);
    try {
      await repos.approvals.actOnApproval(currentUser, selected.id, action, comment);
      setComment('');
      const msg =
        action === 'approve'
          ? selected.category === '试用期转正'
            ? `已同意转正，${selected.applicantName} 已实时转为正式员工`
            : selected.category === '请假申请'
            ? `已同意请假，已自动扣减${selected.applicantName}假期余额`
            : '审批已同意，相关业务数据已联动'
          : '已驳回该审批单';
      notifyDataChanged(msg, action === 'approve' ? 'success' : 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '审批操作失败', 'error');
    } finally {
      setActing(false);
    }
  };

  const tabs: Array<{ id: 'todo' | 'initiated' | 'done'; label: string }> = isEmployee
    ? [
        { id: 'initiated', label: `我发起的 (${counts.initiated})` },
        { id: 'done', label: `已处理 (${counts.done})` }
      ]
    : [
        { id: 'todo', label: `待我审批 (${counts.todo})` },
        { id: 'done', label: `已处理 (${counts.done})` }
      ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <div className="segmented">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`segmented-item tabular-nums ${box === t.id ? 'is-active' : ''}`}
              onClick={() => setBox(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isEmployee ? (
          <span className="muted-text" style={{ fontSize: '12px' }}>
            员工仅可查看本人申请与审批进度
          </span>
        ) : null}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {items.length === 0 ? (
          <div className="subtle-box muted-text" style={{ padding: '24px', textAlign: 'center', fontSize: '12px' }}>
            当前分类下暂无审批单据
          </div>
        ) : (
          items.map((item) => {
            const isSel = selected?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="demo-account-card"
                data-approval-item={item.id}
                style={{
                  padding: '11px 14px',
                  borderColor: isSel ? 'var(--primary)' : 'var(--border)',
                  background: isSel ? 'color-mix(in srgb, var(--primary) 8%, var(--surface))' : 'var(--subtle)'
                }}
                onClick={() => setSelectedId(item.id)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{item.title}</div>
                  <div className="muted-text tabular-nums" style={{ fontSize: '12px', marginTop: '2px' }}>
                    {item.applicantDeptName} · {item.createdAt}
                  </div>
                </div>
                <span
                  className={`badge ${
                    item.status === 'pending'
                      ? 'badge-warning'
                      : item.status === 'approved'
                      ? 'badge-success'
                      : 'badge-error'
                  }`}
                >
                  {item.status === 'pending' ? '待审批' : item.status === 'approved' ? '已同意' : '已驳回'}
                </span>
              </button>
            );
          })
        )}
      </div>

      {selected ? (
        <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
            <div>
              <span className="badge badge-muted">{selected.category}</span>
              <h3 style={{ fontSize: '15px', fontWeight: 600, marginTop: '6px' }}>{selected.title}</h3>
            </div>
            <span
              className={`badge ${
                selected.status === 'pending'
                  ? 'badge-warning'
                  : selected.status === 'approved'
                  ? 'badge-success'
                  : 'badge-error'
              }`}
            >
              {selected.status === 'pending' ? '等待审批' : selected.status === 'approved' ? '已同意' : '已驳回'}
            </span>
          </div>

          <div className="stat-grid-2">
            {selected.summary.map((s, idx) => (
              <div
                key={idx}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '9px 11px',
                  fontSize: '12px'
                }}
              >
                <div className="muted-text">{s.label}</div>
                <div style={{ fontWeight: 500, marginTop: '2px' }}>{s.value}</div>
              </div>
            ))}
          </div>

          <div className="banner badge-primary">
            <strong>系统联动说明：</strong>
            {selected.impactNote}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="muted-text" style={{ fontSize: '12px', fontWeight: 600 }}>
              审批流转节点
            </div>
            {selected.steps.map((st) => {
              const dotBg =
                st.decision === 'done'
                  ? 'var(--success)'
                  : st.decision === 'active'
                  ? 'var(--warning)'
                  : st.decision === 'rejected'
                  ? 'var(--error)'
                  : 'var(--muted)';
              return (
                <div key={st.id} className="timeline-item" style={{ fontSize: '12px' }}>
                  <span className="timeline-dot" style={{ background: dotBg }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontWeight: 500 }}>{st.approverName}</span>
                      <span className="muted-text tabular-nums">{st.actedAt}</span>
                    </div>
                    {st.comment ? <div className="muted-text">{st.comment}</div> : null}
                  </div>
                </div>
              );
            })}
          </div>

          {selected.status === 'pending' && !isEmployee ? (
            <div
              style={{
                paddingTop: '12px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <input
                type="text"
                className="field-input"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="填写审批意见（选填）..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={acting}
                  onClick={() => void handleAct('reject')}
                >
                  驳回
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={acting}
                  onClick={() => void handleAct('approve')}
                >
                  同意并实时联动
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
