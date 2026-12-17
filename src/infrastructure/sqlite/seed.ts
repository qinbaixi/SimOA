import type { Database } from 'sql.js';

export function seedDemoData(db: Database): void {
  const countRes = db.exec('SELECT COUNT(*) FROM users');
  const existingUsers = Number(countRes[0]?.values?.[0]?.[0] ?? 0);
  if (existingUsers > 0) return;

  const departments: Array<[string, string, string | null, string | null, number]> = [
    ['rd', '研发中心', null, 'emp-4', 58],
    ['rd-fe', '前端与体验组', 'rd', 'emp-4', 20],
    ['rd-be', '后端与数据组', 'rd', 'emp-4', 26],
    ['design', '产品设计', null, 'emp-1', 24],
    ['growth', '市场增长', null, 'emp-7', 28],
    ['ops', '职能运营', null, 'emp-0', 22]
  ];
  for (const row of departments) {
    db.run(
      'INSERT INTO departments (id, name, parent_id, manager_id, headcount_budget) VALUES (?, ?, ?, ?, ?)',
      row
    );
  }

  const employees: Array<[
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    number,
    string | null,
    string
  ]> = [
    [
      'emp-0',
      'EMP-1001',
      '陈序',
      '陈',
      'xu.chen@simoa.work',
      '139-0011-1001',
      'ops',
      '组织运营总监',
      'regular',
      '2021-06-01',
      '5 年 6 个月',
      '董事会',
      '上海 · 静安职场',
      36000,
      null,
      '在岗正常'
    ],
    [
      'emp-7',
      'EMP-1005',
      '沈若琳',
      '沈',
      'ruolin.shen@simoa.work',
      '138-2001-1005',
      'growth',
      '市场增长部负责人',
      'regular',
      '2022-03-14',
      '4 年 9 个月',
      '陈序',
      '北京 · 朝阳职场',
      32000,
      null,
      '在岗正常'
    ],
    [
      'emp-1',
      'EMP-1008',
      '林知微',
      '林',
      'zhiwei.lin@simoa.work',
      '138-0013-8201',
      'design',
      '高级产品设计师',
      'regular',
      '2024-03-18',
      '2 年 9 个月',
      '陈序',
      '上海 · 静安职场',
      22000,
      null,
      '在岗正常'
    ],
    [
      'emp-2',
      'EMP-1042',
      '张明远',
      '张',
      'mingyuan.zhang@simoa.work',
      '139-1742-6610',
      'rd-fe',
      '前端开发工程师',
      'probation',
      '2026-09-21',
      '3 个月',
      '陆深',
      '上海 · 静安职场',
      21000,
      '试用期将于 12 月 21 日到期',
      '在岗正常'
    ],
    [
      'emp-3',
      'EMP-0965',
      '苏晏清',
      '苏',
      'yanqing.su@simoa.work',
      '136-8112-4098',
      'growth',
      '品牌内容经理',
      'regular',
      '2023-12-28',
      '3 年 0 个月',
      '沈若琳',
      '北京 · 朝阳职场',
      19000,
      '劳动合同 11 天后到期，建议尽快续签',
      '年假休假中'
    ],
    [
      'emp-4',
      'EMP-1019',
      '陆深',
      '陆',
      'shen.lu@simoa.work',
      '137-0199-3302',
      'rd-be',
      '研发架构师',
      'regular',
      '2022-07-04',
      '4 年 5 个月',
      '陈序',
      '上海 · 静安职场',
      34000,
      null,
      '在岗正常'
    ],
    [
      'emp-5',
      'EMP-1051',
      '许嘉禾',
      '许',
      'jiahe.xu@simoa.work',
      '135-6421-8854',
      'ops',
      'HRBP 专员',
      'regular',
      '2025-01-06',
      '1 年 11 个月',
      '陈序',
      '上海 · 静安职场',
      17000,
      null,
      '在岗正常'
    ],
    [
      'emp-6',
      'EMP-1058',
      '唐骁',
      '唐',
      'xiao.tang@simoa.work',
      '186-1029-4421',
      'growth',
      '客户成功顾问',
      'probation',
      '2026-10-12',
      '2 个月',
      '沈若琳',
      '北京 · 朝阳职场',
      16000,
      '合同 26 天后到期，建议核查签署记录',
      '在岗正常'
    ],
    [
      'emp-8',
      'EMP-1061',
      '周予安',
      '周',
      'yuan.zhou@simoa.work',
      '138-1190-5572',
      'growth',
      '渠道增长专员',
      'regular',
      '2025-05-19',
      '1 年 7 个月',
      '沈若琳',
      '北京 · 朝阳职场',
      18000,
      null,
      '在岗正常'
    ],
    [
      'emp-9',
      'EMP-1033',
      '陆瑶',
      '瑶',
      'yao.lu@simoa.work',
      '138-4490-7712',
      'design',
      '交互设计师',
      'regular',
      '2024-08-12',
      '2 年 4 个月',
      '陈序',
      '上海 · 静安职场',
      20000,
      null,
      '年假休假中'
    ],
    [
      'emp-10',
      'EMP-1047',
      '江屿',
      '江',
      'yu.jiang@simoa.work',
      '139-7781-0092',
      'rd-fe',
      '高级前端工程师',
      'regular',
      '2023-09-04',
      '3 年 3 个月',
      '陆深',
      '上海 · 静安职场',
      26000,
      null,
      '在岗正常'
    ]
  ];
  for (const row of employees) {
    db.run(
      `INSERT INTO employees (
        id, employee_no, name, avatar, email, phone, department_id, title,
        employment_status, hire_date, tenure_text, manager_name, location,
        base_salary, contract_warning, attendance_today
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      row
    );
  }

  const users: Array<[string, string, string, string, string, string]> = [
    ['u1', 'admin', '123456', 'super_admin', 'emp-0', 'active'],
    ['u2', 'manager', '123456', 'manager', 'emp-7', 'active'],
    ['u3', 'employee', '123456', 'employee', 'emp-1', 'active'],
    ['u4', 'lushen', '123456', 'manager', 'emp-4', 'active'],
    ['u5', 'mingyuan', '123456', 'employee', 'emp-2', 'active']
  ];
  for (const row of users) {
    db.run(
      'INSERT INTO users (id, username, password_hash, role, employee_id, status) VALUES (?, ?, ?, ?, ?, ?)',
      row
    );
  }

  const prefs: Array<[string, string, string, string, string]> = [
    ['u1', 'light', 'blue', 'split', JSON.stringify(['approvals', 'organization'])],
    ['u2', 'light', 'blue', 'split', JSON.stringify(['workbench', 'approvals'])],
    ['u3', 'light', 'blue', 'single', JSON.stringify(['workbench'])],
    ['u4', 'light', 'blue', 'split', JSON.stringify(['workbench', 'approvals'])],
    ['u5', 'light', 'blue', 'single', JSON.stringify(['workbench'])]
  ];
  for (const row of prefs) {
    db.run(
      'INSERT INTO user_preferences (user_id, theme, accent, layout_mode, open_cards_json) VALUES (?, ?, ?, ?, ?)',
      row
    );
  }

  const events: Array<[string, string, string, string, string, string, string]> = [
    ['ev-1', 'emp-1', 'promote', '2025-09-01', '年度晋升 · 高级产品设计师', '由 P5 晋升至 P6，负责核心工作台体验升级', '2025-09-01'],
    ['ev-2', 'emp-1', 'regularize', '2024-06-18', '试用期转正', '试用期考核等级 A，按期正式转正', '2024-06-18'],
    ['ev-3', 'emp-1', 'onboard', '2024-03-18', '入职建档', '加入产品设计部，签署首期 3 年劳动合同', '2024-03-18'],
    ['ev-4', 'emp-2', 'review', '2026-12-10', '发起试用期转正评估', '已完成转正述职材料提交，待审批确认', '2026-12-10'],
    ['ev-5', 'emp-2', 'onboard', '2026-09-21', '入职建档', '加入研发中心前端与体验组，导师陆深', '2026-09-21'],
    ['ev-6', 'emp-3', 'transfer', '2025-04-10', '部门调岗', '由运营支持组调入市场增长部担任品牌内容经理', '2025-04-10'],
    ['ev-7', 'emp-3', 'onboard', '2023-12-28', '入职建档', '加入 SimOA 北京团队', '2023-12-28'],
    ['ev-8', 'emp-4', 'renew_contract', '2025-07-04', '合同续签', '变更为无固定期限劳动合同', '2025-07-04'],
    ['ev-9', 'emp-4', 'onboard', '2022-07-04', '入职建档', '核心研发成员加入', '2022-07-04'],
    ['ev-10', 'emp-6', 'onboard', '2026-10-12', '入职建档', '加入市场增长客户成功团队', '2026-10-12'],
    ['ev-11', 'emp-0', 'onboard', '2021-06-01', '入职建档', '负责全公司组织运营与数字化建设', '2021-06-01'],
    ['ev-12', 'emp-7', 'onboard', '2022-03-14', '入职建档', '负责市场增长与品牌团队建设', '2022-03-14']
  ];
  for (const row of events) {
    db.run(
      'INSERT INTO employee_events (id, employee_id, event_type, effective_date, title, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      row
    );
  }

  const contracts: Array<[string, string, string, string, string, string]> = [
    ['ct-0', 'emp-0', '无固定期限劳动合同', '2021-06-01', '长期有效', 'active'],
    ['ct-1', 'emp-1', '固定期限劳动合同（3年）', '2024-03-18', '2027-03-17', 'active'],
    ['ct-2', 'emp-2', '固定期限劳动合同（3年）', '2026-09-21', '2029-09-20', 'active'],
    ['ct-3', 'emp-3', '固定期限劳动合同（3年）', '2023-12-28', '2026-12-27', 'expiring'],
    ['ct-4', 'emp-4', '无固定期限劳动合同', '2025-07-04', '长期有效', 'active'],
    ['ct-5', 'emp-5', '固定期限劳动合同（3年）', '2025-01-06', '2028-01-05', 'active'],
    ['ct-6', 'emp-6', '固定期限劳动合同（3年）', '2026-10-12', '2027-01-11', 'expiring'],
    ['ct-7', 'emp-7', '固定期限劳动合同（5年）', '2022-03-14', '2027-03-13', 'active'],
    ['ct-8', 'emp-8', '固定期限劳动合同（3年）', '2025-05-19', '2028-05-18', 'active'],
    ['ct-9', 'emp-9', '固定期限劳动合同（3年）', '2024-08-12', '2027-08-11', 'active'],
    ['ct-10', 'emp-10', '固定期限劳动合同（3年）', '2023-09-04', '2026-09-03', 'renewed']
  ];
  for (const row of contracts) {
    db.run(
      'INSERT INTO contracts (id, employee_id, contract_type, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?)',
      row
    );
  }

  for (const emp of employees) {
    const empId = emp[0];
    const annualTotal = empId === 'emp-4' || empId === 'emp-0' ? 12.0 : empId === 'emp-2' || empId === 'emp-6' ? 5.0 : 10.0;
    const annualUsed = empId === 'emp-1' ? 1.5 : empId === 'emp-2' ? 3.0 : empId === 'emp-6' ? 3.5 : 4.0;
    db.run(
      'INSERT INTO leave_balances (id, employee_id, leave_type, leave_name, year, total_days, used_days, hint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [`lb-${empId}-annual`, empId, 'annual', '年假', 2026, annualTotal, annualUsed, '2026 年度剩余可用']
    );
    db.run(
      'INSERT INTO leave_balances (id, employee_id, leave_type, leave_name, year, total_days, used_days, hint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [`lb-${empId}-comp`, empId, 'comp', '调休假', 2026, 4.0, 2.0, '来自周末加班换休']
    );
    db.run(
      'INSERT INTO leave_balances (id, employee_id, leave_type, leave_name, year, total_days, used_days, hint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [`lb-${empId}-sick`, empId, 'sick', '带薪病假', 2026, 5.0, 0.0, '需附二级以上医院证明']
    );
  }

  const sampleDays: Array<[number, string | null, string | null, string, string]> = [
    [1, '09:22', '18:35', 'normal', '正常出勤'],
    [2, '09:18', '18:42', 'normal', '正常出勤'],
    [3, '09:29', '18:31', 'normal', '正常出勤'],
    [4, '09:15', '19:10', 'normal', '正常出勤'],
    [5, null, null, 'weekend', '周末休息'],
    [6, null, null, 'weekend', '周末休息'],
    [7, '09:26', '18:38', 'normal', '正常出勤'],
    [8, '09:41', '18:55', 'late', '迟到 11 分钟（可点击下方申请补卡说明）'],
    [9, '09:14', '18:36', 'normal', '正常出勤'],
    [10, '09:20', '18:44', 'normal', '正常出勤'],
    [11, '09:19', '12:05', 'leave', '下午调休假 0.5 天'],
    [12, null, null, 'weekend', '周末休息'],
    [13, null, null, 'weekend', '周末（申报加班 4h）'],
    [14, '09:24', '18:40', 'normal', '正常出勤'],
    [15, '09:17', '18:51', 'normal', '正常出勤']
  ];
  for (const empId of ['emp-0', 'emp-1', 'emp-7']) {
    for (const [day, checkIn, checkOut, status, note] of sampleDays) {
      const workDate = `2026-12-${String(day).padStart(2, '0')}`;
      db.run(
        'INSERT INTO attendance_records (id, employee_id, work_date, check_in_time, check_out_time, status, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [`att-${empId}-${day}`, empId, workDate, checkIn, checkOut, status, note]
      );
    }
  }

  const templates: Array<[string, string, string, string]> = [
    ['tpl-leave', '请假申请', '通用请假审批', JSON.stringify(['部门主管审批', '考勤归档'])],
    ['tpl-probation', '试用期转正', '员工试用期转正审批', JSON.stringify(['部门主管评估', '管理员归档'])],
    ['tpl-overtime', '加班申请', '加班换休审批', JSON.stringify(['部门主管审批'])]
  ];
  for (const row of templates) {
    db.run(
      'INSERT INTO approval_templates (id, category, name, workflow_json) VALUES (?, ?, ?, ?)',
      row
    );
  }

  const requests: Array<[
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string | null,
    number | null,
    string | null,
    string,
    string
  ]> = [
    [
      'apr-101',
      'tpl-probation',
      'emp-2',
      'rd-fe',
      '试用期转正',
      '张明远 试用期转正审批',
      JSON.stringify([
        { label: '入职日期', value: '2026-09-21' },
        { label: '拟转正日期', value: '2026-12-21' },
        { label: '试用期自评', value: '完成 3 个核心前端模块重构，线上零重大故障' },
        { label: '建议评级', value: 'A（优秀）' }
      ]),
      '审批通过后，右侧「组织与员工」卡片将实时把张明远的状态更新为「正式」，并写入成长时间轴。',
      null,
      null,
      null,
      'pending',
      '昨天 16:15'
    ],
    [
      'apr-102',
      'tpl-leave',
      'emp-6',
      'growth',
      '请假申请',
      '唐骁 申请调休假 1.0 天',
      JSON.stringify([
        { label: '假期类型', value: '调休假' },
        { label: '休假时间', value: '2026-12-18（周五 全天）' },
        { label: '申请时长', value: '1.0 天' },
        { label: '工作交接', value: '周予安（客户回访表已同步）' }
      ]),
      '审批通过后，将自动扣减唐骁调休假 1.0 天并同步至部门考勤看板。',
      'comp',
      1.0,
      '2026-12-18',
      'pending',
      '今天 09:42'
    ],
    [
      'apr-103',
      'tpl-overtime',
      'emp-1',
      'design',
      '加班申请',
      '林知微 申请周末加班换休 4 小时',
      JSON.stringify([
        { label: '加班日期', value: '2026-12-13（周日）' },
        { label: '时长与方式', value: '4.0 小时 · 转为调休假（+0.5 天）' },
        { label: '工作内容', value: '设计系统组件库终版验收与标注' }
      ]),
      '审批通过后，林知微的调休假余额将自动增加 0.5 天。',
      'comp',
      0.5,
      '2026-12-13',
      'pending',
      '12-14 19:20'
    ],
    [
      'apr-104',
      'tpl-leave',
      'emp-1',
      'design',
      '请假申请',
      '林知微 申请调休假 0.5 天',
      JSON.stringify([
        { label: '假期类型', value: '调休假' },
        { label: '休假时间', value: '2026-12-11（周五 下午）' },
        { label: '申请时长', value: '0.5 天' },
        { label: '请假事由', value: '办理个人银行事务' }
      ]),
      '已完成处理，已扣减调休假 0.5 天。',
      'comp',
      0.5,
      '2026-12-11',
      'approved',
      '12-08 11:05'
    ]
  ];
  for (const row of requests) {
    db.run(
      `INSERT INTO approval_requests (
        id, template_id, applicant_id, applicant_dept_id, category, title,
        summary_json, impact_note, leave_type, leave_days, start_date, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      row
    );
  }

  const steps: Array<[string, string, number, string, string, string, string]> = [
    ['st-1', 'apr-101', 1, '张明远 提交述职', 'done', '已附试用期工作总结', '昨天 16:15'],
    ['st-2', 'apr-101', 2, '主管 / 管理员审批', 'active', '待确认', '处理中'],
    ['st-3', 'apr-101', 3, '档案自动归档', 'pending', '自动更新花名册状态', '待流转'],
    ['st-4', 'apr-102', 1, '唐骁 发起申请', 'done', '提交调休申请', '今天 09:42'],
    ['st-5', 'apr-102', 2, '部门主管 沈若琳 审批', 'active', '待确认', '处理中'],
    ['st-6', 'apr-103', 1, '林知微 发起申请', 'done', '已提交加班记录', '12-14 19:20'],
    ['st-7', 'apr-103', 2, '主管 / 管理员审批', 'active', '待审批确认', '处理中'],
    ['st-8', 'apr-104', 1, '林知微 发起申请', 'done', '办理个人银行事务', '12-08 11:05'],
    ['st-9', 'apr-104', 2, '部门主管 同意', 'done', '同意，注意提前同步评审进度', '12-08 11:32']
  ];
  for (const row of steps) {
    db.run(
      'INSERT INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      row
    );
  }

  db.run(
    'INSERT INTO payroll_runs (id, year_month, status, headcount, total_gross, total_net, published_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['run-2026-11', '2026-11', 'published', 11, 294800, 232567.5, '2026-12-05']
  );
  db.run(
    'INSERT INTO payroll_runs (id, year_month, status, headcount, total_gross, total_net, published_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['run-2026-10', '2026-10', 'published', 11, 283800, 223960.0, '2026-11-05']
  );
  db.run(
    'INSERT INTO payroll_runs (id, year_month, status, headcount, total_gross, total_net, published_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['run-2026-12', '2026-12', 'draft', 11, 305800, 241240.0, null]
  );

  for (const emp of employees) {
    const empId = emp[0];
    const base = emp[13];
    const bonus11 = empId === 'emp-1' ? 3000 : Math.round(base * 0.12);
    const allowance = 1800;
    const gross11 = base + allowance + bonus11;
    const social = Math.round(base * 0.105);
    const housing = Math.round(base * 0.12);
    const tax11 = Math.round(Math.max(0, (gross11 - social - housing - 5000 - 1500) * 0.1));
    const net11 = gross11 - social - housing - tax11;

    db.run(
      `INSERT INTO payslips (
        id, run_id, employee_id, year_month, month_label, pay_date_label,
        gross_pay, deductions, tax, net_pay, earnings_json, deductions_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `ps-202611-${empId}`,
        'run-2026-11',
        empId,
        '2026-11',
        '2026年11月',
        '2026-12-05 已发放',
        gross11,
        social + housing,
        tax11,
        net11,
        JSON.stringify([
          { name: '基本工资', amount: base },
          { name: '岗位及餐补津贴', amount: allowance },
          { name: '月度绩效奖金', amount: bonus11 }
        ]),
        JSON.stringify([
          { name: '社保个人部分（养老/医疗/失业）', amount: -social },
          { name: '住房公积金个人缴存', amount: -housing },
          { name: '个人所得税（专项附加扣除后）', amount: -tax11 }
        ])
      ]
    );

    const bonus10 = Math.round(base * 0.1);
    const gross10 = base + allowance + bonus10;
    const tax10 = Math.round(Math.max(0, (gross10 - social - housing - 5000 - 1500) * 0.1));
    const net10 = gross10 - social - housing - tax10;

    db.run(
      `INSERT INTO payslips (
        id, run_id, employee_id, year_month, month_label, pay_date_label,
        gross_pay, deductions, tax, net_pay, earnings_json, deductions_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `ps-202610-${empId}`,
        'run-2026-10',
        empId,
        '2026-10',
        '2026年10月',
        '2026-11-05 已发放',
        gross10,
        social + housing,
        tax10,
        net10,
        JSON.stringify([
          { name: '基本工资', amount: base },
          { name: '岗位及餐补津贴', amount: allowance },
          { name: '月度绩效奖金', amount: bonus10 }
        ]),
        JSON.stringify([
          { name: '社保个人部分（养老/医疗/失业）', amount: -social },
          { name: '住房公积金个人缴存', amount: -housing },
          { name: '个人所得税（专项附加扣除后）', amount: -tax10 }
        ])
      ]
    );
  }

  const okrs: Array<[string, string, string, string, number, string]> = [
    [
      'okr-1',
      'emp-1',
      '2026 Q4',
      'O1：打造「全员零门槛」SimOA 工作区体验并完成核心交付',
      78,
      JSON.stringify([
        { id: 'kr-11', text: 'KR1：完成分级权限工作台与多页面卡片并行架构落地', progress: 90 },
        { id: 'kr-12', text: 'KR2：入职与请假平均操作步骤压减至 3 步以内', progress: 80 },
        { id: 'kr-13', text: 'KR3：内部测试满意度达到 92% 以上', progress: 65 }
      ])
    ],
    [
      'okr-2',
      'emp-1',
      '2026 Q4',
      'O2：沉淀多主题视觉规范，确保日间/暖纸/暗色场景一致性',
      64,
      JSON.stringify([
        { id: 'kr-21', text: 'KR1：完成 3 套主题与强调色变量体系设计', progress: 85 },
        { id: 'kr-22', text: 'KR2：完成本地数据仓储契约接口联调', progress: 43 }
      ])
    ],
    [
      'okr-3',
      'emp-7',
      '2026 Q4',
      'O1：提升市场增长线索转化率并完成华北区新团队组建',
      72,
      JSON.stringify([
        { id: 'kr-31', text: 'KR1：重点行业获客成本下降 18%', progress: 75 },
        { id: 'kr-32', text: 'KR2：完成 2 名客户成功顾问入职与试用期带教', progress: 68 }
      ])
    ],
    [
      'okr-4',
      'emp-0',
      '2026 Q4',
      'O1：实现组织架构、假勤审批与薪酬核算单一数据源闭环',
      85,
      JSON.stringify([
        { id: 'kr-41', text: 'KR1：月度算薪数据人工核对耗时减少 70%', progress: 90 },
        { id: 'kr-42', text: 'KR2：劳动合同到期提前 30 天自动预警覆盖率 100%', progress: 80 }
      ])
    ]
  ];
  for (const row of okrs) {
    db.run(
      'INSERT INTO okr_goals (id, owner_id, cycle, title, progress, key_results_json) VALUES (?, ?, ?, ?, ?, ?)',
      row
    );
  }
}

export function seedV2DemoData(db: Database): void {
  // 1. Extended approval templates & sample approved certificate request
  const extraTemplates: Array<[string, string, string, string]> = [
    ['tpl-makeup', '异常补卡', '考勤异常补卡审批', JSON.stringify(['部门主管审批', '考勤自动修正'])],
    ['tpl-trip', '出差外出', '因公出差/外出申请', JSON.stringify(['部门主管审批'])],
    ['tpl-expense', '费用报销', '日常差旅及办公费用报销', JSON.stringify(['部门主管审批', '财务运营复核'])],
    ['tpl-cert', '人事证明', '在职及收入证明开具', JSON.stringify(['人事行政用印确认'])],
    ['tpl-asset', '用品领用', '办公设备及物资领用', JSON.stringify(['行政资产登记'])]
  ];
  for (const row of extraTemplates) {
    db.run(
      'INSERT OR IGNORE INTO approval_templates (id, category, name, workflow_json) VALUES (?, ?, ?, ?)',
      row
    );
  }

  db.run(
    `INSERT OR IGNORE INTO approval_requests (
      id, template_id, applicant_id, applicant_dept_id, category, title,
      summary_json, impact_note, leave_type, leave_days, start_date, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, 'approved', ?)`,
    [
      'apr-105',
      'tpl-cert',
      'emp-1',
      'design',
      '人事证明',
      '林知微 申请开具《在职证明》',
      JSON.stringify([
        { label: '证明类型', value: '在职证明' },
        { label: '使用日期', value: '2026-12-15' },
        { label: '办理用途', value: '办理个人居住证续签材料' }
      ]),
      '已审批用印，可在详情页点击「查看/打印证明」直接导出电子证明件。',
      '2026-12-15',
      '12-15 10:20'
    ]
  );
  db.run(
    `INSERT OR IGNORE INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at)
     VALUES ('st-10', 'apr-105', 1, '林知微 发起申请', 'done', '办理个人居住证续签材料', '12-15 10:20')`
  );
  db.run(
    `INSERT OR IGNORE INTO approval_steps (id, request_id, step_order, approver_name, decision, comment, acted_at)
     VALUES ('st-11', 'apr-105', 2, '陈序 用印确认', 'done', '已核准生成电子证明', '12-15 10:45')`
  );

  // 2. Announcements
  const annCount = Number(db.exec('SELECT COUNT(*) FROM announcements')[0]?.values?.[0]?.[0] ?? 0);
  if (annCount === 0) {
    const announcements: Array<[string, string, string, string, number, string, string, string]> = [
      [
        'ann-1',
        '关于 2027 年元旦放假及 12 月考勤核对的通知',
        '节假安排',
        '各位同事：根据国家法定节假日安排，2027年1月1日（周五）至1月3日（周日）放假调休共 3 天，1月4日正常上班。请于12月31日前在「假勤管理」核对本月考勤记录，如有忘打卡或迟到情况请及时提交补卡申请。',
        1,
        '陈序 · 组织运营部',
        '2026-12-16',
        JSON.stringify(['u1'])
      ],
      [
        'ann-2',
        '2026 Q4 季度 OKR 自评与进度更新即将开启',
        '公司通知',
        '请全员于12月25日前在「薪酬与绩效 -> 季度 OKR」中完成本季度关键结果进度更新，也可按需新增下季度目标规划，便于主管开展年度复盘沟通。',
        0,
        '陈序 · 组织运营部',
        '2026-12-14',
        JSON.stringify(['u1', 'u2'])
      ],
      [
        'ann-3',
        '新版电子证明自助开具与费用报销上线指引',
        '制度规范',
        '即日起，在职证明、收入证明、异常补卡、出差外出、费用报销及办公用品领用均可通过顶栏「+ 发起申请」或工作台快捷办事入口在线提交。已批准的在职/收入证明支持直接生成带印章预览并打印。',
        0,
        '许嘉禾 · HRBP 团队',
        '2026-12-12',
        JSON.stringify(['u1', 'u3'])
      ]
    ];
    for (const row of announcements) {
      db.run(
        `INSERT INTO announcements (id, title, category, content, is_pinned, author_name, published_at, read_by_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        row
      );
    }
  }

  // 3. Salary Adjustments
  const salCount = Number(db.exec('SELECT COUNT(*) FROM salary_adjustments')[0]?.values?.[0]?.[0] ?? 0);
  if (salCount === 0) {
    const adjustments: Array<[string, string, string, number, number, string, string, string]> = [
      ['sa-1', 'emp-1', '2025-09-01', 19000, 22000, '年度晋升 P6（高级产品设计师）调薪', '陈序', '2025-09-01'],
      ['sa-2', 'emp-1', '2024-06-18', 17500, 19000, '试用期转正定级调整', '陈序', '2024-06-18'],
      ['sa-3', 'emp-4', '2025-07-04', 30000, 34000, '核心架构骨干年度绩效激励调薪', '陈序', '2025-07-04'],
      ['sa-4', 'emp-3', '2025-04-10', 17000, 19000, '调岗担任品牌内容经理岗位定薪', '陈序', '2025-04-10']
    ];
    for (const row of adjustments) {
      db.run(
        `INSERT INTO salary_adjustments (id, employee_id, effective_date, previous_salary, new_salary, reason, operator_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        row
      );
    }
  }

  // 4. Recruitment Candidates
  const candCount = Number(db.exec('SELECT COUNT(*) FROM recruitment_candidates')[0]?.values?.[0]?.[0] ?? 0);
  if (candCount === 0) {
    const candidates: Array<[string, string, string, string, string, string, number, string, string, string, string, string]> = [
      [
        'cand-1',
        '顾星辞',
        '产品运营专员',
        'design',
        'preboarding',
        '2026-12-20',
        18000,
        '138-5510-9021',
        'xingci.gu@example.com',
        '林知微 / 陈序',
        '已完成 Offer 签署与入职信息收集，待正式办理入职建档',
        '2026-12-10'
      ],
      [
        'cand-2',
        '谢明朗',
        '资深前端工程师',
        'rd-fe',
        'offer',
        '2027-01-06',
        29000,
        '139-6620-3318',
        'minglang.xie@example.com',
        '陆深',
        '已发放正式 Offer，等待候选人确认入职体检报告',
        '2026-12-12'
      ],
      [
        'cand-3',
        '程远舟',
        '数据平台工程师',
        'rd-be',
        'interview',
        '2027-01-15',
        31000,
        '137-8842-1190',
        'yuanzhou.cheng@example.com',
        '陆深',
        '二面技术架构评价良好，本周安排 HR 终面沟通',
        '2026-12-14'
      ],
      [
        'cand-4',
        '方知南',
        '商业化增长经理',
        'growth',
        'screening',
        '2027-01-20',
        24000,
        '136-2291-7745',
        'zhinan.fang@example.com',
        '沈若琳',
        '具备 SaaS 客户拓展背景，待预约用人部门初面',
        '2026-12-15'
      ]
    ];
    for (const row of candidates) {
      db.run(
        `INSERT INTO recruitment_candidates (
          id, name, position, department_id, stage, expected_join_date, proposed_salary,
          phone, email, interviewer, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        row
      );
    }
  }

  // 5. Notifications
  const notifCount = Number(db.exec('SELECT COUNT(*) FROM notifications')[0]?.values?.[0]?.[0] ?? 0);
  if (notifCount === 0) {
    const notifications: Array<[string, string, string, string, string, string, number, string]> = [
      ['ntf-1', 'u1', '待审批提醒：张明远试用期转正', '张明远已提交转正述职材料，请及时审批确认。', '审批提醒', 'approvals', 0, '昨天 16:15'],
      ['ntf-2', 'u1', '合同即将到期预警', '市场增长部苏晏清劳动合同将于 11 天后到期，建议发起续签。', '人事预警', 'organization', 0, '今天 09:00'],
      ['ntf-3', 'u2', '团队调休申请待处理', '唐骁申请 2026-12-18 调休假 1.0 天，请确认交接安排。', '审批提醒', 'approvals', 0, '今天 09:42'],
      ['ntf-4', 'u3', '您的《在职证明》已审批通过', '可在「审批中心 -> 已处理」中直接查看并打印电子证明件。', '证明通知', 'approvals', 0, '12-15 10:45']
    ];
    for (const row of notifications) {
      db.run(
        `INSERT INTO notifications (id, user_id, title, body, category, target_page, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        row
      );
    }
  }

  // 6. Audit Logs
  const auditCount = Number(db.exec('SELECT COUNT(*) FROM audit_logs')[0]?.values?.[0]?.[0] ?? 0);
  if (auditCount === 0) {
    const logs: Array<[string, string, string, string, string, string, string]> = [
      ['aud-1', '陈序', 'super_admin', '发放月度工资条', '2026-11 薪酬批次', '完成 11 名在职员工工资核算并释放电子工资条', '2026-12-05 15:00'],
      ['aud-2', '陈序', 'super_admin', '审批人事证明', '林知微（在职证明）', '审核通过并签发个人居住证续签用印证明', '2026-12-15 10:45'],
      ['aud-3', '许嘉禾', 'super_admin', '发布制度公告', '电子证明与报销指引', '向全员推送新自助办事流程公告', '2026-12-12 09:30']
    ];
    for (const row of logs) {
      db.run(
        `INSERT INTO audit_logs (id, actor_name, actor_role, action, target, detail, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        row
      );
    }
  }
}
