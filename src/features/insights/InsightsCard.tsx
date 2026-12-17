import React, { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { HrInsightsData } from '../../core/types/domain';

export const InsightsCard: React.FC = () => {
  const { repos, currentUser, dataVersion } = useApp();
  const [insights, setInsights] = useState<HrInsightsData | null>(null);

  useEffect(() => {
    if (!repos || !currentUser || currentUser.role !== 'super_admin') return;
    let active = true;
    void repos.analytics.getHrInsights(currentUser).then((data) => {
      if (active) setInsights(data);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser || currentUser.role !== 'super_admin' || !insights) {
    return <div className="muted-text" style={{ fontSize: '12px' }}>正在加载人力洞察数据...</div>;
  }

  const maxPayroll = Math.max(
    1,
    ...insights.departmentHeadcount.map((d) => d.monthlyPayroll)
  );
  const maxApprovalCount = Math.max(
    1,
    ...insights.approvalCategoryStats.map((a) => a.count)
  );

  // SVG Donut calculation for Regular vs Probation
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const regRatio = insights.totalActive > 0 ? insights.regularCount / insights.totalActive : 1;
  const regDash = circumference * regRatio;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="stat-grid-4">
        <div className="stat-tile">
          <div className="stat-label">在职 / 总编制</div>
          <div className="stat-value tabular-nums">
            {insights.totalActive}{' '}
            <span className="muted-text" style={{ fontSize: '12px', fontWeight: 400 }}>
              / {insights.totalBudget}
            </span>
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">编制利用率</div>
          <div className="stat-value tabular-nums primary-text">
            {insights.totalBudget > 0
              ? ((insights.totalActive / insights.totalBudget) * 100).toFixed(1)
              : '0.0'}
            %
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">正式 / 试用</div>
          <div className="stat-value tabular-nums">
            {insights.regularCount} / {insights.probationCount}
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">月度基础薪酬总盘</div>
          <div className="stat-value tabular-nums" style={{ fontSize: '17px' }}>
            ¥ {(insights.monthlyPayrollTotal / 10000).toFixed(1)} 万
          </div>
        </div>
      </div>

      {/* Horizontal Bar Chart: Department Headcount vs Budget */}
      <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', fontWeight: 600 }}>各部门在职人数与编制对比</span>
          <span className="muted-text" style={{ fontSize: '12px' }}>实有人数 / 预算编制</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {insights.departmentHeadcount.map((d) => {
            const pct = d.budget > 0 ? Math.min(100, Math.round((d.activeCount / d.budget) * 100)) : 0;
            return (
              <div key={d.departmentName} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 500 }}>{d.departmentName}</span>
                  <span className="tabular-nums muted-text">
                    {d.activeCount} / {d.budget} 人（{pct}%）
                  </span>
                </div>
                <svg width="100%" height="10" aria-label={`${d.departmentName}编制利用率`}>
                  <rect
                    x="0"
                    y="1"
                    width="100%"
                    height="8"
                    rx="4"
                    fill="var(--surface)"
                    stroke="var(--border)"
                    strokeWidth="1"
                  />
                  <rect
                    x="0"
                    y="1"
                    width={`${Math.max(4, pct)}%`}
                    height="8"
                    rx="4"
                    fill="var(--primary)"
                  />
                </svg>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px'
        }}
      >
        {/* SVG Donut: Workforce Status & City */}
        <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600 }}>用工结构与办公城市分布</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <svg width="92" height="92" viewBox="0 0 92 92" style={{ flexShrink: 0 }}>
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                stroke="var(--warning)"
                strokeWidth="12"
              />
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                stroke="var(--success)"
                strokeWidth="12"
                strokeDasharray={`${regDash} ${circumference}`}
                transform="rotate(-90 46 46)"
              />
              <text
                x="46"
                y="49"
                textAnchor="middle"
                fill="var(--fg)"
                fontSize="14"
                fontWeight="700"
              >
                {insights.totalActive}人
              </text>
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span className="status-dot" style={{ background: 'var(--success)' }} /> 正式员工
                </span>
                <span className="tabular-nums" style={{ fontWeight: 600 }}>{insights.regularCount}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span className="status-dot" style={{ background: 'var(--warning)' }} /> 试用期
                </span>
                <span className="tabular-nums" style={{ fontWeight: 600 }}>{insights.probationCount}</span>
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {insights.locationDistribution.map((loc) => (
                  <span key={loc.location} className="badge badge-muted tabular-nums">
                    {loc.location} {loc.count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* SVG Bars: Approval Category Stats */}
        <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600 }}>流程申请类别统计</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {insights.approvalCategoryStats.map((item) => {
              const w = Math.max(10, Math.round((item.count / maxApprovalCount) * 100));
              return (
                <div key={item.category} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                  <span style={{ width: '76px', flexShrink: 0 }}>{item.category}</span>
                  <div style={{ flex: 1 }}>
                    <svg width="100%" height="8">
                      <rect x="0" y="0" width="100%" height="8" rx="4" fill="var(--surface)" />
                      <rect x="0" y="0" width={`${w}%`} height="8" rx="4" fill="var(--success)" />
                    </svg>
                  </div>
                  <span className="tabular-nums" style={{ width: '24px', textAlign: 'right', fontWeight: 600 }}>
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Department Monthly Base Payroll Distribution */}
      <div className="subtle-box" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 600 }}>各部门月度基础薪酬分布</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          {insights.departmentHeadcount.map((d) => {
            const w = Math.max(6, Math.round((d.monthlyPayroll / maxPayroll) * 100));
            return (
              <div key={d.departmentName} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                <span style={{ width: '96px', flexShrink: 0 }}>{d.departmentName}</span>
                <div style={{ flex: 1 }}>
                  <svg width="100%" height="9">
                    <rect x="0" y="0" width="100%" height="9" rx="4" fill="var(--surface)" />
                    <rect x="0" y="0" width={`${w}%`} height="9" rx="4" fill="var(--primary)" />
                  </svg>
                </div>
                <span className="tabular-nums" style={{ width: '72px', textAlign: 'right', fontWeight: 600 }}>
                  ¥{(d.monthlyPayroll / 1000).toFixed(1)}k
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
