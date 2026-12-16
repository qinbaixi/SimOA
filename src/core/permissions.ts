import {
  ActorContext,
  LayoutMode,
  PageId,
  PermissionDeniedError,
  RoleType
} from './types/domain';

export interface PageDefinition {
  id: PageId;
  label: string;
  icon: 'home' | 'users' | 'building' | 'calendar' | 'checkSquare' | 'wallet' | 'shield' | 'palette';
  roles: RoleType[];
  scopeByRole: Partial<Record<RoleType, string>>;
  description: string;
}

export const ROLE_LABELS: Record<RoleType, string> = {
  employee: '普通员工',
  manager: '部门主管',
  super_admin: '最高权限管理员'
};

export const PAGE_DEFINITIONS: PageDefinition[] = [
  {
    id: 'workbench',
    label: '工作台',
    icon: 'home',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '个人自助',
      manager: '本部门概览',
      super_admin: '全局运营概览'
    },
    description: '快捷打卡、角色专属待办提醒与常用入口'
  },
  {
    id: 'team',
    label: '我的团队',
    icon: 'users',
    roles: ['manager'],
    scopeByRole: {
      manager: '仅限本部门'
    },
    description: '查看本部门成员状态与当日出勤情况'
  },
  {
    id: 'organization',
    label: '组织与员工',
    icon: 'building',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '全公司 · 仅最高权限'
    },
    description: '全公司部门树、花名册、入转调离与 360° 档案'
  },
  {
    id: 'attendance',
    label: '假勤管理',
    icon: 'calendar',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '个人考勤与请假',
      manager: '个人假勤',
      super_admin: '考勤日历与全员汇总'
    },
    description: '假期余额实时校验、考勤日历与出勤汇总'
  },
  {
    id: 'approvals',
    label: '审批中心',
    icon: 'checkSquare',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '仅本人发起记录',
      manager: '本部门审批流转',
      super_admin: '全公司审批与联动'
    },
    description: '审批流转、同意/驳回操作与业务数据自动联动'
  },
  {
    id: 'payroll',
    label: '薪酬与绩效',
    icon: 'wallet',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '个人工资条与OKR',
      manager: '个人工资条与目标',
      super_admin: '全员算薪发放与OKR'
    },
    description: '隐私遮罩电子工资条、月度算薪与季度 OKR'
  },
  {
    id: 'admin',
    label: '权限与数据中心',
    icon: 'shield',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '仅最高权限'
    },
    description: '三级权限控制、账号管理与本地 SQLite 备份恢复'
  },
  {
    id: 'design-system',
    label: '设计规范',
    icon: 'palette',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '仅最高权限'
    },
    description: '多主题色彩令牌与前后端解耦架构说明'
  }
];

export interface PermissionMatrixRow {
  moduleName: string;
  employee: string;
  manager: string;
  superAdmin: string;
}

export const PERMISSION_MATRIX_ROWS: PermissionMatrixRow[] = [
  {
    moduleName: '工作台',
    employee: '个人打卡、假期余额、本人待办',
    manager: '本部门在岗统计与待我审批',
    superAdmin: '全公司人力规模、转正与合同预警'
  },
  {
    moduleName: '组织架构与花名册',
    employee: '不可见',
    manager: '仅「我的团队」（本部门成员只读）',
    superAdmin: '全公司组织树、入职建档、转正/调岗/离职'
  },
  {
    moduleName: '假勤管理',
    employee: '个人日历、余额查看与请假申请',
    manager: '个人日历与请假申请',
    superAdmin: '个人日历 + 全公司考勤月度汇总'
  },
  {
    moduleName: '审批中心',
    employee: '仅看「我发起的 / 已处理」（不可审批）',
    manager: '处理本部门待我审批单据',
    superAdmin: '全局审批处理与状态联动'
  },
  {
    moduleName: '薪酬与绩效',
    employee: '个人隐私工资条与 OKR 进度更新',
    manager: '个人隐私工资条与目标追踪',
    superAdmin: '全员月度算薪预览与一键发放工资条'
  },
  {
    moduleName: '权限与 SQLite 数据中心',
    employee: '不可见',
    manager: '不可见',
    superAdmin: '账号权限调整、.sqlite 导出/导入/重置'
  },
  {
    moduleName: '设计规范与主题令牌',
    employee: '仅顶栏切换个人主题偏好',
    manager: '仅顶栏切换个人主题偏好',
    superAdmin: '完整设计系统卡片与架构参考'
  }
];

export function canAccessPage(role: RoleType, pageId: PageId): boolean {
  const def = PAGE_DEFINITIONS.find((item) => item.id === pageId);
  return Boolean(def && def.roles.includes(role));
}

export function getAllowedPages(role: RoleType): PageDefinition[] {
  return PAGE_DEFINITIONS.filter((item) => item.roles.includes(role));
}

export function getDefaultWorkspaceForRole(role: RoleType): {
  layoutMode: LayoutMode;
  openCards: PageId[];
} {
  if (role === 'super_admin') {
    return {
      layoutMode: 'split',
      openCards: ['approvals', 'organization']
    };
  }
  if (role === 'manager') {
    return {
      layoutMode: 'split',
      openCards: ['workbench', 'approvals']
    };
  }
  return {
    layoutMode: 'single',
    openCards: ['workbench']
  };
}

export function assertRole(actor: ActorContext, allowedRoles: RoleType[], actionLabel?: string): void {
  if (!allowedRoles.includes(actor.role)) {
    throw new PermissionDeniedError(
      actionLabel
        ? `权限不足：当前角色「${ROLE_LABELS[actor.role]}」无权${actionLabel}`
        : `权限不足：当前角色「${ROLE_LABELS[actor.role]}」无权执行此操作`
    );
  }
}
