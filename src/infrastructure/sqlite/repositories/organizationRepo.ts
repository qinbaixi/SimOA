import { assertRole } from '../../../core/permissions';
import { IOrganizationRepository } from '../../../core/repositories';
import {
  ActorContext,
  CreateDepartmentDto,
  DepartmentNode,
  NotFoundError,
  UpdateDepartmentDto,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { getDepartmentSubtreeIds, recordAuditLog } from './helpers';

export class SqliteOrganizationRepository implements IOrganizationRepository {
  constructor(private engine: SqliteEngine) {}

  async getDepartmentTree(actor: ActorContext): Promise<DepartmentNode[]> {
    assertRole(actor, ['manager', 'super_admin'], '查看组织架构');

    const rows = this.engine.queryAll<{
      id: string;
      name: string;
      parentId: string | null;
      managerId: string | null;
      managerName: string | null;
      headcountBudget: number;
      directCount: number;
    }>(
      `SELECT d.id, d.name, d.parent_id AS parentId, d.manager_id AS managerId,
              m.name AS managerName, d.headcount_budget AS headcountBudget,
              (SELECT COUNT(*) FROM employees e
               WHERE e.department_id = d.id AND e.employment_status != 'resigned') AS directCount
       FROM departments d
       LEFT JOIN employees m ON m.id = d.manager_id
       ORDER BY CASE WHEN d.parent_id IS NULL THEN 0 ELSE 1 END, d.id`
    );

    const nodes: DepartmentNode[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parentId,
      managerId: row.managerId,
      managerName: row.managerName,
      headcountBudget: Number(row.headcountBudget),
      activeCount: Number(row.directCount)
    }));

    for (const parent of nodes) {
      const childrenSum = nodes
        .filter((child) => child.parentId === parent.id)
        .reduce((acc, child) => acc + child.activeCount, 0);
      if (childrenSum > 0) {
        parent.activeCount += childrenSum;
      }
    }

    if (actor.role === 'manager') {
      const allowedIds = new Set(getDepartmentSubtreeIds(this.engine, actor.departmentId));
      return nodes.filter((n) => allowedIds.has(n.id));
    }
    return nodes;
  }

  async createDepartment(actor: ActorContext, input: CreateDepartmentDto): Promise<DepartmentNode> {
    assertRole(actor, ['super_admin'], '新增部门');
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new ValidationError('部门名称不能为空');
    }
    const id = 'dept-' + Date.now().toString(36);
    const budget = Math.max(1, Number(input.headcountBudget ?? 10));
    this.engine.transaction(() => {
      this.engine.run(
        'INSERT INTO departments (id, name, parent_id, manager_id, headcount_budget) VALUES (?, ?, ?, ?, ?)',
        [id, cleanName, input.parentId ?? null, null, budget]
      );
      recordAuditLog(this.engine, actor, '新建部门', cleanName, `预算编制 ${budget} 人`);
    });
    return {
      id,
      name: cleanName,
      parentId: input.parentId ?? null,
      managerId: null,
      managerName: null,
      headcountBudget: budget,
      activeCount: 0
    };
  }

  async updateDepartment(
    actor: ActorContext,
    id: string,
    input: UpdateDepartmentDto
  ): Promise<DepartmentNode> {
    assertRole(actor, ['super_admin'], '编辑部门信息');
    const existing = this.engine.queryOne<{
      id: string;
      name: string;
      parentId: string | null;
      managerId: string | null;
      headcountBudget: number;
    }>(
      'SELECT id, name, parent_id AS parentId, manager_id AS managerId, headcount_budget AS headcountBudget FROM departments WHERE id = ?',
      [id]
    );
    if (!existing) throw new NotFoundError('部门不存在');

    const nextName = input.name?.trim() || existing.name;
    const nextParent =
      input.parentId !== undefined ? (input.parentId === id ? null : input.parentId) : existing.parentId;
    const nextManager = input.managerId !== undefined ? input.managerId : existing.managerId;
    const nextBudget =
      input.headcountBudget !== undefined
        ? Math.max(1, Number(input.headcountBudget))
        : existing.headcountBudget;

    this.engine.transaction(() => {
      this.engine.run(
        'UPDATE departments SET name = ?, parent_id = ?, manager_id = ?, headcount_budget = ? WHERE id = ?',
        [nextName, nextParent, nextManager, nextBudget, id]
      );
      recordAuditLog(this.engine, actor, '编辑部门', nextName, `预算编制 ${nextBudget} 人`);
    });

    const tree = await this.getDepartmentTree(actor);
    const updated = tree.find((d) => d.id === id);
    if (!updated) throw new NotFoundError('部门不存在');
    return updated;
  }
}
