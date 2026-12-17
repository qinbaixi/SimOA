import { assertRole } from '../../../core/permissions';
import { IRecruitmentRepository } from '../../../core/repositories';
import {
  ActorContext,
  CandidateStage,
  CreateCandidateDto,
  EmployeeProfile360,
  NotFoundError,
  RecruitmentCandidate,
  ValidationError
} from '../../../core/types/domain';
import { SqliteEngine } from '../sqliteEngine';
import { SqliteEmployeeRepository } from './employeeRepo';
import { getDepartmentSubtreeIds, recordAuditLog } from './helpers';

interface CandidateRow {
  id: string;
  name: string;
  position: string;
  departmentId: string;
  departmentName: string;
  stage: CandidateStage;
  expectedJoinDate: string;
  proposedSalary: number;
  phone: string;
  email: string;
  interviewer: string;
  notes: string;
  createdAt: string;
}

export class SqliteRecruitmentRepository implements IRecruitmentRepository {
  constructor(private engine: SqliteEngine) {}

  async listCandidates(actor: ActorContext): Promise<RecruitmentCandidate[]> {
    assertRole(actor, ['manager', 'super_admin'], '查看招聘与待入职管线');
    let where = '1 = 1';
    const params: string[] = [];

    if (actor.role === 'manager') {
      const ids = getDepartmentSubtreeIds(this.engine, actor.departmentId);
      where = `c.department_id IN (${ids.map(() => '?').join(', ')})`;
      params.push(...ids);
    }

    const rows = this.engine.queryAll<CandidateRow>(
      `SELECT c.id, c.name, c.position, c.department_id AS departmentId, d.name AS departmentName,
              c.stage, c.expected_join_date AS expectedJoinDate, c.proposed_salary AS proposedSalary,
              c.phone, c.email, c.interviewer, c.notes, c.created_at AS createdAt
       FROM recruitment_candidates c
       JOIN departments d ON d.id = c.department_id
       WHERE ${where}
       ORDER BY CASE c.stage
         WHEN 'preboarding' THEN 1
         WHEN 'offer' THEN 2
         WHEN 'interview' THEN 3
         WHEN 'screening' THEN 4
         ELSE 5 END, c.rowid DESC`,
      params
    );
    return rows.map((r) => ({ ...r, proposedSalary: Number(r.proposedSalary) }));
  }

  async createCandidate(
    actor: ActorContext,
    dto: CreateCandidateDto
  ): Promise<RecruitmentCandidate> {
    assertRole(actor, ['super_admin'], '录入招聘候选人');
    const name = dto.name.trim();
    const position = dto.position.trim();
    if (!name || !position) {
      throw new ValidationError('请填写候选人姓名与应聘职位');
    }
    const dept = this.engine.queryOne<{ id: string; name: string }>(
      'SELECT id, name FROM departments WHERE id = ?',
      [dto.departmentId]
    );
    if (!dept) throw new ValidationError('所选部门不存在');

    const id = 'cand-' + Date.now().toString(36);
    const today = new Date().toISOString().slice(0, 10);

    this.engine.transaction(() => {
      this.engine.run(
        `INSERT INTO recruitment_candidates (
          id, name, position, department_id, stage, expected_join_date, proposed_salary,
          phone, email, interviewer, notes, created_at
        ) VALUES (?, ?, ?, ?, 'screening', ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          name,
          position,
          dept.id,
          dto.expectedJoinDate || today,
          Number(dto.proposedSalary || 18000),
          dto.phone?.trim() || '138-0000-0000',
          dto.email?.trim() || `${id}@example.com`,
          dto.interviewer?.trim() || actor.displayName,
          dto.notes?.trim() || '待安排部门面试评估',
          today
        ]
      );
      recordAuditLog(this.engine, actor, '新增候选人', `${name}（${position}）`, `部门：${dept.name}`);
    });

    return {
      id,
      name,
      position,
      departmentId: dept.id,
      departmentName: dept.name,
      stage: 'screening',
      expectedJoinDate: dto.expectedJoinDate || today,
      proposedSalary: Number(dto.proposedSalary || 18000),
      phone: dto.phone?.trim() || '138-0000-0000',
      email: dto.email?.trim() || `${id}@example.com`,
      interviewer: dto.interviewer?.trim() || actor.displayName,
      notes: dto.notes?.trim() || '待安排部门面试评估',
      createdAt: today
    };
  }

  async advanceStage(
    actor: ActorContext,
    candidateId: string,
    stage: CandidateStage
  ): Promise<RecruitmentCandidate> {
    assertRole(actor, ['super_admin'], '推进候选人阶段');
    const existing = this.engine.queryOne<{ id: string; name: string }>(
      'SELECT id, name FROM recruitment_candidates WHERE id = ?',
      [candidateId]
    );
    if (!existing) throw new NotFoundError('候选人记录不存在');

    this.engine.transaction(() => {
      this.engine.run('UPDATE recruitment_candidates SET stage = ? WHERE id = ?', [
        stage,
        candidateId
      ]);
      recordAuditLog(this.engine, actor, '推进招聘阶段', existing.name, `阶段更新为 ${stage}`);
    });

    const list = await this.listCandidates(actor);
    const updated = list.find((c) => c.id === candidateId);
    if (!updated) throw new NotFoundError('候选人记录不存在');
    return updated;
  }

  async convertToEmployee(
    actor: ActorContext,
    candidateId: string,
    createLoginAccount = true
  ): Promise<EmployeeProfile360> {
    assertRole(actor, ['super_admin'], '办理候选人正式入职');
    const cand = this.engine.queryOne<CandidateRow>(
      `SELECT c.id, c.name, c.position, c.department_id AS departmentId, d.name AS departmentName,
              c.stage, c.expected_join_date AS expectedJoinDate, c.proposed_salary AS proposedSalary,
              c.phone, c.email, c.interviewer, c.notes, c.created_at AS createdAt
       FROM recruitment_candidates c
       JOIN departments d ON d.id = c.department_id
       WHERE c.id = ?`,
      [candidateId]
    );
    if (!cand) throw new NotFoundError('候选人记录不存在');
    if (cand.stage === 'onboarded') {
      throw new ValidationError('该候选人已完成入职建档');
    }

    const empRepo = new SqliteEmployeeRepository(this.engine);
    return this.engine.transaction(() => {
      const profilePromise = empRepo.onboardEmployee(actor, {
        name: cand.name,
        departmentId: cand.departmentId,
        title: cand.position,
        hireDate: cand.expectedJoinDate,
        employmentStatus: 'probation',
        phone: cand.phone,
        email: cand.email,
        baseSalary: Number(cand.proposedSalary),
        createLoginAccount
      });
      this.engine.run("UPDATE recruitment_candidates SET stage = 'onboarded' WHERE id = ?", [
        candidateId
      ]);
      recordAuditLog(
        this.engine,
        actor,
        '招聘转入职建档',
        cand.name,
        `职位：${cand.position}，起薪 ${cand.proposedSalary}`
      );
      return profilePromise;
    });
  }
}
