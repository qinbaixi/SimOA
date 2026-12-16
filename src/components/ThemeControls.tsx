import React from 'react';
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

export const ThemeControls: React.FC = () => {
  const { theme, accent, setTheme, setAccent } = useApp();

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
