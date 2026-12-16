export type RoleType = 'employee' | 'manager' | 'super_admin';
export type ThemeId = 'light' | 'warm' | 'dark';
export type AccentId = 'blue' | 'teal' | 'amber';
export type LayoutMode = 'single' | 'split' | 'grid';

export type PageId =
  | 'workbench'
  | 'team'
  | 'organization'
  | 'attendance'
  | 'approvals'
  | 'payroll'
  | 'admin'
  | 'design-system';

export type EmploymentStatus = 'probation' | 'regular' | 'resigned';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type ApprovalCategory = '请假申请' | '试用期转正' | '加班申请' | '部门调岗';
export type LeaveType = 'annual' | 'comp' | 'sick';

export interface ActorContext {
  userId: string;
  employeeId: string;
  role: RoleType;
  departmentId: string;
  displayName: string;
}

export interface SessionUser extends ActorContext {
  username: string;
  title: string;
  deptName: string;
  avatar: string;
  roleLabel: string;
}

export interface UserPreferences {
  userId: string;
  theme: ThemeId;
  accent: AccentId;
  layoutMode: LayoutMode;
  openCards: PageId[];
}

export interface UserAccountSummary {
  id: string;
  username: string;
  name: string;
  role: RoleType;
  departmentId: string;
  deptName: string;
  status: 'active' | 'disabled';
  employeeId: string;
}

export interface DemoAccountCard {
  username: string;
  passwordHint: string;
  name: string;
  avatar: string;
  role: RoleType;
  roleLabel: string;
  deptName: string;
  title: string;
  summary: string;
  pageCount: number;
}

export interface DepartmentNode {
  id: string;
  name: string;
  parentId: string | null;
  managerId: string | null;
  headcountBudget: number;
  activeCount: number;
}

export interface CreateDepartmentDto {
  name: string;
  parentId: string | null;
  headcountBudget?: number;
}

export interface UpdateDepartmentDto {
  name?: string;
  parentId?: string | null;
  headcountBudget?: number;
}

export interface EmployeeSummary {
  id: string;
  employeeNo: string;
  name: string;
  avatar: string;
  email: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  title: string;
  employmentStatus: EmploymentStatus;
  hireDate: string;
  tenureText: string;
  managerName: string;
  location: string;
  baseSalary: number;
  contractEndDate: string | null;
  contractWarning: string | null;
  annualRemaining: number;
  attendanceToday: string;
}

export interface EmployeeEvent {
  id: string;
  employeeId: string;
  eventType: string;
  effectiveDate: string;
  title: string;
  summary: string;
  createdAt: string;
}

export interface ContractRecord {
  id: string;
  employeeId: string;
  contractType: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'expiring' | 'renewed' | 'terminated';
}

export interface EmployeeProfile360 extends EmployeeSummary {
  events: EmployeeEvent[];
  contracts: ContractRecord[];
}

export interface OnboardEmployeeDto {
  name: string;
  departmentId: string;
  title: string;
  hireDate: string;
  employmentStatus?: EmploymentStatus;
  location?: string;
  phone?: string;
  email?: string;
  baseSalary?: number;
  contractYears?: number;
}

export interface UpdateEmployeeDto {
  title?: string;
  phone?: string;
  email?: string;
  location?: string;
  baseSalary?: number;
}

export interface LifecycleEventDto {
  eventType: 'regularize' | 'transfer' | 'resign' | 'renew_contract';
  effectiveDate: string;
  targetDepartmentId?: string;
  newTitle?: string;
  note?: string;
}

export interface ContractDto {
  contractType: string;
  startDate: string;
  endDate: string;
}

export interface EmployeeQuery {
  departmentId?: string;
  status?: EmploymentStatus | 'all';
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  workDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  status: 'normal' | 'late' | 'leave' | 'weekend' | 'today' | 'future';
  note: string;
}

export interface AttendanceDay {
  day: number;
  workDate: string;
  status: 'normal' | 'late' | 'leave' | 'weekend' | 'today' | 'future';
  checkInTime: string | null;
  checkOutTime: string | null;
  label: string;
}

export interface LeaveBalance {
  id: string;
  employeeId: string;
  leaveType: LeaveType;
  leaveName: string;
  year: number;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  hint: string;
}

export interface DepartmentAttendanceSummary {
  departmentId: string;
  departmentName: string;
  headcount: number;
  onDutyToday: number;
  leaveDaysMonth: number;
  lateCountMonth: number;
  attendanceRate: number;
}

export interface ApprovalStep {
  id: string;
  stepOrder: number;
  approverName: string;
  decision: 'done' | 'active' | 'pending' | 'rejected';
  comment: string;
  actedAt: string;
}

export interface ApprovalSummaryField {
  label: string;
  value: string;
}

export interface ApprovalRequestDetail {
  id: string;
  category: ApprovalCategory;
  title: string;
  applicantId: string;
  applicantName: string;
  applicantDeptId: string;
  applicantDeptName: string;
  status: ApprovalStatus;
  createdAt: string;
  summary: ApprovalSummaryField[];
  impactNote: string;
  leaveType?: LeaveType;
  leaveDays?: number;
  startDate?: string;
  steps: ApprovalStep[];
}

export interface SubmitApprovalDto {
  category: '请假申请' | '加班申请';
  leaveType?: LeaveType;
  startDate: string;
  days: number;
  reason: string;
  handover?: string;
}

export interface PayrollRun {
  id: string;
  yearMonth: string;
  status: 'draft' | 'published';
  headcount: number;
  totalGross: number;
  totalNet: number;
  publishedAt: string | null;
}

export interface PayrollLineItem {
  name: string;
  amount: number;
}

export interface PayslipDetail {
  id: string;
  runId: string;
  yearMonth: string;
  monthLabel: string;
  payDateLabel: string;
  employeeId: string;
  grossPay: number;
  deductions: number;
  tax: number;
  netPay: number;
  earningsBreakdown: PayrollLineItem[];
  deductionsBreakdown: PayrollLineItem[];
}

export interface KeyResult {
  id: string;
  text: string;
  progress: number;
}

export interface OkrGoal {
  id: string;
  ownerId: string;
  ownerName: string;
  cycle: string;
  title: string;
  progress: number;
  keyResults: KeyResult[];
}

export interface DashboardAlert {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentName: string;
  kind: 'probation' | 'contract';
  message: string;
}

export interface DashboardOverview {
  role: RoleType;
  activeEmployees: number;
  regularEmployees: number;
  probationEmployees: number;
  newHiresThisMonth: number;
  pendingApprovals: number;
  contractWarningsCount: number;
  teamTotal: number;
  teamOnDutyToday: number;
  attendanceRate: number;
  alerts: DashboardAlert[];
}

export interface DatabaseStatus {
  engine: string;
  persistence: string;
  dbSizeBytes: number;
  totalTables: number;
  employeeCount: number;
  approvalCount: number;
  lastSavedAt: string | null;
}

export class PermissionDeniedError extends Error {
  constructor(message = '当前账号权限不足，无法执行此操作') {
    super(message);
    this.name = 'PermissionDeniedError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(message = '请求的记录不存在') {
    super(message);
    this.name = 'NotFoundError';
  }
}
