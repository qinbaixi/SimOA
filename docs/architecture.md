# SimOA 系统架构说明

## 1. 分层与前后端解耦设计

SimOA 采用 **领域核心（`src/core`）+ 基础设施适配器（`src/infrastructure`）+ 应用视图（`src/app`, `src/features`）** 三层解耦架构，便于后续平滑衔接服务端接口：

1. **核心契约层（`src/core`）**
   - `types/domain.ts`：定义组织部门、员工 360° 档案、调薪台账、候选人招聘管线、假勤日历、统一审批流、薪酬明细与草稿核算、OKR 目标、公告通知及审计日志等领域类型。
   - `permissions.ts`：定义三级 RBAC 页面访问矩阵（`employee` / `manager` / `super_admin`）、角色菜单边界与 `assertRole()` 权限断言工具。
   - `repositories/index.ts`：定义 `IDataRepositories` 聚合接口，包含 `auth`、`organization`、`employees`、`attendance`、`approvals`、`payroll`、`performance`、`announcements`、`recruitment`、`notifications`、`analytics` 与 `databaseAdmin` 共 12 个全异步仓储契约。

2. **数据适配器层（`src/infrastructure`）**
   - **本地 SQLite WASM 实现（`sqlite/`）**：使用 `sql.js` 执行标准 SQL 与嵌套安全事务（支持顶层事务与 `SAVEPOINT` 嵌套保存点），写入后自动将二进制库快照异步持久化至浏览器的 IndexedDB。支持导出及导入标准 `.sqlite` 文件进行跨设备迁移。
   - **远端 HTTP 扩展入口（`http/httpDataProvider.ts`）**：预留 `createHttpDataRepositories()` 适配层，待后续接入正式后端 REST/GraphQL 接口时，只需在 `dataProvider.ts` 中启用对应驱动即可无痛替换，无需改写任何页面组件。

3. **表现层与多卡片工作区（`src/app`, `src/components`, `src/features`）**
   - `AppContext.tsx` 统一管理登录会话、个人视觉偏好（`theme` / `accent`）、多卡片排版模式（`single` / `split` / `grid`）、全局 `⌘K` 命令面板、证明打印预览模态框及跨卡片刷新信号（`dataVersion`）。
   - 样式采用纯原生 CSS Custom Properties（`src/styles/tokens.css`, `layout.css`, `components.css`），原生支持「晨雾白」「温润米纸」「静谧夜空」与三套品牌强调色零闪烁切换，并针对工资条及电子证明优化了 `@media print` 打印样式。

## 2. SQLite Schema v2 与兼容迁移机制

数据库迁移模块（`src/infrastructure/sqlite/migrations.ts`）当前版本为 **`CURRENT_SCHEMA_VERSION = 2`**：

- **向后兼容迁移（v1 → v2）**：
  - 导入或加载 v1 快照时，自动在 `PRAGMA foreign_keys = OFF` 与事务保护下重建 `approval_requests` 表以扩展 `status` 约束（增加 `'withdrawn'` 已撤回状态），同时保留原有业务记录不丢失。
- **V2 新增核心业务表**：
  - `announcements`：企业公告内容、置顶状态与成员已读回执列表（`read_by_json`）。
  - `salary_adjustments`：员工历史调薪记录，关联操作人与生效日期。
  - `recruitment_candidates`：招聘候选人阶段管线（`screening` → `interview` → `offer` → `preboarding` → `onboarded`）。
  - `notifications`：面向具体账号的异步消息中心（审批提醒、入职播报、发薪通知等）。
  - `audit_logs`：系统关键写操作（权限调整、入离职、调薪、算薪发布、模板变更等）审计日志表。
- **幂等增量初始化（`seedV2DemoData`）**：无论全新初始化或由 v1 迁移升级，均会幂等补充 V2 演示数据（扩展审批模板、已批准在职证明、初始公告与候选人列表等），确保旧备份导入后依然开箱可用。

## 3. 权限隔离与跨模块事务联动

- **双层安全边界**：
  - **部门子树隔离**：`manager` 角色访问组织、团队、考勤汇总、绩效 OKR 及待审列表时，均基于所属部门及其下属子部门树过滤；并在审批层明确阻止部门主管审批本人发起的申请。
  - **敏感信息屏蔽**：普通员工仅可访问脱敏后的 `listColleagueDirectory()`（仅含联络与在岗状态，不返回任何薪酬字段），管理端全员花名册、招聘管线、全员算薪、人力洞察及系统审计中心严格限制仅 `super_admin` 可调用。
- **核心跨模块联动**：
  - **假勤审批联动**：请假通过自动扣减额度并写入连续多日考勤状态；「异常补卡」通过自动修正对应工作日考勤异常记录；「出差外出」同步更新外出日程状态。
  - **人事转正与转岗联动**：同意试用期转正或跨部门调岗后，同步更新 `employees` 主档、追加 `employee_events` 档案大事记。
  - **招聘一键转正式建档**：候选人由「待入职」转入职时，在同一事务内调用 `onboardEmployee` 创建正式档案、首期劳动合同、当年假期余额与可选登录账号，并更新候选人状态为 `onboarded`。
  - **薪酬草稿核算与发布**：支持在草稿批次直接微调员工绩效奖金并重算应发/个税/实发；确认发薪后生成并公开全员当月工资条且同步推送站内通知。
