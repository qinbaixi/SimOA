import { IPerformanceRepository } from '../../../core/repositories';
import {
  ActorContext,
  CreateOkrDto,
  KeyResult,
  NotFoundError,
  OkrGoal,
  PermissionDeniedError,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { getDepartmentSubtreeIds } from './helpers';

interface OkrRow {
  id: string;
  ownerId: string;
  ownerName: string;
  cycle: string;
  title: string;
  progress: number;
  keyResultsJson: string;
}

export class SqlitePerformanceRepository implements IPerformanceRepository {
  constructor(private engine: SqliteEngine) {}

  private mapRow(row: OkrRow): OkrGoal {
    return {
      id: row.id,
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      cycle: row.cycle,
      title: row.title,
      progress: Number(row.progress),
      keyResults: JSON.parse(row.keyResultsJson) as KeyResult[]
    };
  }

  async listObjectives(actor: ActorContext, cycle: string): Promise<OkrGoal[]> {
    let where = 'g.cycle = ?';
    const params: string[] = [cycle];

    if (actor.role === 'employee') {
      where += ' AND g.owner_id = ?';
      params.push(actor.employeeId);
    } else if (actor.role === 'manager') {
      const subtree = getDepartmentSubtreeIds(this.engine, actor.departmentId);
      where += ` AND (g.owner_id = ? OR e.department_id IN (${subtree.map(() => '?').join(', ')}))`;
      params.push(actor.employeeId, ...subtree);
    }

    const rows = this.engine.queryAll<OkrRow>(
      `SELECT g.id, g.owner_id AS ownerId, e.name AS ownerName, g.cycle, g.title,
              g.progress, g.key_results_json AS keyResultsJson
       FROM okr_goals g
       JOIN employees e ON e.id = g.owner_id
       WHERE ${where}
       ORDER BY g.rowid DESC`,
      params
    );
    return rows.map((r) => this.mapRow(r));
  }

  async createObjective(actor: ActorContext, dto: CreateOkrDto): Promise<OkrGoal> {
    const title = dto.title.trim();
    const krTexts = dto.keyResults.map((k) => k.trim()).filter(Boolean);
    if (!title || krTexts.length === 0) {
      throw new ValidationError('请填写目标名称并至少包含一条关键结果（KR）');
    }

    const id = 'okr-' + Date.now().toString(36);
    const krs: KeyResult[] = krTexts.map((text, idx) => ({
      id: `kr-${id}-${idx + 1}`,
      text,
      progress: 0
    }));

    this.engine.run(
      'INSERT INTO okr_goals (id, owner_id, cycle, title, progress, key_results_json) VALUES (?, ?, ?, ?, 0, ?)',
      [id, actor.employeeId, dto.cycle, title, JSON.stringify(krs)]
    );

    return {
      id,
      ownerId: actor.employeeId,
      ownerName: actor.displayName,
      cycle: dto.cycle,
      title,
      progress: 0,
      keyResults: krs
    };
  }

  async deleteObjective(actor: ActorContext, id: string): Promise<void> {
    const row = this.engine.queryOne<{ ownerId: string }>(
      'SELECT owner_id AS ownerId FROM okr_goals WHERE id = ?',
      [id]
    );
    if (!row) throw new NotFoundError('OKR 目标不存在');
    if (actor.role !== 'super_admin' && row.ownerId !== actor.employeeId) {
      throw new PermissionDeniedError('仅目标创建者或最高权限管理员可删除');
    }
    this.engine.run('DELETE FROM okr_goals WHERE id = ?', [id]);
  }

  async updateKeyResultProgress(
    actor: ActorContext,
    okrId: string,
    krId: string,
    progress: number
  ): Promise<OkrGoal> {
    const row = this.engine.queryOne<OkrRow>(
      `SELECT g.id, g.owner_id AS ownerId, e.name AS ownerName, g.cycle, g.title,
              g.progress, g.key_results_json AS keyResultsJson
       FROM okr_goals g
       JOIN employees e ON e.id = g.owner_id
       WHERE g.id = ?`,
      [okrId]
    );
    if (!row) throw new NotFoundError('OKR 目标不存在');

    if (actor.role !== 'super_admin' && row.ownerId !== actor.employeeId) {
      throw new PermissionDeniedError('仅目标负责人或最高权限管理员可更新进度');
    }

    const krs = JSON.parse(row.keyResultsJson) as KeyResult[];
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    const nextKrs = krs.map((kr) => (kr.id === krId ? { ...kr, progress: clamped } : kr));
    const avgProgress =
      nextKrs.length > 0
        ? Math.round(nextKrs.reduce((sum, kr) => sum + kr.progress, 0) / nextKrs.length)
        : clamped;

    this.engine.run('UPDATE okr_goals SET progress = ?, key_results_json = ? WHERE id = ?', [
      avgProgress,
      JSON.stringify(nextKrs),
      okrId
    ]);

    return {
      id: row.id,
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      cycle: row.cycle,
      title: row.title,
      progress: avgProgress,
      keyResults: nextKrs
    };
  }
}
