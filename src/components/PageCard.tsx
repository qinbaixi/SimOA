import React from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { PageDefinition } from '../core/permissions';
import { RoleType } from '../core/types/domain';
import { PageIcon } from './PageIcon';

interface PageCardProps {
  definition: PageDefinition;
  role: RoleType;
  index: number;
  totalOpen: number;
  isFocused: boolean;
  isHighlighted: boolean;
  isMultiScroll: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onToggleFocus: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

export const PageCard: React.FC<PageCardProps> = ({
  definition,
  role,
  index,
  totalOpen,
  isFocused,
  isHighlighted,
  isMultiScroll,
  onMoveLeft,
  onMoveRight,
  onToggleFocus,
  onClose,
  children
}) => {
  const scopeText = definition.scopeByRole[role];

  return (
    <article
      className={`page-card ${isHighlighted ? 'is-highlighted' : ''}`}
      data-card-id={definition.id}
    >
      <div className="page-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span className="primary-text" style={{ display: 'inline-flex' }}>
            <PageIcon name={definition.icon} size={16} />
          </span>
          <h2 style={{ fontSize: '14px', fontWeight: 600 }}>{definition.label}</h2>
          {scopeText ? <span className="badge badge-muted">{scopeText}</span> : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {!isFocused && totalOpen > 1 ? (
            <>
              <button
                type="button"
                className="icon-btn"
                title="左移卡片"
                aria-label="左移卡片"
                disabled={index === 0}
                onClick={onMoveLeft}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="右移卡片"
                aria-label="右移卡片"
                disabled={index === totalOpen - 1}
                onClick={onMoveRight}
              >
                <ChevronRight size={14} />
              </button>
            </>
          ) : null}

          <button
            type="button"
            className="icon-btn"
            title={isFocused ? '还原多卡视图' : '放大单卡专注'}
            aria-label={isFocused ? '还原多卡视图' : '放大单卡专注'}
            onClick={onToggleFocus}
          >
            {isFocused ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            title="关闭此卡片"
            aria-label="关闭此卡片"
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className={`page-card-body ${isMultiScroll ? 'is-multi-scroll' : ''}`}>{children}</div>
    </article>
  );
};
