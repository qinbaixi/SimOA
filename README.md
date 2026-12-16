# SimOA

**SimOA** 是一款面向成长型团队与非技术日常办公人群的轻量级组织人事与协同办公平台，围绕「分级权限隔离、多页面卡片并行工作区、多主题舒适视觉与本地内置 SQLite 持久化」构建，同时在架构层通过异步仓储接口与未来真实后端服务完全解耦。

## 核心特性

- **分级权限登录与菜单隔离**：
  - **普通员工 (`employee`)**：仅展示个人工作台、个人假勤、本人发起的审批记录及隐私遮罩工资条，免除无关后台干扰。
  - **部门主管 (`manager`)**：开放「我的团队（仅限本部门）」与本部门待审批处理，支持双卡并排对照办公。
  - **最高权限管理员 (`super_admin`)**：唯一可访问全公司组织架构与 360° 员工档案、全员考勤汇总、月度算薪发放、账号权限分配及本地数据库管理页面的角色。
- **卡片式多页面并行工作区**：支持**单卡专注**、**双卡并排**与**多卡平铺 2×2**，每张卡片支持独立滚动、左右换序、单卡放大专注与一键关闭，跨卡片操作实时联动。
- **多主题实时切换**：内置**晨雾白（Light）**、**温润米纸（Warm Paper）**、**静谧夜空（Dark）**三套主题及三组品牌强调色，按登录账号自动保存。
- **内置真实 SQLite 数据库**：基于 `sql.js`（SQLite 3 WASM）在浏览器本地执行真实 SQL 事务、外键约束与版本化表结构迁移，并自动通过 IndexedDB 持久化，支持导出/导入标准 `.sqlite` 备份文件。

## 演示账号

| 角色 | 账号 | 密码 | 权限范围 |
| :--- | :--- | :--- | :--- |
| 最高权限管理员 | `admin` | `123456` | 全公司全部 7 个管理页面与多卡工作区 |
| 部门主管 | `manager` | `123456` | 工作台、市场增长本部门团队、假勤、部门审批与个人工资条 |
| 普通员工 | `employee` | `123456` | 个人工作台、个人假勤、个人发起审批与隐私工资条 |

## 本地运行与测试

```bash
npm install
npm run dev
```

常用命令：

- `npm run dev`：自动同步 `sql-wasm.wasm` 并启动 Vite 开发服务器
- `npm test`：运行 Vitest 仓储层与 SQLite 事务集成测试
- `npm run build`：执行 TypeScript 类型检查与生产构建

## 架构概览

所有页面和交互组件仅依赖 [src/core/repositories/index.ts](src/core/repositories/index.ts) 中定义的异步仓储接口，底层通过 [src/infrastructure/dataProvider.ts](src/infrastructure/dataProvider.ts) 注入适配器（当前为 `SqliteWebAdapter`，后续接入 REST/GraphQL 后端时只需实现 `HttpApiAdapter` 并将环境变量 `VITE_STORAGE_DRIVER` 设为 `http`）。详细设计请参见 [docs/architecture.md](docs/architecture.md)。
