import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../app/AppContext';
import {
  ApprovalCategory,
  ApprovalRequestDetail,
  ApprovalStatus,
  ApprovalTemplate
} from '../../core/types/domain';

type ApprovalBox = 'todo' | 'initiated' | 'done';
type ApprovalViewTab = ApprovalBox | 'templates';

const CATEGORY_FILTERS: Array<'all' | ApprovalCategory> = [
  'all',
  '请假申请',
  '加班申请',
  '异常补卡',
  '出差外出',
  '费用报销',
  '人事证明',
  '用品领用',
  '试用期转正',
  '部门调岗'
];

const QUICK_COMMENTS = ['同意', '核对无误，准予通过', '排期紧凑，请优先跟进', '请补充说明后再提交'];

const STATUS_META: Record<ApprovalStatus, { label: string; cls: string }> = {
  pending: { label: '审批中', cls: 'badge-warning' },
  approved: { label: '已通过', cls: 'badge-success' },
  rejected: { label: '已驳回', cls: 'badge-error' },
  withdrawn: { label: '已撤回', cls: 'badge-muted' }
};

function parseStepLabels(raw: string): string[] {
  return raw
    .split(/[→\->,，、\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export const ApprovalsCard: React.FC = () => {
  const {
    repos,
    currentUser,
    dataVersion,
    deepLinkApprovalId,
    setDeepLinkApprovalId,
    openRequestModal,
    setCertificatePreview,
    notifyDataChanged,
    showToast
  } = useApp();

  const isApprover = currentUser?.role === 'manager' || currentUser?.role === 'super_admin';
  const isAdmin = currentUser?.role === 'super_admin';

  const defaultTab: ApprovalViewTab = isApprover ? 'todo' : 'initiated';
  const [activeTab, setActiveTab] = useState<ApprovalViewTab>(defaultTab);
  const [items, setItems] = useState<ApprovalRequestDetail[]>([]);
  const [todoCount, setTodoCount] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ApprovalCategory>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [comment, setComment] = useState('');
  const [acting, setActing] = useState(false);

  // Template configuration (super_admin)
  const [templates, setTemplates] = useState<ApprovalTemplate[]>([]);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplStepsText, setTplStepsText] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setActiveTab(
      currentUser.role === 'manager' || currentUser.role === 'super_admin' ? 'todo' : 'initiated'
    );
    setSelectedId(null);
    setComment('');
  }, [currentUser?.userId, currentUser?.role]);

  const loadBoxData = useCallback(
    async (tab: ApprovalViewTab) => {
      if (!repos || !currentUser) return;
      try {
        if (tab === 'templates') {
          if (currentUser.role === 'super_admin') {
            const tplList = await repos.approvals.listTemplates(currentUser);
            setTemplates(tplList);
          }
          return;
        }

        const [list, todoList] = await Promise.all([
          repos.approvals.listApprovals(currentUser, tab),
          isApprover && tab !== 'todo'
            ? repos.approvals.listApprovals(currentUser, 'todo')
            : Promise.resolve<ApprovalRequestDetail[] | null>(null)
        ]);

        setItems(list);
        if (tab === 'todo') {
          setTodoCount(list.length);
        } else if (todoList) {
          setTodoCount(todoList.length);
        }

        setSelectedId((prev) =>
          prev && list.some((item) => item.id === prev) ? prev : list[0]?.id ?? null
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : '加载审批列表失败', 'error');
      }
    },
    [repos, currentUser, isApprover, showToast]
  );

  useEffect(() => {
    if (!repos || !currentUser || !deepLinkApprovalId) return;
    let cancelled = false;
    (async () => {
      const candidateBoxes: ApprovalBox[] = isApprover
        ? ['todo', 'initiated', 'done']
        : ['initiated', 'done'];
      for (const box of candidateBoxes) {
        try {
          const list = await repos.approvals.listApprovals(currentUser, box);
          if (list.some((item) => item.id === deepLinkApprovalId)) {
            if (!cancelled) {
              setActiveTab(box);
              setCategoryFilter('all');
              setSearchKeyword('');
              setItems(list);
              setSelectedId(deepLinkApprovalId);
              setDeepLinkApprovalId(null);
            }
            return;
          }
        } catch {
          // try next box
        }
      }
      if (!cancelled) {
        setDeepLinkApprovalId(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repos, currentUser, deepLinkApprovalId, isApprover, setDeepLinkApprovalId]);

  useEffect(() => {
    void loadBoxData(activeTab);
  }, [loadBoxData, activeTab, dataVersion]);

  const filteredItems = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!kw) return true;
      const summaryText = item.summary.map((s) => s.value).join(' ').toLowerCase();
      return (
        item.title.toLowerCase().includes(kw) ||
        item.applicantName.toLowerCase().includes(kw) ||
        item.applicantDeptName.toLowerCase().includes(kw) ||
        item.category.toLowerCase().includes(kw) ||
        item.id.toLowerCase().includes(kw) ||
        summaryText.includes(kw)
      );
    });
  }, [items, categoryFilter, searchKeyword]);

  const selectedDetail = useMemo(
    () => filteredItems.find((item) => item.id === selectedId) ?? filteredItems[0] ?? null,
    [filteredItems, selectedId]
  );

  const handleDecision = async (action: 'approve' | 'reject') => {
    if (!repos || !currentUser || !selectedDetail) return;
    if (action === 'reject' && !comment.trim()) {
      showToast('驳回申请时请填写处理意见，方便申请人调整后再报', 'warning');
      return;
    }
    setActing(true);
    try {
      await repos.approvals.actOnApproval(
        currentUser,
        selectedDetail.id,
        action,
        comment.trim() || undefined
      );
      setComment('');
      notifyDataChanged(
        action === 'approve' ? `已同意「${selectedDetail.title}」` : `已驳回「${selectedDetail.title}」`,
        action === 'approve' ? 'success' : 'warning'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '审批操作失败', 'error');
    } finally {
      setActing(false);
    }
  };

  const handleWithdraw = async (req: ApprovalRequestDetail) => {
    if (!repos || !currentUser) return;
    setActing(true);
    try {
      await repos.approvals.withdrawApproval(currentUser, req.id);
      notifyDataChanged(`已撤回「${req.title}」`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '撤回失败', 'error');
    } finally {
      setActing(false);
    }
  };

  const startEditTemplate = (tpl: ApprovalTemplate) => {
    setEditingTplId(tpl.id);
    setTplName(tpl.name);
    setTplStepsText(tpl.steps.join(' → '));
  };

  const appendTemplateStep = (roleName: string) => {
    const steps = parseStepLabels(tplStepsText);
    steps.push(roleName);
    setTplStepsText(steps.join(' → '));
  };

  const handleSaveTemplate = async (tpl: ApprovalTemplate) => {
    if (!repos || !currentUser) return;
    const parsedSteps = parseStepLabels(tplStepsText);
    if (!tplName.trim() || parsedSteps.length === 0) {
      showToast('请填写模板名称并至少设置 1 个审批节点', 'warning');
      return;
    }
    setSavingTpl(true);
    try {
      const updated = await repos.approvals.saveTemplate(currentUser, {
        id: tpl.id,
        category: tpl.category,
        name: tplName.trim(),
        steps: parsedSteps
      });
      setTemplates((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setEditingTplId(null);
      notifyDataChanged(`已更新「${updated.category}」审批流程模板`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存模板失败', 'error');
    } finally {
      setSavingTpl(false);
    }
  };

  if (!currentUser) return null;

  const canActOnSelected =
    Boolean(selectedDetail) &&
    activeTab === 'todo' &&
    selectedDetail?.status === 'pending' &&
    (currentUser.role === 'super_admin' ||
      (currentUser.role === 'manager' && selectedDetail.applicantId !== currentUser.employeeId));

  const canWithdrawSelected =
    Boolean(selectedDetail) &&
    selectedDetail?.status === 'pending' &&
    selectedDetail.applicantId === currentUser.employeeId;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10
        }}
      >
        <div className="segmented" role="tablist" aria-label="审批视图切换">
          {isApprover && (
            <button
              type="button"
              className={`segmented-item ${activeTab === 'todo' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('todo')}
            >
              待我审批
              {todoCount > 0 && (
                <span className="badge badge-warning tabular-nums" style={{ marginLeft: 6, padding: '1px 6px' }}>
                  {todoCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            className={`segmented-item ${activeTab === 'initiated' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('initiated')}
          >
            我发起的
          </button>
          <button
            type="button"
            className={`segmented-item ${activeTab === 'done' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('done')}
          >
            {isApprover ? '已处理' : '已办结'}
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`segmented-item ${activeTab === 'templates' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('templates')}
            >
              流程模板配置
            </button>
          )}
        </div>

        <div className="row-gap-sm" style={{ flexWrap: 'wrap' }}>
          {activeTab !== 'templates' && (
            <input
              type="search"
              className="field-input"
              style={{ width: 210 }}
              placeholder="搜索标题、申请人或摘要..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              aria-label="搜索审批单"
            />
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openRequestModal('请假申请')}
          >
            + 发起申请
          </button>
        </div>
      </div>

      {/* Category filter strip */}
      {activeTab !== 'templates' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                className={`segmented-item ${active ? 'badge-primary' : 'subtle-box'}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat === 'all' ? '全部分类' : cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Templates Configuration View (super_admin) */}
      {activeTab === 'templates' && isAdmin ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="banner">
            可自定义各业务分类的默认审批链路。修改后新发起的对应审批单将立即沿用新的审批节点顺序。
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: 12
            }}
          >
            {templates.map((tpl) => {
              const isEditing = editingTplId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 14,
                    background: 'var(--surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="badge badge-primary">{tpl.category}</span>
                      <strong style={{ fontSize: 13 }}>{tpl.name}</strong>
                    </div>
                    {!isEditing && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => startEditTemplate(tpl)}
                      >
                        编辑流程
                      </button>
                    )}
                  </div>

                  {!isEditing ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                      {tpl.steps.map((step, idx) => (
                        <React.Fragment key={`${tpl.id}-step-${idx}`}>
                          <span className="badge badge-muted">
                            {idx + 1}. {step}
                          </span>
                          {idx < tpl.steps.length - 1 && (
                            <span className="muted-text" style={{ fontSize: 12 }}>
                              →
                            </span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div>
                        <label className="field-label">模板名称</label>
                        <input
                          type="text"
                          className="field-input"
                          value={tplName}
                          onChange={(e) => setTplName(e.target.value)}
                          placeholder="例如：标准请假审批流"
                        />
                      </div>
                      <div>
                        <label className="field-label">审批节点（可用 “→” 或逗号分隔）</label>
                        <input
                          type="text"
                          className="field-input"
                          value={tplStepsText}
                          onChange={(e) => setTplStepsText(e.target.value)}
                          placeholder="直属主管 → 人事负责人"
                        />
                        <div className="row-gap-sm" style={{ flexWrap: 'wrap', marginTop: 6 }}>
                          {['直属主管', 'HRBP', '行政专员', '财务复核', '人事负责人'].map((roleChip) => (
                            <button
                              key={roleChip}
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => appendTemplateStep(roleChip)}
                            >
                              + {roleChip}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="row-gap-sm" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => setEditingTplId(null)}
                          disabled={savingTpl}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => void handleSaveTemplate(tpl)}
                          disabled={savingTpl}
                        >
                          {savingTpl ? '保存中...' : '保存流程'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Master-Detail Approvals View */
        <div className="split-pane">
          {/* Left list */}
          <div className="list-pane">
            {filteredItems.length === 0 ? (
              <div className="empty-state" style={{ padding: 28 }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>暂无匹配的审批记录</div>
                <div className="muted-text" style={{ fontSize: 12, marginBottom: 12 }}>
                  可切换筛选条件，或直接发起一条新的事务申请。
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openRequestModal('请假申请')}
                >
                  发起新申请
                </button>
              </div>
            ) : (
              filteredItems.map((item) => {
                const statusInfo = STATUS_META[item.status] ?? STATUS_META.pending;
                const isSelected = selectedDetail?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`list-item ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSelectedId(item.id);
                      setComment('');
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 4
                      }}
                    >
                      <span className="badge badge-primary">{item.category}</span>
                      <span className={`badge ${statusInfo.cls}`}>{statusInfo.label}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4, textAlign: 'left' }}>
                      {item.title}
                    </div>
                    <div
                      className="muted-text"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        gap: 8
                      }}
                    >
                      <span>
                        {item.applicantName} · {item.applicantDeptName}
                      </span>
                      <span className="tabular-nums">{item.createdAt}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right detail */}
          <div className="detail-pane">
            {!selectedDetail ? (
              <div className="empty-state" style={{ padding: 36 }}>
                从左侧选择一条审批单查看处理明细与流转进度
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div className="row-gap-sm" style={{ marginBottom: 6 }}>
                      <span className="badge badge-primary">{selectedDetail.category}</span>
                      <span className={`badge ${STATUS_META[selectedDetail.status].cls}`}>
                        {STATUS_META[selectedDetail.status].label}
                      </span>
                      <span className="muted-text tabular-nums" style={{ fontSize: 12 }}>
                        单号 {selectedDetail.id}
                      </span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>{selectedDetail.title}</h3>
                    <div className="muted-text" style={{ fontSize: 12, marginTop: 4 }}>
                      申请人：{selectedDetail.applicantName}（{selectedDetail.applicantDeptName}） · 提交于{' '}
                      <span className="tabular-nums">{selectedDetail.createdAt}</span>
                    </div>
                  </div>

                  <div className="row-gap-sm">
                    {selectedDetail.category === '人事证明' && selectedDetail.status === 'approved' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setCertificatePreview(selectedDetail)}
                      >
                        查看 / 打印证明
                      </button>
                    )}
                    {canWithdrawSelected && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void handleWithdraw(selectedDetail)}
                        disabled={acting}
                      >
                        撤回申请
                      </button>
                    )}
                  </div>
                </div>

                {/* Key-Value summary grid */}
                <div
                  className="subtle-box"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                    gap: 10,
                    padding: 12
                  }}
                >
                  {selectedDetail.summary.map((field, index) => (
                    <div key={`${selectedDetail.id}-summary-${index}`}>
                      <div className="muted-text" style={{ fontSize: 12 }}>
                        {field.label}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 500, marginTop: 2 }}>{field.value}</div>
                    </div>
                  ))}
                </div>

                {selectedDetail.impactNote && (
                  <div className="banner">
                    <strong>联动影响说明：</strong>
                    {selectedDetail.impactNote}
                  </div>
                )}

                {/* Approval Steps Timeline */}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>审批节点进度</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {selectedDetail.steps.map((step) => {
                      const stepStateLabel =
                        step.decision === 'done'
                          ? '已通过'
                          : step.decision === 'active'
                            ? '当前待审'
                            : step.decision === 'rejected'
                              ? '已驳回'
                              : '待流转';
                      const dotColor =
                        step.decision === 'done'
                          ? 'var(--success)'
                          : step.decision === 'rejected'
                            ? 'var(--error)'
                            : step.decision === 'active'
                              ? 'var(--warning)'
                              : 'var(--border)';
                      return (
                        <div key={step.id} className="timeline-item">
                          <span className="timeline-dot" style={{ background: dotColor }} />
                          <div className="subtle-box" style={{ flex: 1, padding: '8px 12px' }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8
                              }}
                            >
                              <span style={{ fontSize: 13, fontWeight: 600 }}>
                                {step.stepOrder}. {step.approverName}
                              </span>
                              <span className="muted-text tabular-nums" style={{ fontSize: 12 }}>
                                {stepStateLabel}
                                {step.actedAt ? ` · ${step.actedAt}` : ''}
                              </span>
                            </div>
                            {step.comment && (
                              <div className="muted-text" style={{ marginTop: 4, fontSize: 12 }}>
                                意见：“{step.comment}”
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action bar for pending approvals */}
                {canActOnSelected && (
                  <div
                    style={{
                      borderTop: '1px solid var(--border)',
                      paddingTop: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600 }}>审批意见与决策</div>
                    <div className="row-gap-sm" style={{ flexWrap: 'wrap' }}>
                      {QUICK_COMMENTS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => setComment(preset)}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="field-input"
                      rows={2}
                      placeholder="填写审批意见（同意时选填；驳回时请注明调整原因）"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                    <div className="row-gap-sm" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => void handleDecision('reject')}
                        disabled={acting}
                      >
                        驳回申请
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => void handleDecision('approve')}
                        disabled={acting}
                      >
                        {acting ? '处理中...' : '同意通过'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
