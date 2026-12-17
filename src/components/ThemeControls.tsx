import React, { useEffect, useRef, useState } from 'react';
import { Palette } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { AccentId, ThemeId } from '../core/types/domain';

const THEMES: Array<{ id: ThemeId; label: string }> = [
  { id: 'light', label: '晨雾白' },
  { id: 'warm', label: '温润米纸' },
  { id: 'dark', label: '静谧夜空' }
];

const ACCENTS: Array<{ id: AccentId; label: string; hex: string }> = [
  { id: 'blue', label: '澄澈钴蓝', hex: '#2563EB' },
  { id: 'teal', label: '松烟青绿', hex: '#0F766E' },
  { id: 'amber', label: '琥珀暖棕', hex: '#B45309' }
];

export const ThemeControls: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { theme, accent, setTheme, setAccent } = useApp();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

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

  const activeThemeLabel = THEMES.find((t) => t.id === theme)?.label ?? '晨雾白';

  if (compact) {
    return (
      <div ref={wrapRef} style={{ position: 'relative' }}>
        <button
          type="button"
          className="btn btn-secondary"
          aria-expanded={open}
          aria-label="外观主题设置"
          onClick={() => setOpen((v) => !v)}
        >
          <Palette size={14} />
          <span className="hide-sm">{activeThemeLabel}</span>
        </button>

        {open ? (
          <div className="popover-panel" role="dialog" aria-label="切换外观主题">
            <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>界面主题</div>
            <div className="segmented" style={{ width: '100%', justifyContent: 'space-between' }}>
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`segmented-item ${theme === item.id ? 'is-active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setTheme(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '12px', fontWeight: 600, margin: '12px 0 8px' }}>品牌强调色</div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {ACCENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="btn btn-secondary"
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    fontSize: '12px',
                    borderColor: accent === item.id ? 'var(--primary)' : 'var(--border)'
                  }}
                  onClick={() => setAccent(item.id)}
                >
                  <span
                    className="status-dot"
                    style={{ width: '10px', height: '10px', backgroundColor: item.hex }}
                  />
                  <span>{item.label.slice(0, 2)}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <div className="segmented" role="group" aria-label="主题切换">
        {THEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`segmented-item ${theme === item.id ? 'is-active' : ''}`}
            onClick={() => setTheme(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        className="segmented"
        role="group"
        aria-label="强调色切换"
        style={{ gap: '6px', padding: '5px 8px' }}
      >
        {ACCENTS.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={`强调色：${item.label}`}
            className={`accent-dot ${accent === item.id ? 'is-active' : ''}`}
            style={{ backgroundColor: item.hex }}
            onClick={() => setAccent(item.id)}
          />
        ))}
      </div>
    </div>
  );
};
