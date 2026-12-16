import React from 'react';
import { ThemeControls } from '../../components/ThemeControls';

const SWATCHES = [
  { name: '晨雾白画布', hex: '#F7F8FA', desc: '日间主工作区底色' },
  { name: '温润米纸画布', hex: '#F5F2EB', desc: '长时阅表护眼暖纸底色' },
  { name: '静谧夜空画布', hex: '#0F172A', desc: '低疲劳夜间暗色画布' },
  { name: '澄澈钴蓝', hex: '#2563EB', desc: '默认主品牌强调色' },
  { name: '松烟青绿', hex: '#0F766E', desc: '沉稳自然强调色' },
  { name: '琥珀暖棕', hex: '#B45309', desc: '暖调强调色' }
];

const PRINCIPLES = [
  { title: '1. 登录即分权', desc: '普通员工、部门主管与最高权限管理员严格隔离菜单与接口访问范围。' },
  { title: '2. 多卡并排工作区', desc: '支持单卡专注、双卡并排、多卡平铺 2×2，审批同时可实时对照花名册。' },
  { title: '3. 单一数据源联动', desc: '请假通过自动扣减余额、转正通过自动更新花名册状态并记录时间轴。' },
  { title: '4. 多主题实时持久化', desc: '晨雾白 / 温润米纸 / 静谧夜空与三组强调色均保存在个人 SQLite 偏好中。' },
  { title: '5. 隐私保护优先', desc: '电子工资条默认开启金额遮罩，防止办公环境无意窥屏。' },
  { title: '6. 前后端契约解耦', desc: '所有读写封装于 IDataRepositories 异步接口，后续可直接接入 HTTP 后端。' }
];

export const DesignSystemCard: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        className="subtle-box"
        style={{
          padding: '12px 14px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        <span style={{ fontSize: '12px', fontWeight: 600 }}>实时主题与强调色预览</span>
        <ThemeControls />
      </div>

      <div className="stat-grid-3">
        {SWATCHES.map((s) => (
          <div
            key={s.name}
            className="subtle-box"
            style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}
          >
            <div
              style={{
                height: '38px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                backgroundColor: s.hex
              }}
            />
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600 }}>{s.name}</div>
              <div className="mono muted-text tabular-nums" style={{ fontSize: '12px' }}>
                {s.hex}
              </div>
              <div className="muted-text" style={{ fontSize: '12px', marginTop: '2px' }}>
                {s.desc}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '10px'
        }}
      >
        {PRINCIPLES.map((p) => (
          <div key={p.title} className="subtle-box" style={{ padding: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 600 }}>{p.title}</div>
            <p className="muted-text" style={{ fontSize: '12px', marginTop: '4px', lineHeight: 1.5 }}>
              {p.desc}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
