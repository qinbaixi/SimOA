import {
  ActorContext,
  ApprovalRequestDetail,
  AttendanceDay,
  AttendanceRecord,
  ContractDto,
  ContractRecord,
  CreateDepartmentDto,
  DashboardOverview,
  DatabaseStatus,
  DemoAccountCard,
  DepartmentAttendanceSummary,
  DepartmentNode,
  EmployeeEvent,
  EmployeeProfile360,
  EmployeeQuery,
  EmployeeSummary,
  LeaveBalance,
  LifecycleEventDto,
  OkrGoal,
  OnboardEmployeeDto,
  PageResult,
  PayrollRun,
  PayslipDetail,
  RoleType,
  SessionUser,
  SubmitApprovalDto,
  UpdateDepartmentDto,
  UpdateEmployeeDto,
  UserAccountSummary,
  UserPreferences
} from '../types/domain';

export interface IAuthRepository {
  listDemoAccounts(): Promise<DemoAccountCard[]>;
  login(username: string, password: string): Promise<SessionUser>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<SessionUser | null>;
  listAccounts(actor: ActorContext): Promise<UserAccountSummary[]>;
  updateUserRole(actor: ActorContext, userId: string, role: RoleType): Promise<UserAccountSummary>;
  getUserPreferences(userId: string): Promise<UserPreferences>;
  saveUserPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences>;
}

export interface IOrganizationRepository {
  getDepartmentTree(actor: ActorContext): Promise<DepartmentNode[]>;
  createDepartment(actor: ActorContext, input: CreateDepartmentDto): Promise<DepartmentNode>;
  updateDepartment(actor: ActorContext, id: string, input: UpdateDepartmentDto): Promise<DepartmentNode>;
}

export interface IEmployeeRepository {
  listEmployees(actor: ActorContext, query: EmployeeQuery): Promise<PageResult<EmployeeSummary>>;
  getEmployeeProfile(actor: ActorContext, id: string): Promise<EmployeeProfile360>;
  onboardEmployee(actor: ActorContext, input: OnboardEmployeeDto): Promise<EmployeeProfile360>;
  updateEmployee(actor: ActorContext, id: string, input: UpdateEmployeeDto): Promise<EmployeeSummary>;
  recordLifecycleTransition(
    actor: ActorContext,
    id: string,
    event: LifecycleEventDto
  ): Promise<EmployeeEvent>;
  upsertContract(actor: ActorContext, employeeId: string, input: ContractDto): Promise<ContractRecord>;
}

export interface IAttendanceRepository {
  getMonthlyCalendar(employeeId: string, yearMonth: string): Promise<AttendanceDay[]>;
  clockInOrOut(employeeId: string, type: 'check_in' | 'check_out'): Promise<AttendanceRecord>;
  getLeaveBalances(employeeId: string, year: number): Promise<LeaveBalance[]>;
  getCompanySummary(actor: ActorContext, yearMonth: string): Promise<DepartmentAttendanceSummary[]>;
}

export interface IApprovalRepository {
  listApprovals(
    actor: ActorContext,
    box: 'todo' | 'initiated' | 'done'
  ): Promise<ApprovalRequestDetail[]>;
  submitApproval(actor: ActorContext, input: SubmitApprovalDto): Promise<ApprovalRequestDetail>;
  actOnApproval(
    actor: ActorContext,
    requestId: string,
    action: 'approve' | 'reject',
    comment?: string
  ): Promise<ApprovalRequestDetail>;
}

export interface IPayrollRepository {
  listPayrollRuns(actor: ActorContext): Promise<PayrollRun[]>;
  publishPayrollRun(actor: ActorContext, yearMonth: string): Promise<PayrollRun>;
  listMyPayslips(employeeId: string): Promise<PayslipDetail[]>;
}

export interface IPerformanceRepository {
  listObjectives(actor: ActorContext, cycle: string): Promise<OkrGoal[]>;
  updateKeyResultProgress(
    actor: ActorContext,
    okrId: string,
    krId: string,
    progress: number
  ): Promise<OkrGoal>;
}

export interface IAnalyticsRepository {
  getOverviewMetrics(actor: ActorContext): Promise<DashboardOverview>;
}

export interface IDatabaseAdminRepository {
  getStorageStatus(actor: ActorContext): Promise<DatabaseStatus>;
  exportSqliteFile(actor: ActorContext): Promise<Uint8Array>;
  importSqliteFile(actor: ActorContext, bytes: Uint8Array): Promise<void>;
  resetDemoData(actor: ActorContext): Promise<void>;
}

export interface IDataRepositories {
  driver: 'sqlite' | 'http';
  auth: IAuthRepository;
  organization: IOrganizationRepository;
  employees: IEmployeeRepository;
  attendance: IAttendanceRepository;
  approvals: IApprovalRepository;
  payroll: IPayrollRepository;
  performance: IPerformanceRepository;
  analytics: IAnalyticsRepository;
  databaseAdmin: IDatabaseAdminRepository;
}
