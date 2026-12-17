export type RoleType = 'employee' | 'manager' | 'super_admin';
export type ThemeId = 'light' | 'warm' | 'dark';
export type AccentId = 'blue' | 'teal' | 'amber';
export type LayoutMode = 'single' | 'split' | 'grid';

export type PageId =
  | 'workbench'
  | 'directory'
  | 'team'
  | 'organization'
  | 'recruitment'
  | 'attendance'
  | 'approvals'
  | 'payroll'
  | 'insights'
  | 'admin';

export type EmploymentStatus = 'probation' | 'regular' | 'resigned';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export type ApprovalCategory =
  | '请假申请'
  | '加班申请'
  | '异常补卡'
  | '出差外出'
  | '费用报销'
  | '人事证明'
  | '用品领用'
  | '试用期转正'
  | '部门调岗';

export type LeaveType = 'annual' | 'comp' | 'sick';
export type CandidateStage = 'screening' | 'interview' | 'offer' | 'preboarding' | 'onboarded';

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
  managerName: string | null;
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
  managerId?: string | null;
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

export interface ColleagueDirectoryItem {
  id: string;
  name: string;
  avatar: string;
  departmentId: string;
  departmentName: string;
  title: string;
  location: string;
  email: string;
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

export interface SalaryAdjustment {
  id: string;
  employeeId: string;
  effectiveDate: string;
  previousSalary: number;
  newSalary: number;
  reason: string;
  operatorName: string;
  createdAt: string;
}

export interface AdjustSalaryDto {
  effectiveDate: string;
  newSalary: number;
  reason: string;
}

export interface EmployeeProfile360 extends EmployeeSummary {
  events: EmployeeEvent[];
  contracts: ContractRecord[];
  salaryAdjustments: SalaryAdjustment[];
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
  createLoginAccount?: boolean;
  username?: string;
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
  category:
    | '请假申请'
    | '加班申请'
    | '异常补卡'
    | '出差外出'
    | '费用报销'
    | '人事证明'
    | '用品领用';
  leaveType?: LeaveType;
  startDate: string;
  days?: number;
  hours?: number;
  makeupSlot?: '上班补卡' | '下班补卡' | '全天补卡';
  destination?: string;
  expenseType?: string;
  amount?: number;
  certificateType?: '在职证明' | '收入证明';
  assetItem?: string;
  quantity?: number;
  handover?: string;
  reason: string;
}

export interface ApprovalTemplate {
  id: string;
  category: ApprovalCategory;
  name: string;
  steps: string[];
}

export interface SaveApprovalTemplateDto {
  id?: string;
  category: ApprovalCategory;
  name: string;
  steps: string[];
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

export interface PayrollDraftLine {
  employeeId: string;
  employeeNo: string;
  employeeName: string;
  departmentName: string;
  baseSalary: number;
  allowance: number;
  bonus: number;
  grossPay: number;
  socialAndHousing: number;
  tax: number;
  netPay: number;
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

export interface CreateOkrDto {
  cycle: string;
  title: string;
  keyResults: string[];
}

export interface Announcement {
  id: string;
  title: string;
  category: '公司通知' | '制度规范' | '节假安排' | '文化活动';
  content: string;
  isPinned: boolean;
  authorName: string;
  publishedAt: string;
  isRead: boolean;
  readCount: number;
}

export interface CreateAnnouncementDto {
  title: string;
  category: Announcement['category'];
  content: string;
  isPinned?: boolean;
}

export interface RecruitmentCandidate {
  id: string;
  name: string;
  position: string;
  departmentId: string;
  departmentName: string;
  stage: CandidateStage;
  expectedJoinDate: string;
  proposedSalary: number;
  phone: string;
  email: string;
  interviewer: string;
  notes: string;
  createdAt: string;
}

export interface CreateCandidateDto {
  name: string;
  position: string;
  departmentId: string;
  expectedJoinDate: string;
  proposedSalary: number;
  phone?: string;
  email?: string;
  interviewer?: string;
  notes?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: string;
  targetPage: PageId;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorName: string;
  actorRole: RoleType;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface HrInsightsData {
  totalActive: number;
  totalBudget: number;
  regularCount: number;
  probationCount: number;
  monthlyPayrollTotal: number;
  departmentHeadcount: Array<{
    departmentName: string;
    activeCount: number;
    budget: number;
    monthlyPayroll: number;
  }>;
  locationDistribution: Array<{
    location: string;
    count: number;
  }>;
  approvalCategoryStats: Array<{
    category: string;
    count: number;
  }>;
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
