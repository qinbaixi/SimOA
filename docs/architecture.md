# SimOA 系统架构说明

## 1. 分层与前后端解耦设计

SimOA 采用 **领域核心（`src/core`）+ 基础设施适配器（`src/infrastructure`）+ 应用视图（`src/app`, `src/features`）** 三层结构：

1. **核心契约层（`src/core`）**
   - `types/domain.ts`：定义组织、员工、假勤、审批、薪酬、绩效及会话上下文类型。
   - `permissions.ts`：定义三级 RBAC 页面访问矩阵与 `assertRole()` 权限断言工具。
   - `repositories/index.ts`：定义 `IDataRepositories` 及各领域全异步 `Promise<T>` 接口。
2. **数据适配器层（`src/infrastructure`）**
   - **当前内置实现（`sqlite/`）**：使用 `sql.js`（SQLite 3 WASM）执行真实 SQL 查询与原子事务，通过 `migrations.ts` 进行表结构版本管理，并在写入后自动异步将二进制库快照持久化至 IndexedDB；支持通过 `IDatabaseAdminRepository` 导出或导入标准 `.sqlite` 文件。
   - **远端后端扩展（`http/httpDataProvider.ts`）**：预留 `createHttpDataRepositories()` 适配入口。当后续开发服务端 API 时，设置 `VITE_STORAGE_DRIVER=http` 并补全对应 `fetch` 请求，即可在不修改 UI 层的前提下完成迁移。
3. **表现与多卡片工作区层（`src/app`, `src/components`, `src/features`）**
   - `AppContext.tsx` 管理登录会话、主题/强调色状态、多卡片排列（`single` / `split` / `grid`）及全局 `dataVersion` 跨卡片刷新信号。
   - 样式采用纯原生 CSS Custom Properties（`src/styles/tokens.css`）实现零闪烁主题切换。

## 2. 权限与事务联动

- **双层权限保护**：UI 侧边栏与 `openOrFocusCard()` 拦截未授权页面；仓储方法内部调用 `assertRole(actor, ...)` 校验操作角色与部门归属。
- **跨模块事务联动**：
  - 审批中心同意「请假申请」时，在同一 SQLite 事务内扣减对应假期余额并写入考勤日历。
  - 审批中心同意「试用期转正」时，在同一事务内更新员工花名册用工状态为 `regular` 并写入成长时间轴事件。
  - 管理员在薪酬卡片一键发放月度工资条后，对应月份工资条立即对员工自助端可见。
