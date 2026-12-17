import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { LeaveBalance, LeaveType, SubmitApprovalDto } from '../../core/types/domain';

const CATEGORIES: Array<{ id: SubmitApprovalDto['category']; label: string }> = [
  { id: '请假申请', label: '请假' },
  { id: '异常补卡', label: '补卡' },
  { id: '加班申请', label: '加班' },
  { id: '出差外出', label: '出差' },
  { id: '费用报销', label: '报销' },
  { id: '人事证明', label: '证明' },
  { id: '用品领用', label: '领用' }
];

export const UnifiedRequestModal: React.FC = () => {
  const {
    repos,
    currentUser,
    requestModalState,
    closeRequestModal,
    openOrFocusCard,
    notifyDataChanged,
    showToast
  } = useApp();

  const [category, setCategory] = useState<SubmitApprovalDto['category']>('请假申请');
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [leaveType, setLeaveType] = useState<LeaveType>('annual');
  const [startDate, setStartDate] = useState('2026-12-22');
  const [days, setDays] = useState('1');
  const [hours, setHours] = useState('4');
  const [handover, setHandover] = useState('');
  const [makeupSlot, setMakeupSlot] = useState<'上班补卡' | '下班补卡' | '全天补卡'>('上班补卡');
  const [destination, setDestination] = useState('');
  const [expenseType, setExpenseType] = useState('差旅交通费');
  const [amount, setAmount] = useState('320');
  const [certificateType, setCertificateType] = useState<'在职证明' | '收入证明'>('在职证明');
  const [assetItem, setAssetItem] = useState('人体工学鼠标 / 笔记本支架');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!requestModalState.open) return;
    setCategory(requestModalState.initialCategory);
    setStartDate(requestModalState.prefillDate ?? '2026-12-22');
    setReason('');
    setHandover('');
  }, [requestModalState]);

  useEffect(() => {
    if (!repos || !currentUser || !requestModalState.open) return;
    let active = true;
    void repos.attendance.getLeaveBalances(currentUser.employeeId, 2026).then((list) => {
      if (active) setBalances(list);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, requestModalState.open]);

  if (!requestModalState.open || !currentUser) return null;

  const numDays = Math.max(0.5, Number(days) || 0.5);
  const activeBal = balances.find((b) => b.leaveType === leaveType);
  const available = activeBal?.remainingDays ?? 0;
  const leaveName = activeBal?.leaveName ?? '假期';
  const remainingAfter = Number((available - numDays).toFixed(1));
  const insufficient = category === '请假申请' && remainingAfter < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos || insufficient) return;
    setSubmitting(true);
    try {
      await repos.approvals.submitApproval(currentUser, {
        category,
        leaveType,
        startDate,
        days: numDays,
        hours: Number(hours) || 4,
        makeupSlot,
        destination,
        expenseType,
        amount: Number(amount) || 0,
        certificateType,
        assetItem,
        quantity: Number(quantity) || 1,
        handover,
        reason
      });
      closeRequestModal();
      openOrFocusCard('approvals', currentUser.role !== 'employee');
      notifyDataChanged(`已提交「${category}」，审批中心已同步更新`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '提交申请失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="发起协同申请"
      onClick={closeRequestModal}
    >
      <div className="modal-panel" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div>
            <h2 style={{ fontSize: '15px', fontWeight: 600 }}>发起申请与自助办事</h2>
            <p className="muted-text" style={{ fontSize: '12px', marginTop: '2px' }}>
              选择事项类型，提交后自动流转并联动考勤或档案数据
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭弹窗"
            onClick={closeRequestModal}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`segmented-item ${category === c.id ? 'badge-primary' : 'subtle-box'}`}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {category === '请假申请' ? (
              <>
                <div>
                  <label className="field-label" htmlFor="req-leave-type">假期类型</label>
                  <select
                    id="req-leave-type"
                    className="field-input"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  >
                    {balances.map((b) => (
                      <option key={b.id} value={b.leaveType}>
                        {b.leaveName}（当前可用 {b.remainingDays.toFixed(1)} 天）
                      </option>
                    ))}
                  </select>
                </div>

                <div className="stat-grid-2">
                  <div>
                    <label className="field-label" htmlFor="req-start-date">开始日期</label>
                    <input
                      id="req-start-date"
                      type="date"
                      className="field-input tabular-nums"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="req-leave-days">请假天数（支持 0.5 天步长）</label>
                    <input
                      id="req-leave-days"
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="30"
                      className="field-input tabular-nums"
                      value={days}
                      onChange={(e) => setDays(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="req-handover">工作交接人（选填）</label>
                  <input
                    id="req-handover"
                    className="field-input"
                    value={handover}
                    onChange={(e) => setHandover(e.target.value)}
                    placeholder="例如：陆深（项目评审事项已交接）"
                  />
                </div>

                <div className={`banner tabular-nums ${insufficient ? 'badge-error' : 'badge-success'}`}>
                  {insufficient ? (
                    <>
                      <strong>余额不足：</strong>当前剩余{leaveName} {available.toFixed(1)} 天，本次申请{' '}
                      {numDays.toFixed(1)} 天超出可用额度。
                    </>
                  ) : (
                    <>
                      <strong>额度校验通过：</strong>当前剩余{leaveName} {available.toFixed(1)} 天，本次请假{' '}
                      {numDays.toFixed(1)} 天，审批通过后预计剩余 <strong>{remainingAfter.toFixed(1)} 天</strong>。
                    </>
                  )}
                </div>
              </>
            ) : null}

            {category === '异常补卡' ? (
              <div className="stat-grid-2">
                <div>
                  <label className="field-label" htmlFor="req-makeup-date">补卡日期</label>
                  <input
                    id="req-makeup-date"
                    type="date"
                    className="field-input tabular-nums"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="req-makeup-slot">补卡时段</label>
                  <select
                    id="req-makeup-slot"
                    className="field-input"
                    value={makeupSlot}
                    onChange={(e) =>
                      setMakeupSlot(e.target.value as '上班补卡' | '下班补卡' | '全天补卡')
                    }
                  >
                    <option value="上班补卡">上班补卡（09:20）</option>
                    <option value="下班补卡">下班补卡（18:35）</option>
                    <option value="全天补卡">全天补卡</option>
                  </select>
                </div>
              </div>
            ) : null}

            {category === '加班申请' ? (
              <div className="stat-grid-2">
                <div>
                  <label className="field-label" htmlFor="req-ot-date">加班日期</label>
                  <input
                    id="req-ot-date"
                    type="date"
                    className="field-input tabular-nums"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="req-ot-hours">加班小时数（每 8h 换休 1 天）</label>
                  <input
                    id="req-ot-hours"
                    type="number"
                    min="1"
                    max="16"
                    className="field-input tabular-nums"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            {category === '出差外出' ? (
              <div className="stat-grid-2">
                <div>
                  <label className="field-label" htmlFor="req-trip-dest">出差地点</label>
                  <input
                    id="req-trip-dest"
                    className="field-input"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="例如：北京 · 客户现场"
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="req-trip-days">出差天数</label>
                  <input
                    id="req-trip-days"
                    type="number"
                    step="0.5"
                    min="0.5"
                    className="field-input tabular-nums"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            {category === '费用报销' ? (
              <div className="stat-grid-3">
                <div>
                  <label className="field-label" htmlFor="req-exp-type">费用类别</label>
                  <select
                    id="req-exp-type"
                    className="field-input"
                    value={expenseType}
                    onChange={(e) => setExpenseType(e.target.value)}
                  >
                    <option value="差旅交通费">差旅交通费</option>
                    <option value="客户招待费">客户招待费</option>
                    <option value="团队建设费">团队建设费</option>
                    <option value="办公采买费">办公采买费</option>
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="req-exp-amt">报销金额（元）</label>
                  <input
                    id="req-exp-amt"
                    type="number"
                    step="0.01"
                    min="1"
                    className="field-input tabular-nums"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="req-exp-date">发生日期</label>
                  <input
                    id="req-exp-date"
                    type="date"
                    className="field-input tabular-nums"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            {category === '人事证明' ? (
              <div className="stat-grid-2">
                <div>
                  <label className="field-label" htmlFor="req-cert-type">证明类型</label>
                  <select
                    id="req-cert-type"
                    className="field-input"
                    value={certificateType}
                    onChange={(e) => setCertificateType(e.target.value as '在职证明' | '收入证明')}
                  >
                    <option value="在职证明">在职证明（含入职日期与岗位）</option>
                    <option value="收入证明">收入证明（含月度薪酬说明）</option>
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="req-cert-date">预计使用日期</label>
                  <input
                    id="req-cert-date"
                    type="date"
                    className="field-input tabular-nums"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            {category === '用品领用' ? (
              <div className="stat-grid-2">
                <div>
                  <label className="field-label" htmlFor="req-asset-item">物品名称</label>
                  <input
                    id="req-asset-item"
                    className="field-input"
                    value={assetItem}
                    onChange={(e) => setAssetItem(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="req-asset-qty">领用数量</label>
                  <input
                    id="req-asset-qty"
                    type="number"
                    min="1"
                    className="field-input tabular-nums"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label className="field-label" htmlFor="req-reason">申请事由 / 说明</label>
              <textarea
                id="req-reason"
                rows={2}
                className="field-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="请简要说明原因、用途或明细..."
                required
              />
            </div>
          </div>

          <div
            style={{
              padding: '12px 20px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '8px'
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={closeRequestModal}>
              取消
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={insufficient || submitting}
            >
              {submitting ? '正在提交...' : `提交${category}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
