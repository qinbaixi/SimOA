import React, { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { EmployeeProfile360 } from '../../core/types/domain';

export const CertificatePreviewModal: React.FC = () => {
  const { repos, currentUser, certificatePreview, setCertificatePreview } = useApp();
  const [empProfile, setEmpProfile] = useState<EmployeeProfile360 | null>(null);

  useEffect(() => {
    if (!repos || !currentUser || !certificatePreview) return;
    let active = true;
    void repos.employees
      .getEmployeeProfile(currentUser, certificatePreview.applicantId)
      .then((p) => {
        if (active) setEmpProfile(p);
      })
      .catch(() => {
        if (active) setEmpProfile(null);
      });
    return () => {
      active = false;
    };
  }, [repos, currentUser, certificatePreview]);

  if (!certificatePreview) return null;

  const certType =
    certificatePreview.summary.find((s) => s.label === '证明类型')?.value ?? '在职证明';
  const purpose =
    certificatePreview.summary.find((s) => s.label === '办理用途')?.value ?? '个人事务办理';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="电子证明打印预览"
      onClick={() => setCertificatePreview(null)}
    >
      <div className="modal-panel" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
        <div
          className="no-print"
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <span style={{ fontSize: '15px', fontWeight: 600 }}>电子证明预览（已核准用印）</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={14} /> 打印 / 保存 PDF
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="关闭预览"
              onClick={() => setCertificatePreview(null)}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="certificate-sheet">
          <h2 style={{ textAlign: 'center', fontSize: '20px', letterSpacing: '4px', marginBottom: '22px' }}>
            {certType}
          </h2>

          <p style={{ lineHeight: 2, fontSize: '14px' }}>
            兹证明 <strong>{certificatePreview.applicantName}</strong>（员工工号：
            <span className="tabular-nums">{empProfile?.employeeNo ?? 'EMP-1008'}</span>
            ），自 <span className="tabular-nums">{empProfile?.hireDate ?? '2024-03-18'}</span> 起至今就职于我司{' '}
            <strong>{certificatePreview.applicantDeptName}</strong>，现任{' '}
            <strong>{empProfile?.title ?? '正式员工'}</strong> 一职，目前处于在职状态。
          </p>

          {certType.includes('收入') && empProfile ? (
            <p style={{ lineHeight: 2, fontSize: '14px', marginTop: '12px' }}>
              其目前月度固定基本薪资为人民币{' '}
              <strong className="tabular-nums">¥ {empProfile.baseSalary.toLocaleString('zh-CN')}</strong>{' '}
              元（税前），薪酬发放正常稳定。
            </p>
          ) : null}

          <p style={{ lineHeight: 2, fontSize: '14px', marginTop: '12px' }}>
            本证明仅限用于「{purpose}」，不作其他经济或担保用途。特此证明。
          </p>

          <div
            style={{
              marginTop: '36px',
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              position: 'relative'
            }}
          >
            <div style={{ textAlign: 'right', lineHeight: 1.8, fontSize: '13px', position: 'relative', zIndex: 1 }}>
              <div>SimOA 组织运营管理中心</div>
              <div className="tabular-nums">2026年12月16日</div>
            </div>
            <svg
              width="96"
              height="96"
              viewBox="0 0 100 100"
              style={{
                position: 'absolute',
                right: '10px',
                top: '-24px',
                opacity: 0.72,
                color: '#DC2626'
              }}
            >
              <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="3" />
              <circle cx="50" cy="50" r="37" fill="none" stroke="currentColor" strokeWidth="1" />
              <text
                x="50"
                y="45"
                textAnchor="middle"
                fill="currentColor"
                fontSize="12"
                fontWeight="700"
              >
                SIMOA
              </text>
              <text x="50" y="62" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="600">
                人事用印
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
