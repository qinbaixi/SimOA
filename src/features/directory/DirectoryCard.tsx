import React, { useEffect, useMemo, useState } from 'react';
import { Mail, MapPin, Search } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { ColleagueDirectoryItem } from '../../core/types/domain';

export const DirectoryCard: React.FC = () => {
  const { repos, currentUser, dataVersion } = useApp();
  const [colleagues, setColleagues] = useState<ColleagueDirectoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');

  useEffect(() => {
    if (!repos || !currentUser) return;
    let active = true;
    void repos.employees.listColleagueDirectory(currentUser).then((list) => {
      if (active) setColleagues(list);
    });
    return () => {
      active = false;
    };
  }, [repos, currentUser, dataVersion]);

  const deptNames = useMemo(() => {
    const unique = Array.from(new Set(colleagues.map((c) => c.departmentName)));
    return unique;
  }, [colleagues]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return colleagues.filter((c) => {
      const matchDept = deptFilter === 'all' || c.departmentName === deptFilter;
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.departmentName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q);
      return matchDept && matchSearch;
    });
  }, [colleagues, deptFilter, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ position: 'relative' }}>
        <span
          className="muted-text"
          style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', display: 'inline-flex' }}
        >
          <Search size={14} />
        </span>
        <input
          type="text"
          className="field-input"
          style={{ paddingLeft: '32px' }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索同事姓名、部门、职位或邮箱..."
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        <button
          type="button"
          className={`segmented-item ${deptFilter === 'all' ? 'badge-primary' : 'subtle-box'}`}
          onClick={() => setDeptFilter('all')}
        >
          全部同事 <span className="tabular-nums">{colleagues.length}</span>
        </button>
        {deptNames.map((name) => (
          <button
            key={name}
            type="button"
            className={`segmented-item ${deptFilter === name ? 'badge-primary' : 'subtle-box'}`}
            onClick={() => setDeptFilter(name)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="directory-grid">
        {filtered.map((c) => (
          <div key={c.id} className="subtle-box" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <span className="avatar-circle badge-primary">{c.avatar}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '13px' }}>{c.name}</div>
                  <div className="muted-text" style={{ fontSize: '12px' }}>
                    {c.title} · {c.departmentName}
                  </div>
                </div>
              </div>
              <span
                className={`badge ${
                  c.attendanceToday === '在岗正常' ? 'badge-success' : 'badge-warning'
                }`}
              >
                {c.attendanceToday}
              </span>
            </div>

            <div className="muted-text" style={{ fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={12} /> {c.email}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={12} /> {c.location}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
