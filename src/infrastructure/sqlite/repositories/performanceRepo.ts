import { IPerformanceRepository } from '../../../core/repositories';
import {
  ActorContext,
  KeyResult,
  NotFoundError,
  OkrGoal,
  PermissionDeniedError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';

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
      where += ' AND (g.owner_id = ? OR e.department_id = ?)';
      params.push(actor.employeeId, actor.departmentId);
    }

    const rows = this.engine.queryAll<OkrRow>(
      `SELECT g.id, g.owner_id AS ownerId, e.name AS ownerName, g.cycle, g.title,
              g.progress, g.key_results_json AS keyResultsJson
       FROM okr_goals g
       JOIN employees e ON e.id = g.owner_id
       WHERE ${where}
       ORDER BY g.id ASC`,
      params
    );
    return rows.map((r) => this.mapRow(r));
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
