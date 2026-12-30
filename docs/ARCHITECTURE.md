# QQBot 架构说明（大型项目演进版）

> 版本基线：v2.85.46 · 241 个 TS 源文件 / 37 个前端 JS / 95 个测试文件 / 622 条测试 / 134 条群命令 / 117 条 HTTP 路由 / 52 张 MySQL 表。
> 本文件是**架构目标与演进路线**，改动前先读；新增模块操作见 [`ADDING-A-MODULE.md`](./ADDING-A-MODULE.md)。

---

## 一、为什么需要重构（现状痛点）

项目是逐步长出来的，当前能稳定跑，但继续加几十个功能会遇到以下摩擦：

| 痛点 | 现状 | 影响 |
| --- | --- | --- |
| 新功能接线点分散 | 加一个玩法要同时改 `src/registry.ts`、`src/http.ts`、`src/http/misc.ts`、`public/index.html`（nav + tab + TITLES + NAV_GROUPS + switchTab）、`scripts/gen-menu.cjs`、`README.md`、`CHANGELOG.md` | 漏一处就出现「群里能用的命令后台没有」「菜单图画饼」「深链打不开」 |
| 全局命名空间 | `public/js/*.js` 共 38 个文件、约 370 个顶层函数全挂在 `window` 上，`public/index.html` 4981 行 | 变量撞名、加载顺序敏感、无法单测前端、IDE 跳转困难 |
| 数据库层靠 `Object.assign` | `Database.prototype` 挂载 15 个域模块；`NullDatabase` 手写 300+ 空桩；每次加方法两边都要同步 | 漏写 `NullDatabase` 直接 `npm run check` 失败，且方法签名容易漂移 |
| 运行参数校验手写 | `RuntimeSettings` + `applySettingsPatch` 每个字段手写解析 | 新参数容易忘写兼容默认值、忘做越界校验 |
| 打包历史事故 | 增量包按「变化文件」筛，漏掉未变化的 `dist/db/types/ops.js` 导致线上启动崩溃 | 已改为自包含 + require 闭环校验，但需要持续自动化 |

## 二、目标架构（分层 + 模块清单）

```text
┌──────────────────────────────────────────────────────────────┐
│  接入层  Gateway / Webhook / CLI / LocalHttpServer           │
│          ├─ ROUTES（精确路由）                              │
│          └─ FeatureApi（/api/<模块>* 分流）                 │
├──────────────────────────────────────────────────────────────┤
│  模块清单  src/modules/catalog.ts  ← 单一事实来源            │
│    id / commands / apiPatterns / tabs / scripts /            │
│    settingsKeys / tables / register                         │
│    ↕  tests/moduleArchitecture.test.ts 自动守门             │
├──────────────────────────────────────────────────────────────┤
│  业务层  src/features/<module>/                              │
│          纯规则 src/<domain>.ts（无 DB / 无网络，可单测）    │
│          命令   src/features/<module>.ts                     │
│          接口   src/features/<module>api.ts                  │
├──────────────────────────────────────────────────────────────┤
│  数据层  src/db/<domain>/*.ts → Database.prototype           │
│          NullDatabase（桩）/ SettingsStore / 迁移 ensureColumn│
└──────────────────────────────────────────────────────────────┘
```

**核心原则**
1. **纯规则与副作用分离**：随机、权重、解析、校验、文案生成放 `src/<domain>.ts`（不 import DB/网络），方便单测；落库与发消息放 `src/features/`。
2. **一个模块一条清单**：命令、路由、后台页、脚本、配置键、数据表在 `catalog.ts` 登记一次，测试守门保证不遗漏、不重复。
3. **向后兼容优先**：不推翻现有行为、表名、命令名、深链；用「渐进替换（strangler fig）」而不是一次性大重写。
4. **所有删除必须确认、所有写操作白名单**：继续遵守 `tests/deleteConfirm.test.ts` 与各 `api.ts` 的白名单校验。
5. **自包含交付**：每次产出 update/full 包都包含全部 dist + public + 数据文件，并做 require 闭环与关键模块加载校验。

## 三、演进路线（分阶段，每阶段都可独立部署验证）

### ✅ Stage 1：模块清单与架构守门（v2.85.47，已完成）

- 新增 `src/modules/types.ts`、`src/modules/catalog.ts`、`src/modules/index.ts`：12 个模块覆盖 134 条命令、117 条路由、25 个后台 tab、36 个 JS、52 张表。
- `src/registry.ts` 收敛为 `registerAllModules()` 一行调用；新增 `GET /api/modules` 与后台「设置 → 运行配置 → 🧩 功能模块总览」。
- 新增 `tests/moduleArchitecture.test.ts` 5 条守门测试：清单自洽、命令全覆盖、tab/脚本全覆盖、路由全覆盖、接口总览。
- **收益**：写 Stage 1 时守门就立刻抓出了 2.85.44/45「小游戏」菜单合并后遗留的 2 个失效 tab 声明，证明清单能防止长期漂移。

### ⏳ Stage 2：前端模块化和去全局化（建议下一步）

目标：不再往 `public/index.html` 塞上千行 HTML、不再往 `window` 加顶层函数。

1. **后台页面模板拆分**：将 `public/index.html` 的 `<section class="tab" id="tab-*">` 按模块拆到 `public/views/<module>.html`，由 `public/js/core.js` 启动时按清单加载（`fetch('/views/<module>.html')` 并注入容器）；保留单文件降级以防预览失败。
2. **统一前端命名空间**：新脚本一律用 `window.QQBot.modules[<id>] = {...}` 或 IIFE 暴露单一对象，禁止新增顶层全局函数；存量 37 个 JS 按模块逐批收敛，不一次性改完。
3. **统一 API 客户端与状态层**：把散落在各 JS 的 `api()` 错误处理、加载态、分页参数收敛到 `public/js/core.js` 的 `QQBot.api` / `QQBot.store`。
4. **模块懒加载**：按 `data-tab` 仅在首次打开该页时加载其 JS，减少首屏 37 个脚本阻塞。

### ⏳ Stage 3：数据层接口化与 NullDatabase 自动生成

1. 按域定义 `Repository` 接口（`src/db/contracts/*.ts`），`Database` 实现与 `NullDatabase` 桩都从接口派生，避免漏写空实现。
2. 把 `src/db/ddl.ts` 的 52 张表定义与 `deploy/schema.sql` 统一成单一生成源，消灭双份手写漂移。
3. 为高频跨表口径（总积分、跨群同人、成员在群状态）建立领域服务，禁止各功能自己拼 SQL。

### ⏳ Stage 4：声明式配置与表单生成

1. `RuntimeSettings` 的每个字段声明类型、上下限、默认值与中文名，由同一份 schema 驱动 `applySettingsPatch` 校验与后台表单渲染。
2. 新增运行参数只需加一处 schema，不再同时改 types / patch / index.html / overview.js。

### ⏳ Stage 5：交付与运维自动化

- `scripts/check-architecture.mjs` 汇总：模块清单校验 + 前端语法 + require 闭环 + 删除确认守门 + 单元测试，作为 `npm run check` 的统一入口。
- 部署包生成与校验完全脚本化，杜绝 1940 包那种缺失未变化模块的事故重演。

## 四、当前阶段怎么加功能

见 [`ADDING-A-MODULE.md`](./ADDING-A-MODULE.md)：按 7 步接线，并用 `npm run check && npm test` 确认架构守门通过。
