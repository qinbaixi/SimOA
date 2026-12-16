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

export class SqliteOrganizationRepository implements IOrganizationRepository {
  constructor(private engine: SqliteEngine) {}

  async getDepartmentTree(actor: ActorContext): Promise<DepartmentNode[]> {
    assertRole(actor, ['manager', 'super_admin'], '查看组织架构');

    const rows = this.engine.queryAll<{
      id: string;
      name: string;
      parentId: string | null;
      managerId: string | null;
      headcountBudget: number;
      directCount: number;
    }>(
      `SELECT d.id, d.name, d.parent_id AS parentId, d.manager_id AS managerId,
              d.headcount_budget AS headcountBudget,
              (SELECT COUNT(*) FROM employees e
               WHERE e.department_id = d.id AND e.employment_status != 'resigned') AS directCount
       FROM departments d
       ORDER BY CASE WHEN d.parent_id IS NULL THEN 0 ELSE 1 END, d.id`
    );

    const nodes: DepartmentNode[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parentId,
      managerId: row.managerId,
      headcountBudget: Number(row.headcountBudget),
      activeCount: Number(row.directCount)
    }));

    // Roll up child department counts into parent department
    for (const parent of nodes) {
      const childrenSum = nodes
        .filter((child) => child.parentId === parent.id)
        .reduce((acc, child) => acc + child.activeCount, 0);
      if (childrenSum > 0) {
        parent.activeCount += childrenSum;
      }
    }

    if (actor.role === 'manager') {
      return nodes.filter((n) => n.id === actor.departmentId);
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
    this.engine.run(
      'INSERT INTO departments (id, name, parent_id, manager_id, headcount_budget) VALUES (?, ?, ?, ?, ?)',
      [id, cleanName, input.parentId ?? null, null, budget]
    );
    return {
      id,
      name: cleanName,
      parentId: input.parentId ?? null,
      managerId: null,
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
    const nextParent = input.parentId !== undefined ? input.parentId : existing.parentId;
    const nextBudget =
      input.headcountBudget !== undefined ? input.headcountBudget : existing.headcountBudget;

    this.engine.run(
      'UPDATE departments SET name = ?, parent_id = ?, headcount_budget = ? WHERE id = ?',
      [nextName, nextParent, nextBudget, id]
    );

    const tree = await this.getDepartmentTree(actor);
    const updated = tree.find((d) => d.id === id);
    if (!updated) throw new NotFoundError('部门不存在');
    return updated;
  }
}
