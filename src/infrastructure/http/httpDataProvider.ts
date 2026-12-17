import { IDataRepositories } from '../../core/repositories';

/**
 * Future HTTP backend adapter implementing the exact same IDataRepositories contract.
 * Replace stub throws with fetch/axios calls against REST endpoints when deploying a server.
 */
export function createHttpDataRepositories(baseUrl = '/api/v1'): IDataRepositories {
  const notConfigured = (endpoint: string): never => {
    throw new Error(`HTTP 后端适配器尚未启用（目标接口：${baseUrl}${endpoint}），请先配置后端服务或使用内置存储。`);
  };

  return {
    driver: 'http',
    auth: {
      listDemoAccounts: async () => notConfigured('/auth/demo-accounts'),
      login: async () => notConfigured('/auth/login'),
      logout: async () => notConfigured('/auth/logout'),
      getCurrentUser: async () => notConfigured('/auth/me'),
      listAccounts: async () => notConfigured('/auth/accounts'),
      updateUserRole: async () => notConfigured('/auth/accounts/role'),
      setUserStatus: async () => notConfigured('/auth/accounts/status'),
      createAccountForEmployee: async () => notConfigured('/auth/accounts/create'),
      getUserPreferences: async () => notConfigured('/auth/preferences'),
      saveUserPreferences: async () => notConfigured('/auth/preferences')
    },
    organization: {
      getDepartmentTree: async () => notConfigured('/departments'),
      createDepartment: async () => notConfigured('/departments'),
      updateDepartment: async () => notConfigured('/departments/:id')
    },
    employees: {
      listEmployees: async () => notConfigured('/employees'),
      listColleagueDirectory: async () => notConfigured('/employees/directory'),
      getEmployeeProfile: async () => notConfigured('/employees/:id'),
      onboardEmployee: async () => notConfigured('/employees/onboard'),
      updateEmployee: async () => notConfigured('/employees/:id'),
      recordLifecycleTransition: async () => notConfigured('/employees/:id/lifecycle'),
      upsertContract: async () => notConfigured('/employees/:id/contracts'),
      listSalaryAdjustments: async () => notConfigured('/employees/:id/salary-adjustments'),
      adjustSalary: async () => notConfigured('/employees/:id/salary-adjustments')
    },
    attendance: {
      getMonthlyCalendar: async () => notConfigured('/attendance/calendar'),
      clockInOrOut: async () => notConfigured('/attendance/clock'),
      getLeaveBalances: async () => notConfigured('/attendance/leave-balances'),
      getCompanySummary: async () => notConfigured('/attendance/summary')
    },
    approvals: {
      listApprovals: async () => notConfigured('/approvals'),
      submitApproval: async () => notConfigured('/approvals'),
      withdrawApproval: async () => notConfigured('/approvals/:id/withdraw'),
      actOnApproval: async () => notConfigured('/approvals/:id/act'),
      listTemplates: async () => notConfigured('/approvals/templates'),
      saveTemplate: async () => notConfigured('/approvals/templates')
    },
    payroll: {
      listPayrollRuns: async () => notConfigured('/payroll/runs'),
      getPayrollRunLines: async () => notConfigured('/payroll/runs/:month/lines'),
      updateDraftBonus: async () => notConfigured('/payroll/runs/:month/bonus'),
      publishPayrollRun: async () => notConfigured('/payroll/runs/publish'),
      listMyPayslips: async () => notConfigured('/payroll/payslips/me')
    },
    performance: {
      listObjectives: async () => notConfigured('/performance/objectives'),
      createObjective: async () => notConfigured('/performance/objectives'),
      deleteObjective: async () => notConfigured('/performance/objectives/:id'),
      updateKeyResultProgress: async () => notConfigured('/performance/key-results')
    },
    announcements: {
      listAnnouncements: async () => notConfigured('/announcements'),
      createAnnouncement: async () => notConfigured('/announcements'),
      markAsRead: async () => notConfigured('/announcements/:id/read'),
      deleteAnnouncement: async () => notConfigured('/announcements/:id')
    },
    recruitment: {
      listCandidates: async () => notConfigured('/recruitment/candidates'),
      createCandidate: async () => notConfigured('/recruitment/candidates'),
      advanceStage: async () => notConfigured('/recruitment/candidates/:id/stage'),
      convertToEmployee: async () => notConfigured('/recruitment/candidates/:id/onboard')
    },
    notifications: {
      listNotifications: async () => notConfigured('/notifications'),
      markRead: async () => notConfigured('/notifications/:id/read'),
      markAllRead: async () => notConfigured('/notifications/read-all'),
      listAuditLogs: async () => notConfigured('/audit-logs')
    },
    analytics: {
      getOverviewMetrics: async () => notConfigured('/analytics/overview'),
      getHrInsights: async () => notConfigured('/analytics/insights')
    },
    databaseAdmin: {
      getStorageStatus: async () => notConfigured('/admin/storage'),
      exportSqliteFile: async () => notConfigured('/admin/storage/export'),
      importSqliteFile: async () => notConfigured('/admin/storage/import'),
      resetDemoData: async () => notConfigured('/admin/storage/reset')
    }
  };
}
