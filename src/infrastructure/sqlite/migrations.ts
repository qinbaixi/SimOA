import type { Database } from 'sql.js';

export const CURRENT_SCHEMA_VERSION = 2;

const MIGRATION_V1_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT,
  manager_id TEXT,
  headcount_budget INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  employee_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  department_id TEXT NOT NULL,
  title TEXT NOT NULL,
  employment_status TEXT NOT NULL CHECK (employment_status IN ('probation', 'regular', 'resigned')),
  hire_date TEXT NOT NULL,
  tenure_text TEXT NOT NULL,
  manager_name TEXT NOT NULL,
  location TEXT NOT NULL,
  base_salary REAL NOT NULL DEFAULT 0,
  contract_warning TEXT,
  attendance_today TEXT NOT NULL DEFAULT '在岗正常',
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('employee', 'manager', 'super_admin')),
  employee_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY,
  theme TEXT NOT NULL DEFAULT 'light',
  accent TEXT NOT NULL DEFAULT 'blue',
  layout_mode TEXT NOT NULL DEFAULT 'single',
  open_cards_json TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS employee_events (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  contract_type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'expiring', 'renewed', 'terminated')),
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  work_date TEXT NOT NULL,
  check_in_time TEXT,
  check_out_time TEXT,
  status TEXT NOT NULL,
  note TEXT NOT NULL,
  UNIQUE(employee_id, work_date),
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS leave_balances (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('annual', 'comp', 'sick')),
  leave_name TEXT NOT NULL,
  year INTEGER NOT NULL,
  total_days REAL NOT NULL,
  used_days REAL NOT NULL DEFAULT 0,
  hint TEXT NOT NULL,
  UNIQUE(employee_id, leave_type, year),
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS approval_templates (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  workflow_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL,
  applicant_id TEXT NOT NULL,
  applicant_dept_id TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  impact_note TEXT NOT NULL,
  leave_type TEXT,
  leave_days REAL,
  start_date TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  created_at TEXT NOT NULL,
  FOREIGN KEY (template_id) REFERENCES approval_templates(id),
  FOREIGN KEY (applicant_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS approval_steps (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  step_order INTEGER NOT NULL,
  approver_name TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('done', 'active', 'pending', 'rejected')),
  comment TEXT NOT NULL DEFAULT '',
  acted_at TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (request_id) REFERENCES approval_requests(id)
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id TEXT PRIMARY KEY,
  year_month TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  headcount INTEGER NOT NULL,
  total_gross REAL NOT NULL,
  total_net REAL NOT NULL,
  published_at TEXT
);

CREATE TABLE IF NOT EXISTS payslips (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  year_month TEXT NOT NULL,
  month_label TEXT NOT NULL,
  pay_date_label TEXT NOT NULL,
  gross_pay REAL NOT NULL,
  deductions REAL NOT NULL,
  tax REAL NOT NULL,
  net_pay REAL NOT NULL,
  earnings_json TEXT NOT NULL,
  deductions_json TEXT NOT NULL,
  UNIQUE(run_id, employee_id),
  FOREIGN KEY (run_id) REFERENCES payroll_runs(id),
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS okr_goals (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  cycle TEXT NOT NULL,
  title TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  key_results_json TEXT NOT NULL,
  FOREIGN KEY (owner_id) REFERENCES employees(id)
);

CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_events_emp ON employee_events(employee_id);
CREATE INDEX IF NOT EXISTS idx_contracts_emp ON contracts(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance_records(employee_id, work_date);
CREATE INDEX IF NOT EXISTS idx_approvals_status ON approval_requests(status);
CREATE INDEX IF NOT EXISTS idx_steps_req ON approval_steps(request_id);
`;

const MIGRATION_V2_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  content TEXT NOT NULL,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  author_name TEXT NOT NULL,
  published_at TEXT NOT NULL,
  read_by_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS salary_adjustments (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  previous_salary REAL NOT NULL,
  new_salary REAL NOT NULL,
  reason TEXT NOT NULL,
  operator_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE IF NOT EXISTS recruitment_candidates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  position TEXT NOT NULL,
  department_id TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('screening', 'interview', 'offer', 'preboarding', 'onboarded')),
  expected_join_date TEXT NOT NULL,
  proposed_salary REAL NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  interviewer TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  target_page TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_salary_emp ON salary_adjustments(employee_id);
CREATE INDEX IF NOT EXISTS idx_candidates_stage ON recruitment_candidates(stage);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);
`;

function upgradeApprovalRequestsConstraint(db: Database): void {
  const ddlRes = db.exec(
    "SELECT sql FROM sqlite_master WHERE type='table' AND name='approval_requests'"
  );
  const ddl = String(ddlRes[0]?.values?.[0]?.[0] ?? '');
  if (!ddl || ddl.includes('withdrawn')) return;

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN TRANSACTION;');
  try {
    db.exec(`
      CREATE TABLE approval_requests_v2 (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL,
        applicant_id TEXT NOT NULL,
        applicant_dept_id TEXT NOT NULL,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        summary_json TEXT NOT NULL,
        impact_note TEXT NOT NULL,
        leave_type TEXT,
        leave_days REAL,
        start_date TEXT,
        status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
        created_at TEXT NOT NULL,
        FOREIGN KEY (template_id) REFERENCES approval_templates(id),
        FOREIGN KEY (applicant_id) REFERENCES employees(id)
      );
      INSERT INTO approval_requests_v2
      SELECT id, template_id, applicant_id, applicant_dept_id, category, title,
             summary_json, impact_note, leave_type, leave_days, start_date, status, created_at
      FROM approval_requests;
      DROP TABLE approval_requests;
      ALTER TABLE approval_requests_v2 RENAME TO approval_requests;
      CREATE INDEX IF NOT EXISTS idx_approvals_status ON approval_requests(status);
    `);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

export function runMigrations(db: Database): void {
  db.exec(MIGRATION_V1_SQL);
  const res = db.exec('SELECT MAX(version) AS v FROM schema_migrations');
  const currentVersion = Number(res[0]?.values?.[0]?.[0] ?? 0);

  if (currentVersion < 1) {
    db.run(
      'INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, ?)',
      [1, new Date().toISOString()]
    );
  }

  if (currentVersion < 2) {
    upgradeApprovalRequestsConstraint(db);
    db.exec(MIGRATION_V2_TABLES_SQL);
    db.run(
      'INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, ?)',
      [CURRENT_SCHEMA_VERSION, new Date().toISOString()]
    );
  } else {
    // Ensure additive V2 tables exist even if schema_migrations was already bumped
    db.exec(MIGRATION_V2_TABLES_SQL);
  }
}
