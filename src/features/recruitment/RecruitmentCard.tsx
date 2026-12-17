import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, UserCheck, X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  CandidateStage,
  DepartmentNode,
  RecruitmentCandidate
} from '../../core/types/domain';

const STAGE_META: Record<CandidateStage, { label: string; badge: string; next?: CandidateStage; nextLabel?: string }> = {
  screening: { label: '初筛中', badge: 'badge-muted', next: 'interview', nextLabel: '安排面试' },
  interview: { label: '面试中', badge: 'badge-primary', next: 'offer', nextLabel: '发放 Offer' },
  offer: { label: '已发 Offer', badge: 'badge-warning', next: 'preboarding', nextLabel: '进入待入职' },
  preboarding: { label: '待入职', badge: 'badge-success' },
  onboarded: { label: '已入职', badge: 'badge-muted' }
};

export const RecruitmentCard: React.FC = () => {
  const {
    repos,
    currentUser,
    dataVersion,
    openEmployeeProfile,
    openOrFocusCard,
    notifyDataChanged,
    showToast
  } = useApp();

  const [candidates, setCandidates] = useState<RecruitmentCandidate[]>([]);
  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [stageFilter, setStageFilter] = useState<CandidateStage | 'all'>('all');
  const [addOpen, setAddOpen] = useState(false);

  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const [departmentId, setDepartmentId] = useState('design');
  const [expectedJoinDate, setExpectedJoinDate] = useState('2027-01-10');
  const [proposedSalary, setProposedSalary] = useState('22000');
  const [interviewer, setInterviewer] = useState('');

  useEffect(() => {
    if (!repos || !currentUser || currentUser.role !== 'super_admin') return;
    let active = true;
    void Promise.all([
      repos.recruitment.listCandidates(currentUser),
      repos.organization.getDepartmentTree(currentUser)
    ]).then(([cands, depts]) => {
      if (!active) return;
      setCandidates(cands);
      setDepartments(depts);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  if (!currentUser || currentUser.role !== 'super_admin') return null;

  const filtered = candidates.filter((c) => stageFilter === 'all' || c.stage === stageFilter);

  const handleAdvance = async (cand: RecruitmentCandidate, nextStage: CandidateStage) => {
    if (!repos) return;
    try {
      await repos.recruitment.advanceStage(currentUser, cand.id, nextStage);
      notifyDataChanged(`${cand.name} 已推进至「${STAGE_META[nextStage].label}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleConvert = async (cand: RecruitmentCandidate) => {
    if (!repos) return;
    try {
      const profile = await repos.recruitment.convertToEmployee(currentUser, cand.id, true);
      openOrFocusCard('organization', true);
      openEmployeeProfile(profile.id);
      notifyDataChanged(
        `${profile.name} 已转为正式入职员工，并同步生成劳动合同与登录账号`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '转入职失败', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repos) return;
    try {
      await repos.recruitment.createCandidate(currentUser, {
        name,
        position,
        departmentId,
        expectedJoinDate,
        proposedSalary: Number(proposedSalary) || 18000,
        interviewer
      });
      setName('');
      setPosition('');
      setInterviewer('');
      setAddOpen(false);
      notifyDataChanged('已新增招聘候选人');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新增失败', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          <button
            type="button"
            className={`segmented-item ${stageFilter === 'all' ? 'badge-primary' : 'subtle-box'}`}
            onClick={() => setStageFilter('all')}
          >
            全部 <span className="tabular-nums">{candidates.length}</span>
          </button>
          {(Object.keys(STAGE_META) as CandidateStage[]).map((st) => {
            const count = candidates.filter((c) => c.stage === st).length;
            return (
              <button
                key={st}
                type="button"
                className={`segmented-item ${stageFilter === st ? 'badge-primary' : 'subtle-box'}`}
                onClick={() => setStageFilter(st)}
              >
                {STAGE_META[st].label} <span className="tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
          <Plus size={14} /> 新增候选人
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.length === 0 ? (
          <div className="subtle-box muted-text" style={{ padding: '24px', textAlign: 'center', fontSize: '12px' }}>
            当前阶段暂无候选人
          </div>
        ) : (
          filtered.map((cand) => {
            const meta = STAGE_META[cand.stage];
            return (
              <div
                key={cand.id}
                className="subtle-box"
                style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: '14px' }}>{cand.name}</span>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                    </div>
                    <div className="muted-text" style={{ fontSize: '12px', marginTop: '3px' }}>
                      {cand.position} · {cand.departmentName} · 面试官：{cand.interviewer}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '12px' }} className="tabular-nums">
                    <div style={{ fontWeight: 600 }}>拟定薪资 ¥ {cand.proposedSalary.toLocaleString('zh-CN')}</div>
                    <div className="muted-text">预计到岗：{cand.expectedJoinDate}</div>
                  </div>
                </div>

                <div className="muted-text" style={{ fontSize: '12px' }}>{cand.notes}</div>

                {cand.stage !== 'onboarded' ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                    {meta.next ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                        onClick={() => void handleAdvance(cand, meta.next!)}
                      >
                        {meta.nextLabel} <ArrowRight size={13} />
                      </button>
                    ) : null}
                    {cand.stage === 'offer' || cand.stage === 'preboarding' ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ padding: '5px 12px', fontSize: '12px' }}
                        onClick={() => void handleConvert(cand)}
                      >
                        <UserCheck size={13} /> 一键办理入职建档
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {addOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="新增候选人"
          onClick={() => setAddOpen(false)}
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
              <h3 style={{ fontSize: '15px', fontWeight: 600 }}>录入招聘候选人</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="关闭"
                onClick={() => setAddOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreate(e)}>
              <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="stat-grid-2">
                  <div>
                    <label className="field-label" htmlFor="cand-name">候选人姓名</label>
                    <input
                      id="cand-name"
                      className="field-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="例如：宋知夏"
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="cand-pos">应聘职位</label>
                    <input
                      id="cand-pos"
                      className="field-input"
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      placeholder="例如：数据分析师"
                      required
                    />
                  </div>
                </div>
                <div className="stat-grid-2">
                  <div>
                    <label className="field-label" htmlFor="cand-dept">用人部门</label>
                    <select
                      id="cand-dept"
                      className="field-input"
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="cand-sal">拟定月薪（元）</label>
                    <input
                      id="cand-sal"
                      type="number"
                      className="field-input tabular-nums"
                      value={proposedSalary}
                      onChange={(e) => setProposedSalary(e.target.value)}
                    />
                  </div>
                </div>
                <div className="stat-grid-2">
                  <div>
                    <label className="field-label" htmlFor="cand-date">预计入职日期</label>
                    <input
                      id="cand-date"
                      type="date"
                      className="field-input tabular-nums"
                      value={expectedJoinDate}
                      onChange={(e) => setExpectedJoinDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="cand-int">面试负责人</label>
                    <input
                      id="cand-int"
                      className="field-input"
                      value={interviewer}
                      onChange={(e) => setInterviewer(e.target.value)}
                      placeholder="例如：陆深"
                    />
                  </div>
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
                <button type="button" className="btn btn-secondary" onClick={() => setAddOpen(false)}>
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存候选人
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
