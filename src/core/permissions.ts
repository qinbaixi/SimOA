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
  icon:
    | 'home'
    | 'directory'
    | 'users'
    | 'building'
    | 'userPlus'
    | 'calendar'
    | 'checkSquare'
    | 'wallet'
    | 'barChart'
    | 'shield';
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
      employee: '公告与快捷办事',
      manager: '团队待办与公告',
      super_admin: '全局运营与公告'
    },
    description: '公司公告、今日打卡、快捷办事入口与角色待办'
  },
  {
    id: 'directory',
    label: '同事通讯录',
    icon: 'directory',
    roles: ['employee'],
    scopeByRole: {
      employee: '全员公开联络信息'
    },
    description: '检索跨部门同事岗位、邮箱与今日在岗状态'
  },
  {
    id: 'team',
    label: '我的团队',
    icon: 'users',
    roles: ['manager'],
    scopeByRole: {
      manager: '仅限本部门'
    },
    description: '查看本部门成员状态、考勤出勤与团队提醒'
  },
  {
    id: 'organization',
    label: '组织与员工',
    icon: 'building',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '全公司 · 仅最高权限'
    },
    description: '交互式组织架构图、员工花名册、编辑/调薪与 360° 档案'
  },
  {
    id: 'recruitment',
    label: '招聘与入职',
    icon: 'userPlus',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '人才管线 · 仅最高权限'
    },
    description: '候选人面试/Offer/待入职管线及一键正式建档'
  },
  {
    id: 'attendance',
    label: '假勤管理',
    icon: 'calendar',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '考勤日历与补卡请假',
      manager: '个人与本部门考勤',
      super_admin: '考勤日历与全员汇总'
    },
    description: '多月份考勤日历、异常补卡、假期余额与部门汇总'
  },
  {
    id: 'approvals',
    label: '审批中心',
    icon: 'checkSquare',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '我的申请与证明打印',
      manager: '部门审批与本人发起',
      super_admin: '全公司审批与模板配置'
    },
    description: '覆盖请假、补卡、加班、出差、报销、证明与用品领用'
  },
  {
    id: 'payroll',
    label: '薪酬与绩效',
    icon: 'wallet',
    roles: ['employee', 'manager', 'super_admin'],
    scopeByRole: {
      employee: '个人工资条与OKR',
      manager: '个人工资条与目标',
      super_admin: '全员算薪明细与OKR'
    },
    description: '隐私电子工资条、HR 全员算薪明细调整与季度 OKR'
  },
  {
    id: 'insights',
    label: '人力洞察',
    icon: 'barChart',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '经营看板 · 仅最高权限'
    },
    description: '部门编制利用率、人力结构分布与月度薪酬成本分析'
  },
  {
    id: 'admin',
    label: '权限与数据中心',
    icon: 'shield',
    roles: ['super_admin'],
    scopeByRole: {
      super_admin: '仅最高权限'
    },
    description: '账号权限、操作审计日志、数据备份恢复与设计规范'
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
    moduleName: '工作台与公告',
    employee: '查看公司公告、打卡与 6 项快捷办事',
    manager: '查看公告、打卡、本部门在岗与待审预警',
    superAdmin: '发布/置顶公告、全公司规模与合同转正预警'
  },
  {
    moduleName: '通讯录与组织花名册',
    employee: '「同事通讯录」仅见非敏感岗位与邮箱',
    manager: '「我的团队」仅见本部门成员与在岗',
    superAdmin: '「组织与员工」全公司架构图、调薪、入转调离'
  },
  {
    moduleName: '招聘与待入职管线',
    employee: '不可见',
    manager: '不可见',
    superAdmin: '候选人面试/Offer/待入职管理与一键转员工建档'
  },
  {
    moduleName: '假勤管理',
    employee: '多月考勤日历、余额、在线补卡/请假/加班',
    manager: '个人日历 + 本部门考勤汇总统计',
    superAdmin: '个人日历 + 全公司各部门考勤月度汇总'
  },
  {
    moduleName: '审批中心',
    employee: '发起 7 类申请、撤回待审单、打印已批证明',
    manager: '审批本部门他人申请 + 查看「我发起的」',
    superAdmin: '全公司审批联动 + 配置审批流程模板'
  },
  {
    moduleName: '薪酬与绩效',
    employee: '隐私工资条打印 + 个人 OKR 新建与进度更新',
    manager: '隐私工资条 + 团队 OKR 目标查看与更新',
    superAdmin: '全员算薪明细调奖金、一键发薪与全局 OKR'
  },
  {
    moduleName: '人力洞察分析',
    employee: '不可见',
    manager: '不可见',
    superAdmin: '编制利用率、城市结构与薪酬成本可视化看板'
  },
  {
    moduleName: '权限、审计与数据中心',
    employee: '仅顶栏切换个人外观主题',
    manager: '仅顶栏切换个人外观主题',
    superAdmin: '账号启停与赋权、操作审计日志、.sqlite 导出导入'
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
