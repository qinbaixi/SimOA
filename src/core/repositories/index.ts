import {
  ActorContext,
  AdjustSalaryDto,
  Announcement,
  ApprovalRequestDetail,
  ApprovalTemplate,
  AttendanceDay,
  AttendanceRecord,
  AuditLogItem,
  CandidateStage,
  ColleagueDirectoryItem,
  ContractDto,
  ContractRecord,
  CreateAnnouncementDto,
  CreateCandidateDto,
  CreateDepartmentDto,
  CreateOkrDto,
  DashboardOverview,
  DatabaseStatus,
  DemoAccountCard,
  DepartmentAttendanceSummary,
  DepartmentNode,
  EmployeeEvent,
  EmployeeProfile360,
  EmployeeQuery,
  EmployeeSummary,
  HrInsightsData,
  LeaveBalance,
  LifecycleEventDto,
  NotificationItem,
  OkrGoal,
  OnboardEmployeeDto,
  PageResult,
  PayrollDraftLine,
  PayrollRun,
  PayslipDetail,
  RecruitmentCandidate,
  RoleType,
  SalaryAdjustment,
  SaveApprovalTemplateDto,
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
  setUserStatus(
    actor: ActorContext,
    userId: string,
    status: 'active' | 'disabled'
  ): Promise<UserAccountSummary>;
  createAccountForEmployee(
    actor: ActorContext,
    employeeId: string,
    username: string,
    role: RoleType
  ): Promise<UserAccountSummary>;
  getUserPreferences(userId: string): Promise<UserPreferences>;
  saveUserPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences>;
}

export interface IOrganizationRepository {
  getDepartmentTree(actor: ActorContext): Promise<DepartmentNode[]>;
  createDepartment(actor: ActorContext, input: CreateDepartmentDto): Promise<DepartmentNode>;
  updateDepartment(
    actor: ActorContext,
    id: string,
    input: UpdateDepartmentDto
  ): Promise<DepartmentNode>;
}

export interface IEmployeeRepository {
  listEmployees(actor: ActorContext, query: EmployeeQuery): Promise<PageResult<EmployeeSummary>>;
  listColleagueDirectory(actor: ActorContext): Promise<ColleagueDirectoryItem[]>;
  getEmployeeProfile(actor: ActorContext, id: string): Promise<EmployeeProfile360>;
  onboardEmployee(actor: ActorContext, input: OnboardEmployeeDto): Promise<EmployeeProfile360>;
  updateEmployee(
    actor: ActorContext,
    id: string,
    input: UpdateEmployeeDto
  ): Promise<EmployeeSummary>;
  recordLifecycleTransition(
    actor: ActorContext,
    id: string,
    event: LifecycleEventDto
  ): Promise<EmployeeEvent>;
  upsertContract(
    actor: ActorContext,
    employeeId: string,
    input: ContractDto
  ): Promise<ContractRecord>;
  listSalaryAdjustments(actor: ActorContext, employeeId: string): Promise<SalaryAdjustment[]>;
  adjustSalary(
    actor: ActorContext,
    employeeId: string,
    dto: AdjustSalaryDto
  ): Promise<SalaryAdjustment>;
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
  withdrawApproval(actor: ActorContext, requestId: string): Promise<ApprovalRequestDetail>;
  actOnApproval(
    actor: ActorContext,
    requestId: string,
    action: 'approve' | 'reject',
    comment?: string
  ): Promise<ApprovalRequestDetail>;
  listTemplates(actor: ActorContext): Promise<ApprovalTemplate[]>;
  saveTemplate(actor: ActorContext, dto: SaveApprovalTemplateDto): Promise<ApprovalTemplate>;
}

export interface IPayrollRepository {
  listPayrollRuns(actor: ActorContext): Promise<PayrollRun[]>;
  getPayrollRunLines(actor: ActorContext, yearMonth: string): Promise<PayrollDraftLine[]>;
  updateDraftBonus(
    actor: ActorContext,
    yearMonth: string,
    employeeId: string,
    bonus: number
  ): Promise<PayrollDraftLine[]>;
  publishPayrollRun(actor: ActorContext, yearMonth: string): Promise<PayrollRun>;
  listMyPayslips(employeeId: string): Promise<PayslipDetail[]>;
}

export interface IPerformanceRepository {
  listObjectives(actor: ActorContext, cycle: string): Promise<OkrGoal[]>;
  createObjective(actor: ActorContext, dto: CreateOkrDto): Promise<OkrGoal>;
  deleteObjective(actor: ActorContext, id: string): Promise<void>;
  updateKeyResultProgress(
    actor: ActorContext,
    okrId: string,
    krId: string,
    progress: number
  ): Promise<OkrGoal>;
}

export interface IAnnouncementRepository {
  listAnnouncements(actor: ActorContext): Promise<Announcement[]>;
  createAnnouncement(actor: ActorContext, dto: CreateAnnouncementDto): Promise<Announcement>;
  markAsRead(actor: ActorContext, announcementId: string): Promise<void>;
  deleteAnnouncement(actor: ActorContext, announcementId: string): Promise<void>;
}

export interface IRecruitmentRepository {
  listCandidates(actor: ActorContext): Promise<RecruitmentCandidate[]>;
  createCandidate(actor: ActorContext, dto: CreateCandidateDto): Promise<RecruitmentCandidate>;
  advanceStage(
    actor: ActorContext,
    candidateId: string,
    stage: CandidateStage
  ): Promise<RecruitmentCandidate>;
  convertToEmployee(
    actor: ActorContext,
    candidateId: string,
    createLoginAccount?: boolean
  ): Promise<EmployeeProfile360>;
}

export interface INotificationRepository {
  listNotifications(actor: ActorContext): Promise<NotificationItem[]>;
  markRead(actor: ActorContext, id: string): Promise<void>;
  markAllRead(actor: ActorContext): Promise<void>;
  listAuditLogs(actor: ActorContext, limit?: number): Promise<AuditLogItem[]>;
}

export interface IAnalyticsRepository {
  getOverviewMetrics(actor: ActorContext): Promise<DashboardOverview>;
  getHrInsights(actor: ActorContext): Promise<HrInsightsData>;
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
  announcements: IAnnouncementRepository;
  recruitment: IRecruitmentRepository;
  notifications: INotificationRepository;
  analytics: IAnalyticsRepository;
  databaseAdmin: IDatabaseAdminRepository;
}
