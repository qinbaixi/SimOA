import { IDataRepositories } from '../../core/repositories';
import { SqliteAnalyticsRepository } from './repositories/analyticsRepo';
import { SqliteAnnouncementRepository } from './repositories/announcementRepo';
import { SqliteApprovalRepository } from './repositories/approvalRepo';
import { SqliteAttendanceRepository } from './repositories/attendanceRepo';
import { SqliteAuthRepository } from './repositories/authRepo';
import { SqliteDatabaseAdminRepository } from './repositories/databaseAdminRepo';
import { SqliteEmployeeRepository } from './repositories/employeeRepo';
import { SqliteNotificationRepository } from './repositories/notificationRepo';
import { SqliteOrganizationRepository } from './repositories/organizationRepo';
import { SqlitePayrollRepository } from './repositories/payrollRepo';
import { SqlitePerformanceRepository } from './repositories/performanceRepo';
import { SqliteRecruitmentRepository } from './repositories/recruitmentRepo';
import { SqliteEngine } from './sqliteEngine';

export function createSqliteRepositories(engine: SqliteEngine): IDataRepositories {
  return {
    driver: 'sqlite',
    auth: new SqliteAuthRepository(engine),
    organization: new SqliteOrganizationRepository(engine),
    employees: new SqliteEmployeeRepository(engine),
    attendance: new SqliteAttendanceRepository(engine),
    approvals: new SqliteApprovalRepository(engine),
    payroll: new SqlitePayrollRepository(engine),
    performance: new SqlitePerformanceRepository(engine),
    announcements: new SqliteAnnouncementRepository(engine),
    recruitment: new SqliteRecruitmentRepository(engine),
    notifications: new SqliteNotificationRepository(engine),
    analytics: new SqliteAnalyticsRepository(engine),
    databaseAdmin: new SqliteDatabaseAdminRepository(engine)
  };
}
