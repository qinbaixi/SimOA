import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarPlus,
  Clock,
  FileBadge,
  Megaphone,
  Package,
  Pin,
  Plus,
  Receipt,
  Trash2,
  X
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  Announcement,
  ApprovalRequestDetail,
  AttendanceDay,
  DashboardOverview,
  LeaveBalance,
  SubmitApprovalDto
} from '../../core/types/domain';

function getDynamicGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return '上午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

const QUICK_SERVICES: Array<{
  cat: SubmitApprovalDto['category'];
  label: string;
  icon: React.ReactNode;
}> = [
  { cat: '请假申请', label: '请假', icon: <CalendarPlus size={14} /> },
  { cat: '异常补卡', label: '补卡', icon: <Clock size={14} /> },
  { cat: '加班申请', label: '加班', icon: <Briefcase size={14} /> },
  { cat: '费用报销', label: '报销', icon: <Receipt size={14} /> },
  { cat: '人事证明', label: '开证明', icon: <FileBadge size={14} /> },
  { cat: '用品领用', label: '领用品', icon: <Package size={14} /> }
];

export const WorkbenchCard: React.FC = () => {
  const {
    repos,
    currentUser,
    dataVersion,
    openOrFocusCard,
    openEmployeeProfile,
    openRequestModal,
    setOnboardModalOpen,
    setDeepLinkApprovalId,
    notifyDataChanged,
    showToast
  } = useApp();

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [todayRecord, setTodayRecord] = useState<AttendanceDay | null>(null);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [recentApprovals, setRecentApprovals] = useState<ApprovalRequestDetail[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const [readingAnn, setReadingAnn] = useState<Announcement | null>(null);
  const [publishingOpen, setPublishingOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState<Announcement['category']>('公司通知');
  const [annContent, setAnnContent] = useState('');
  const [annPinned, setAnnPinned] = useState(false);

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    (async () => {
      const [ov, cal, bal, todo, init, anns] = await Promise.all([
        repos.analytics.getOverviewMetrics(currentUser),
        repos.attendance.getMonthlyCalendar(currentUser.employeeId, '2026-12'),
        repos.attendance.getLeaveBalances(currentUser.employeeId, 2026),
        repos.approvals.listApprovals(currentUser, 'todo'),
        repos.approvals.listApprovals(currentUser, 'initiated'),
        repos.announcements.listAnnouncements(currentUser)
      ]);
      if (!active) return;
      setOverview(ov);
      setTodayRecord(cal.find((d) => d.workDate === '2026-12-16') ?? null);
      setBalances(bal);
      setAnnouncements(anns);
      const combined = currentUser.role === 'employee' ? init : [...todo, ...init];
      const unique = combined.filter(
        (item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx
      );
      setRecentApprovals(unique.slice(0, 4));
    })();
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser || !overview) {
    return <div className="muted-text" style={{ fontSize: '12px' }}>正在加载工作台数据...</div>;
  }

  const handleClock = async () => {
    if (!repos) return;
    const isCheckedIn = Boolean(todayRecord?.checkInTime);
    const rec = await repos.attendance.clockInOrOut(
      currentUser.employeeId,
      isCheckedIn ? 'check_out' : 'check_in'
    );
    notifyDataChanged(
      isCheckedIn
        ? `下班打卡成功（${rec.checkOutTime}），已同步考勤日历`
        : `上班打卡成功（${rec.checkInTime}），已同步考勤日历`
    );
  };

  const handleReadAnnouncement = async (ann: Announcement) => {
    setReadingAnn(ann);
    if (repos && !ann.isRead) {
      await repos.announcements.markAsRead(currentUser, ann.id);
      notifyDataChanged();
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos) return;
    try {
      await repos.announcements.createAnnouncement(currentUser, {
        title: annTitle,
        category: annCategory,
        content: annContent,
        isPinned: annPinned
      });
      setAnnTitle('');
      setAnnContent('');
      setAnnPinned(false);
      setPublishingOpen(false);
      notifyDataChanged('已发布公司公告并通知全员');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发布公告失败', 'error');
    }
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    if (!repos) return;
    try {
      await repos.announcements.deleteAnnouncement(currentUser, annId);
      setReadingAnn(null);
      notifyDataChanged('已移除该公告', 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const checkedIn = Boolean(todayRecord?.checkInTime);
  const checkedOut = Boolean(todayRecord?.checkOutTime);
  const clockSummary = checkedIn
    ? checkedOut
      ? `今日已签退 · 上班 ${todayRecord?.checkInTime} / 下班 ${todayRecord?.checkOutTime}`
      : `已上班打卡 ${todayRecord?.checkInTime} · 标准班次 09:30 - 18:30`
    : '尚未打卡 · 标准班次 09:30 - 18:30';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header & Daily Clock Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        <div>
          <h3 style={{ fontSize: '17px', fontWeight: 600 }}>
            {getDynamicGreeting()}，{currentUser.displayName}
          </h3>
          <p className="muted-text tabular-nums" style={{ fontSize: '12px', marginTop: '3px' }}>
            {currentUser.deptName} · {currentUser.roleLabel} · 2026年12月16日
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => void handleClock()}>
            <Clock size={14} />
            {checkedIn ? (checkedOut ? '更新下班打卡' : '下班打卡') : '上班打卡'}
          </button>
          {currentUser.role === 'super_admin' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setOnboardModalOpen(true)}
            >
              <Plus size={14} /> 新增入职
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openRequestModal('请假申请')}
            >
              <Plus size={14} /> 发起请假
            </button>
          )}
        </div>
      </div>

      {/* Compact Clock Status Strip */}
      <div
        className="subtle-box"
        style={{
          padding: '10px 14px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          fontSize: '12px'
        }}
      >
        <span className="tabular-nums">{clockSummary}</span>
        <span className={`badge ${checkedIn ? 'badge-success' : 'badge-primary'}`}>
          {checkedIn ? (checkedOut ? '今日已签退' : '在岗工作中') : '待打卡'}
        </span>
      </div>

      {/* Company Announcements */}
      <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Megaphone size={14} className="primary-text" /> 公司公告栏
          </span>
          {currentUser.role === 'super_admin' ? (
            <button
              type="button"
              className="primary-text"
              style={{ fontSize: '12px', fontWeight: 600 }}
              onClick={() => setPublishingOpen(true)}
            >
              + 发布公告
            </button>
          ) : null}
        </div>

        {announcements.length === 0 ? (
          <div className="muted-text" style={{ fontSize: '12px' }}>暂无公司公告</div>
        ) : (
          announcements.slice(0, 3).map((ann) => (
            <button
              key={ann.id}
              type="button"
              onClick={() => void handleReadAnnouncement(ann)}
              style={{
                width: '100%',
                textAlign: 'left',
                paddingTop: '8px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                {!ann.isRead ? <span className="status-dot" style={{ background: 'var(--primary)' }} /> : null}
                {ann.isPinned ? (
                  <span className="badge badge-primary" style={{ padding: '1px 6px' }}>
                    <Pin size={10} /> 置顶
                  </span>
                ) : (
                  <span className="badge badge-muted" style={{ padding: '1px 6px' }}>
                    {ann.category}
                  </span>
                )}
                <span
                  style={{
                    fontWeight: ann.isRead ? 500 : 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {ann.title}
                </span>
              </div>
              <span className="muted-text tabular-nums" style={{ flexShrink: 0 }}>
                {ann.publishedAt}
              </span>
            </button>
          ))
        )}
      </div>

      {/* Quick Self-Service Bar (All Roles) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span className="muted-text" style={{ fontSize: '12px', fontWeight: 600 }}>快捷办事</span>
        <div className="quick-services-grid">
          {QUICK_SERVICES.map((svc) => (
            <button
              key={svc.cat}
              type="button"
              className="quick-service-tile"
              onClick={() => openRequestModal(svc.cat)}
            >
              <span className="primary-text">{svc.icon}</span>
              <span>{svc.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Role-Specific Metrics */}
      {currentUser.role === 'super_admin' ? (
        <>
          <div className="stat-grid-4">
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('organization', true)}
            >
              <div className="stat-label">在职员工</div>
              <div className="stat-value tabular-nums">{overview.activeEmployees}</div>
            </button>
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('approvals', true)}
            >
              <div className="stat-label">待审批单据</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--warning)' }}>
                {overview.pendingApprovals}
              </div>
            </button>
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('organization', true)}
            >
              <div className="stat-label">试用期中</div>
              <div className="stat-value tabular-nums">{overview.probationEmployees}</div>
            </button>
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('insights', true)}
            >
              <div className="stat-label">出勤率 / 预警</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--success)' }}>
                {overview.attendanceRate.toFixed(0)}%
              </div>
            </button>
          </div>

          {overview.alerts.length > 0 ? (
            <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>智能人事待办提醒</span>
                <span className="muted-text" style={{ fontSize: '12px' }}>点击查看 360° 档案</span>
              </div>
              {overview.alerts.map((al) => (
                <div
                  key={al.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-warning">
                      {al.kind === 'probation' ? '试用期' : '合同预警'}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 600 }}>{al.employeeName}</span>
                    <span className="muted-text" style={{ fontSize: '12px' }}>{al.message}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => openEmployeeProfile(al.employeeId)}
                  >
                    查看档案
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {currentUser.role === 'manager' ? (
        <>
          <div className="stat-grid-3">
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('team', true)}
            >
              <div className="stat-label">{currentUser.deptName}成员</div>
              <div className="stat-value tabular-nums">{overview.teamTotal} 人</div>
            </button>
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('attendance', true)}
            >
              <div className="stat-label">今日在岗</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--success)' }}>
                {overview.teamOnDutyToday} 人
              </div>
            </button>
            <button
              type="button"
              className="stat-tile is-clickable"
              onClick={() => openOrFocusCard('approvals', true)}
            >
              <div className="stat-label">待我审批</div>
              <div className="stat-value tabular-nums" style={{ color: 'var(--warning)' }}>
                {overview.pendingApprovals} 条
              </div>
            </button>
          </div>

          {overview.alerts.length > 0 ? (
            <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>本部门关注提醒</span>
              {overview.alerts.map((al) => (
                <div
                  key={al.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border)',
                    fontSize: '12px'
                  }}
                >
                  <div>
                    <strong>{al.employeeName}</strong> · <span className="muted-text">{al.message}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => openEmployeeProfile(al.employeeId)}
                  >
                    查看
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {currentUser.role === 'employee' ? (
        <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 600 }}>我的假期余额</span>
            <button
              type="button"
              className="primary-text"
              style={{ fontSize: '12px', fontWeight: 600 }}
              onClick={() => openOrFocusCard('attendance')}
            >
              查看考勤日历
            </button>
          </div>
          <div className="stat-grid-3">
            {balances.map((b) => (
              <div
                key={b.id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '8px',
                  textAlign: 'center'
                }}
              >
                <div className="muted-text" style={{ fontSize: '12px' }}>{b.leaveName}</div>
                <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 600, marginTop: '2px' }}>
                  {b.remainingDays.toFixed(1)} 天
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Recent Approvals (Deep-linked) */}
      <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', fontWeight: 600 }}>近期审批动态</span>
          <button
            type="button"
            className="primary-text"
            style={{ fontSize: '12px', fontWeight: 500 }}
            onClick={() => openOrFocusCard('approvals', currentUser.role !== 'employee')}
          >
            进入审批中心
          </button>
        </div>

        {recentApprovals.length === 0 ? (
          <div className="muted-text" style={{ fontSize: '12px' }}>暂无审批记录</div>
        ) : (
          recentApprovals.map((apr) => (
            <button
              key={apr.id}
              type="button"
              onClick={() => {
                setDeepLinkApprovalId(apr.id);
                openOrFocusCard('approvals', currentUser.role !== 'employee');
              }}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                paddingTop: '8px',
                borderTop: '1px solid var(--border)',
                fontSize: '12px'
              }}
            >
              <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {apr.title}
              </span>
              <span
                className={`badge ${
                  apr.status === 'pending'
                    ? 'badge-warning'
                    : apr.status === 'approved'
                    ? 'badge-success'
                    : apr.status === 'withdrawn'
                    ? 'badge-muted'
                    : 'badge-error'
                }`}
              >
                {apr.status === 'pending'
                  ? '待审批'
                  : apr.status === 'approved'
                  ? '已同意'
                  : apr.status === 'withdrawn'
                  ? '已撤回'
                  : '已驳回'}
              </span>
            </button>
          ))
        )}
      </div>

      {/* Announcement Detail Modal */}
      {readingAnn ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="公告详情"
          onClick={() => setReadingAnn(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px'
              }}
            >
              <span className="badge badge-primary">{readingAnn.category}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="关闭"
                onClick={() => setReadingAnn(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 600 }}>{readingAnn.title}</h3>
              <div className="muted-text tabular-nums" style={{ fontSize: '12px' }}>
                发布人：{readingAnn.authorName} · 发布日期：{readingAnn.publishedAt} · {readingAnn.readCount} 人已阅
              </div>
              <p style={{ fontSize: '13px', lineHeight: 1.75, whiteSpace: 'pre-wrap' }}>
                {readingAnn.content}
              </p>
            </div>
            <div
              style={{
                padding: '12px 20px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              {currentUser.role === 'super_admin' ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleDeleteAnnouncement(readingAnn.id)}
                >
                  <Trash2 size={14} /> 删除公告
                </button>
              ) : (
                <span />
              )}
              <button type="button" className="btn btn-primary" onClick={() => setReadingAnn(null)}>
                确认已阅
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Publish Announcement Modal (super_admin) */}
      {publishingOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="发布公司公告"
          onClick={() => setPublishingOpen(false)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <h3 style={{ fontSize: '15px', fontWeight: 600 }}>发布全员公告</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="关闭"
                onClick={() => setPublishingOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateAnnouncement(e)}>
              <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="stat-grid-2">
                  <div>
                    <label className="field-label" htmlFor="ann-title">公告标题</label>
                    <input
                      id="ann-title"
                      className="field-input"
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="输入简洁明确的公告标题"
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ann-cat">分类</label>
                    <select
                      id="ann-cat"
                      className="field-input"
                      value={annCategory}
                      onChange={(e) => setAnnCategory(e.target.value as Announcement['category'])}
                    >
                      <option value="公司通知">公司通知</option>
                      <option value="制度规范">制度规范</option>
                      <option value="节假安排">节假安排</option>
                      <option value="文化活动">文化活动</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="ann-body">正文内容</label>
                  <textarea
                    id="ann-body"
                    rows={4}
                    className="field-input"
                    value={annContent}
                    onChange={(e) => setAnnContent(e.target.value)}
                    placeholder="填写面向全员的通知正文..."
                    required
                  />
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                  />
                  <span>置顶显示在全员工作台公告栏顶部</span>
                </label>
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
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPublishingOpen(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  立即发布
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
