import { IDataRepositories } from '../../core/repositories';

/**
 * Future HTTP backend adapter implementing the exact same IDataRepositories contract.
 * Replace stub throws with fetch/axios calls against REST endpoints when deploying a server.
 */
export function createHttpDataRepositories(baseUrl = '/api/v1'): IDataRepositories {
  const notConfigured = (endpoint: string): never => {
    throw new Error(`HTTP 后端适配器尚未启用（目标接口：${baseUrl}${endpoint}），请先配置后端服务或使用内置 SQLite。`);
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
      getEmployeeProfile: async () => notConfigured('/employees/:id'),
      onboardEmployee: async () => notConfigured('/employees/onboard'),
      updateEmployee: async () => notConfigured('/employees/:id'),
      recordLifecycleTransition: async () => notConfigured('/employees/:id/lifecycle'),
      upsertContract: async () => notConfigured('/employees/:id/contracts')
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
      actOnApproval: async () => notConfigured('/approvals/:id/act')
    },
    payroll: {
      listPayrollRuns: async () => notConfigured('/payroll/runs'),
      publishPayrollRun: async () => notConfigured('/payroll/runs/publish'),
      listMyPayslips: async () => notConfigured('/payroll/payslips/me')
    },
    performance: {
      listObjectives: async () => notConfigured('/performance/objectives'),
      updateKeyResultProgress: async () => notConfigured('/performance/key-results')
    },
    analytics: {
      getOverviewMetrics: async () => notConfigured('/analytics/overview')
    },
    databaseAdmin: {
      getStorageStatus: async () => notConfigured('/admin/storage'),
      exportSqliteFile: async () => notConfigured('/admin/storage/export'),
      importSqliteFile: async () => notConfigured('/admin/storage/import'),
      resetDemoData: async () => notConfigured('/admin/storage/reset')
    }
  };
}
