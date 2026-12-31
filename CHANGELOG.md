# 变更记录

## 2.85.61 (2026-12-31)

- **后台前端旧模块全部退役，Vue 3 单一实现（原 11726 行 `web/src/modules/*.ts` 全删）**：
  - 最后一批 `server.ts`（3013 行：服务器十子页）转为 Vue SFC：`TabServer.vue` 外壳 + `views/server/` 十个子组件（概况 / 玩家 BJ 面板 / 排行榜 / 展示群 / 群内命令 / 公会 + 公会战 / MC 绑定 / 群服互通 / MCSM / 兑换南瓜币），`tabs.serverTab` 与左侧子菜单、`?svtab=` 深链、页签标题覆盖全部联动；MCSM iframe 状态跨切换保留（不丢登录态）。
  - 新增共享组件 `ui/DataPicker.vue`：替代旧 `data-pick` 全局机制（attachAnyPicker / createMemberPicker），member 走分页搜索（范围筛选 / 加载更多 / 滚动续页 / ↑↓ 回车键盘导航），group / groupcode / player / guild 一次拉取本地过滤；MC 绑定表单（选群友 / 选玩家带 UUID 平台回填）与公会拉人接入。新增 `utils/table.ts`（表格排序 / 分页 / localStorage 偏好，兼容旧 `qqbot.tbl.*` 键）。
  - 删除按需加载器 `web/src/router/index.ts` 与全部 `web/src/modules/*.ts`（activity / chat / commands / gallery / mcitems / mcres / members / overview / play / send / server / shared）；grep 确认后台不再有 `$()` / `innerHTML` / `window.S` / `@ts-nocheck` 残留（仅 BJ 面板 Shadow DOM 挂载有意保留）。
  - README 同步改写前端架构说明（统一分页 / 表格 / 小游戏 / 手机兼容开关的新实现位置）。
- **README 全面压缩重写**：1352 行 / 405KB → 301 行 / 26KB，砍掉表格对齐填充与历史沿革式描述，保留快速上手、功能概览、命令分类表、接口分组、数据库表组、部署与 FAQ；细节指引到 `deploy/README.md` 与后台「模块中心」。
- **修复切页签报 `ctx.deactivate is not a function`**：编译器给 `<component :is>` 自动补 `key:0`，全部页签的 KeepAlive 缓存撞同一个槽，切页签时拿 A 页缓存实例 patch B 页 vnode 必炸；`App.vue` 给动态组件显式绑 `:key="tabs.currentTab"`（每页签独立缓存槽，顺便保证页签状态各自保留）。已用无头浏览器逐一切换全部 26 个页签验证 0 报错。

## 2.85.60 (2026-12-31)

- **彻底根治 Vue `nextSibling` 崩溃与菜单/服务器页加载失败（静态外壳隔离架构）**：
  - 根因：26 个页面骨架由 Vue 运行期渲染，而旧 TS 模块直接 `innerHTML` / `classList` / `appendChild` 修改同一棵 DOM，两侧争抢锚点导致 mount / patch 阶段 `nextSibling` 为 null。
  - 新增 `scripts/sync-shell.mjs`：构建期把 `App.vue` + `Tab*.vue` 的纯静态 `<template>` 展开同步为 `public/index.html`（4901 行 DOM，零指令 / 零插值）；改外壳仍改 SFC，`npm run build:vue` 自动同步。
  - `main.ts` 只挂载唯一 Vue app（模块中心）到独立 `#vueRoot-vue-modules` 容器，且 `bootShared()` 先于挂载；`TabVueModules.vue` 恢复为静态挂载点。Vue 渲染器与旧模块 DOM 零交集，同时消除「后台公共脚本 core.js 未加载」。
  - 守门测试同步更新；CDP 实测 6 个菜单切换全部正常、0 报错、按需 chunk 正常加载，640/640 通过。

## 2.85.59 (2026-12-31)

- **修复菜单点击全部无反应 + 首屏概览空白**：全量 Vue 化时把侧栏 `.nav-item[data-tab]` 与 `[data-go]` 的点击绑定误放进按需加载的 `gallery.ts`，未进过图库页时菜单从未绑定事件；迁回常驻 `shared.ts` 的 `tabInit()`。同步补回 `TabOverview.vue` 默认 `class="tab active"`（旧版 index.html 有，迁移时丢失），首屏不再空白。新增守门测试禁止全局菜单绑定散落进按需模块。

## 2.85.58 (2026-12-31)

- **修复模块中心启动期仍报「后台公共脚本 core.js 未加载」**：`main.ts` 此前先挂载独立的模块中心 Vue app，其 `onMounted` 立即调用 `api('/api/modules')`，早于 `bootShared()` 挂载 `window.api`；调整为 `createApp(App).mount('#app') → bootShared() → createApp(ModuleCenter).mount(...)`，并在 `tests/frontendAssetSync.test.ts` 增加顺序守门。

## 2.85.57 (2026-12-31)

- **补发 2.85.56 的构建产物修正**：2.85.56 提交时 `web/src/api/client.ts` 被验证脚本还原成含 `prompt()` 兜底的旧版，导致线上包仍带会挂死渲染器的代码；本次重新回退为纯桥接实现并重编 `public/app/vue-app.js`，浏览器截图与 637 项测试全部通过。

## 2.85.56 (2026-12-31)

- **修复 2.85.55 引入的 Vue 挂载期渲染器挂死 / nextSibling 残留**：
  - 二分定位到 `web/src/api/client.ts` 新增的 `prompt()` / 自带 fetch 兜底会在启动期意外弹原生对话框，使浏览器（尤其无头 / 受限环境）渲染器挂死并表现为 `mount` 阶段 `nextSibling` 异常；回退到纯桥接实现（不弹 `prompt`、不绕过 core.js 鉴权）。
  - 保留 `web/src/modules/shared.ts` 的提前挂 `S.api` 与 `QQBotSharedReady` 延迟加载修复，启动期不会再出现「后台公共脚本 core.js 未加载」。
  - 更新 `tests/frontendAssetSync.test.ts` 守门：确认 `S.api` 先于 `tabInit()` 挂载，且 API 客户端不含原生 `prompt` / 独立 `fetch`。

## 2.85.55 (2026-12-31)

- **修复启动期「后台公共脚本 core.js 未加载」与 Vue `nextSibling` 崩溃**：
  - `web/src/api/client.ts` 自带 `fetch` + `X-Local-Token` 兜底，不再依赖 `window.api` 的加载顺序；
  - `web/src/modules/shared.ts` 在 `bootShared()` 最开头即挂 `S.api / showAlert / uiConfirm / uiPrompt / esc`，`tabInit()` 期间的模块加载请求延后到 `QQBotSharedReady = true` 后由 `pendingEnsureTab` 统一触发；
  - 新增守门测试检查 `S.api` 挂载早于 `tabInit()` 与客户端 fetch 兜底，测试 637/637 通过。
- 注：控制台里的 `MutationEvent is not defined` / `Tampermonkey sandbox preparation failed` 来自油猴 BETA 扩展与新版 Chromium 移除同步 MutationEvent，非后台代码问题。

## 2.85.54 (2026-12-31)

- **深度优化：模块细分、标准 Vue 能力层补齐与重大渲染修复**：
  - **修复 `App.vue` 顶层 `<template v-once>` 导致整页空白的重大隐患**：Vue 3 将嵌套 `<template v-once>` 当原生模板元素处理，后台 DOM 实际未挂载；改为直接以 `<div class="app">` 作根，CDP 实测 `?tab=mcres` 完整渲染、控制台 0 错误。
  - **模块进一步细分**：把 `mcres`（275 行）与 `mcitems`（37 行）从 3333 行的 `server.ts` 拆为独立按需模块，Vite 拆出 11 个 chunk；进「资源导航」只加载 7.7KB、进「全物品查询」只加载 0.9KB，不再下载整个 105KB 服务器模块。
  - **补齐标准 Vue 结构**：新增 `utils/format.ts`、`composables/useApi.ts`、`ui/StatCard.vue`，`DataPanel.vue` 归入 `ui/`，模块中心复用 StatCard；配 `@/*` 别名与 SCSS `_variables.scss`。
  - **清理**：移除 `docs/*.md` 自动附加的 AIGC 头与重复 CRLF；架构文档标注 `public/bj-portal` / `public/mc-items` 为外部静态嵌入页（源码不在本仓库，保持原样）。
- 测试 636/636 通过，自包含补丁包含 11 个 chunk 与 `dist/db/types/ops.js`。

## 2.85.53 (2026-12-31)

- **前端整理为标准 Vue 3 + TS + SCSS 目录结构并清理乱放文件**：
  - `web/src` 收敛为标准结构：`api/client.ts`（core 桥接）、`components/DataPanel.vue`、`modules/shared.ts` + 9 个按需模块、`router/index.ts`（动态 import）、`styles/_variables.scss` + `base.scss` + `admin.scss`、`types/env.d.ts` + `api.d.ts`、`views/Tab*.vue` + `ModuleCenter.vue`、`App.vue`、`main.ts`；vite / tsconfig 配 `@/*` 别名，主题变量抽 `_variables.scss` 由 `admin.scss` `@use` 引入。
  - 清理多余/乱放文件：功能全景图 `feature-map.html/png` 与根目录参考文件（`QQ绑定.png`、`本地程序对接官方QQ机器人.miora`）移入 `docs/`；`public/` 仅保留运行时资源；删除旧 `legacy/pages/runtime.ts` 路径，全部引用与守门测试同步。
  - 浏览器 CDP 实测首屏仅加载 `overview` chunk、26 个页面切换 0 错误，按需 chunk 共 9 个；`npm run check` / `build` / `build:vue` / `npm test` 636/636 通过。

## 2.85.52 (2026-12-31)

- **前端按功能模块封装 + 按需加载 + 全量 TS/SCSS/Vue 检查与无用代码清理**：
  - 删除单体 `web/src/legacy/all.ts`（11807 行）与 `public/admin.css`；37 个旧脚本按职责拆进 `web/src/legacy/shared.ts`（常驻 core/hmac/pager/unitable/main）+ 9 个功能模块 `web/src/legacy/modules/*.ts`，由 `web/src/modules-loader.ts` 通过动态 `import()` 按 tab 懒加载，首屏仅 272KB 主包 + 10KB overview chunk，进哪个页才加载对应 `public/app/chunks/*.js`。
  - 修复模块拆分后的 4 处跨模块直接调用（`loadLogs` / `startLogTimer` / `loadMembers` / `loadUsage` 改走 `S.xxx?.()` 桥接，少数首屏依赖在 `TAB_DEPENDS_ON` 声明），CDP 实测 26 个页面切换与初始懒加载 0 控制台错误。
  - 样式统一为 `web/src/styles/base.scss` + `admin.scss` 并编译进 `app/vue-app.css`；`/admin.css` 仅作旧缓存回退。
  - 清理 `.gitignore` 重复条目；全部守门测试改为读拆分后的 TS 模块，新增主包不含业务模块、9 个按需 chunk、SCSS 产物与无裸 JS 守门；636/636 通过。架构文档 `docs/ARCHITECTURE.md` / `docs/ADDING-A-MODULE.md` 同步更新。
## 2.85.51 (2026-12-31)

- **前端全量 TypeScript 收口（与后端 241 个 TS 文件统一）**：
  - 将原 `public/js/` 下 37 个裸脚本（11726 行）按加载顺序语义等价合并进 `web/src/legacy/all.ts`（`// @ts-nocheck` 过渡宿主，封装 `bootLegacy()` 在 Vue `app.mount('#app')` 后启动），由 Vite 统一编译进 `public/app/vue-app.js`；**删除 `public/js/` 目录，`public/index.html` 仅 17 行 Vue 壳，浏览器不再加载任何裸 JS**，云端依旧解压即跑。
  - `npm run check` 增加 `tsc --noEmit -p web/tsconfig.json`；`web/src/env.d.ts` 声明 SFC 模块，前端 TS 类型检查正式生效；顺手修掉 `activity-schedule.js` 中遗留的未定义 `loadSchTargets()` 调用。
  - 模块清单 `scripts` 字段改为登记前端 TS/SFC 源码；同步更新 `tests/moduleArchitecture.test.ts`、`tests/frontendAssetSync.test.ts`、`tests/deleteConfirm.test.ts`、`tests/customMarkdownText.test.ts`、`tests/mediaSign.test.ts`、`tests/http.test.ts` 与 `docs/ARCHITECTURE.md` / `docs/ADDING-A-MODULE.md`，636/636 全过。

## 2.85.50 (2026-12-31)

- **前端 JS 同步体检与自动守门**：
  - 修复 `public/index.html` 中 `pumpkin.js?v=2.85.32` 硬编码旧版本号（绕过 `assetVersion` 自动注入，可能导致浏览器缓存旧版南瓜币页面），改为统一走 `?v=<assetVersion>`。
  - 删除历史冗余副本 `public/js/fun.js`（其全部 6 个函数已在 `minigames.js` 中同名实现，2.85.44 起已无引用）。
  - 新增 `tests/frontendAssetSync.test.ts` 四项守门：JS 文件与引用一一对应且无硬编码旧版本号、Vue 全量壳与 26 个 SFC 编译完整、213 处 `/api/` 调用全部匹配后端路由表、749 处 DOM id 引用全部在 Vue 模板或动态生成 HTML 中有定义；后续任何「没更新的 JS 代码」会在测试阶段直接报错。

## 2.85.49 (2026-12-31)

- **后台全量 Vue 3 重构（不再双轨）**：4981 行单体 `public/index.html` 瘦身为 54 行纯 Vue 壳（`<div id="app">` + 原脚本引用）；外壳（侧栏 / 页签 / 主题 / Token / 抽屉 / 登录 / 消息气泡）抽为 `web/src/App.vue`，**26 个后台页全部拆为 `web/src/pages/Tab*.vue` SFC**，构建产物 `public/app/vue-app.js`（239KB / gzip 71KB）+ `vue-app.css` 随自包含补丁包分发，云端解压即跑、零构建。
  - Vue 脚本在旧 JS 之前同步挂载全部 DOM，所有元素 id 与旧 JS 完全一致；`App.vue` 用 MutationObserver 观察 `.tab.active` 同步 `currentTab`，旧 37 个 JS 的初始化与事件绑定零退化，`core.js` 的 `switchTab` / 页签 / 折叠 / 主题 / 令牌逻辑原样运行。
  - 13 处 `{{` LaTeX 语法按钮转义为 HTML 实体，避免 Vue 模板插值冲突且 `data-md-insert` 原值不变。
  - 架构守门 `tests/moduleArchitecture.test.ts` 改为全量 Vue 校验（Vue 壳 + 26 SFC 全部挂载 + 模块清单全覆盖），并补登记 `pumpkin.js`；测试 631/631 全过。
  - 文档：`docs/ARCHITECTURE.md`、`docs/ADDING-A-MODULE.md` 同步为全量 Vue 架构说明；新增 `docs/vue-full-overview.png` 与 `docs/vue-module-center.png` 页面截图。

## 2.85.48 (2026-12-31)

- **大型项目重构 Stage 2：Vue 3 + Vite 双轨接入（新页面 SFC，旧页面零改动，云端解压即跑）**：
  - 新增 `web/` 工程（Vue 3 + Vite 6 + `@vitejs/plugin-vue`），IIFE 构建到 `public/app/vue-app.js`（77KB / gzip 31KB）与 `vue-app.css`，随自包含补丁包一起发；云端**不需要 npm install / 不跑构建**。`npm run build:vue` 已接入 `scripts/package-patch.sh`。
  - `web/src/runtime.ts` 桥接旧后台 `core.js` 的 `api` / `showAlert` / `uiConfirm`，复用同一套 token、短时签名、登录弹窗与深浅主题；样式只用既有 CSS 变量。
  - 新增可复用声明式组件 `web/src/components/DataPanel.vue`（统一搜索、列排序、分页、空态），后续新页面只声明 columns/rows；首个 SFC 页面「🧩 模块中心」（`tab-vue-modules`）同源 `/api/modules`，展示 12 模块 / 134 命令 / 60 API / 26 后台页 / 36 JS / 52 表与架构校验状态、分组筛选、明细展开。
  - 路由与版本：`/app/*` 静态出口 + `computeAssetVersion` 纳入 Vue 产物；`switchTab` 通过 `window.QQBotVue.has/mount` 桥接；模块清单补 `description` 与 `vuePages` 字段；`tests/moduleArchitecture.test.ts` 新增 Vue 双轨守门（产物/注册表/挂载点一致性）。
  - 文档：`docs/ARCHITECTURE.md`、`docs/ADDING-A-MODULE.md` 增补 Vue 页面开发流程。测试 631/631 全过。

## 2.85.47 (2026-12-31)

- **大型项目架构重构 · Stage 1：功能模块清单与架构守门**：
  - 新增 `src/modules/types.ts` / `catalog.ts` / `index.ts`：12 个模块统一登记 134 条命令、117 条 HTTP 路由、25 个后台 tab、36 个前端脚本、运行参数键与 52 张表，作为单一事实来源；`src/registry.ts` 收敛为 `registerAllModules()` 调用。
  - 新增 `GET /api/modules` 与后台「设置 → 运行配置 → 🧩 功能模块总览」，实时展示模块规模与架构校验结果。
  - 新增 `tests/moduleArchitecture.test.ts` 五项守门测试（清单自洽、命令全覆盖、tab/脚本全覆盖、路由全覆盖、接口总览）；写清单时立刻发现并修正 2.85.44/45「小游戏」菜单合并后遗留的 2 个失效 tab 声明。
  - 新增 `docs/ARCHITECTURE.md`（现状痛点、目标分层、Stage 1~5 渐进演进路线）与 `docs/ADDING-A-MODULE.md`（新增功能 7 步接线与守门说明）；后续加功能只需在 `catalog.ts` 登记一处，不再分散改 6~8 个文件。

## 2.85.46 (2026-12-30)

- **全站统一分页样式，抽出公共分页组件**：
  - 以「群友档案」分页为唯一基准，新增 `public/js/pager.js`（`Pager.html` / `Pager.replace` / `Pager.attach` / `Pager.paint` / `Pager.sizeOptions`）与 `.pg-bar` 统一样式：左侧「共 N 条 · 第 X–Y 条」、右侧每页条数下拉 + « / ‹ 上一页 / 当前页 / 下一页 › / »。
  - 群友档案、MC 三表、好感榜/流水、南瓜币积分榜与兑换记录、签到积分榜、活动报名名单、海龟汤题库、戳一戳文案库、消息记录卡片、消息/AI/事件/运行日志以及 `unitable.js` 动态表格分页全部接入公共组件，清除 `.tbl-pager` / `.sch-pager` / `.pe-pager` / `.uni-pager` / `.msg-card-pager` 等各自为政的旧样式。
  - 同步更新 README.md。

## 2.85.45 (2026-12-30)

- **已有独立后台菜单整页迁入「小游戏」，删除外边菜单与跳转按钮**：
  - 海龟汤、戳一戳、心动物语、运势四套完整管理界面整页迁入「群玩法 → 🎲 小游戏」对应子页签（配置 / 题库 / 对局 / 文案库 / 角色剧情 / 今日榜等全部保留、可直接操作），左侧外边的独立菜单与顶部页签一并移除，小游戏内所有「打开 xxx 完整页 →」按钮也全部清除。
  - 旧深链 `?tab=soup/poke/love/fortune/fun` 与浏览器已保存的旧页签自动映射到「小游戏」对应子页，`/api/minigames/overview` 的 `catalog.links` 同步改为子页标识；同步更新 README.md。

## 2.85.44 (2026-12-30)

- **后台「群玩法 → 小游戏」统一菜单，收齐全部玩法并补齐缺失界面**：
  - 左侧原「🎮 趣味玩法」升级为「🎲 小游戏」，18 个子页签：总览、赛马押注、幸运转盘、数字炸弹、群投票、群宠物、结缘、成就徽章、钓鱼、抽卡、成语接龙、真心话、每日塔罗、骰子猜拳、海龟汤、戳一戳、心动物语、运势抽签；旧 `?tab=fun` 自动跳转，新增 `?tab=minigames&mgsub=<子页>` 深链，顶部页签标题跟随当前子页显示。
  - 新增 `GET /api/minigames/overview`（`src/features/minigamesapi.ts`）：聚合真实玩法目录（鱼种、20 张卡池与稀有度权重、成语/真心话/塔罗题库、转盘奖池、宠物形态、14 个成就、已有独立页跳转入口）、运行参数、相关数据表真实计数与小游戏命令调用热度；不造假数据，数据库未启用回 503。`src/features/games.ts` 导出 `IDIOMS` / `TRUTHS` 供目录展示。
  - 原先没有后台界面的玩法（钓鱼、抽卡、成语、真心话、塔罗、骰子、数字炸弹等）直接在小游戏菜单内补齐目录、参数与玩法速查；已有完整管理页的海龟汤、戳一戳、心动物语、运势提供简版概览与跳转入口。赛马/投票/宠物/结缘/转盘流水与每日玩法播报、欢迎卡配置一并迁入。
  - 补 `tests/minigamesapi.test.ts`，全量测试 625/625。

## 2.85.43 (2026-12-30)

- **一键修复云端已写坏的历史群友档案（`POST /api/members/repair` + 后台「🔧 修复错标与 QQ 号」）**：
  - 新代码只防后续误标，不会自动改写云端库里已被标「已退出 / 没 QQ 号」的历史行；本补丁提供幂等的一键修复入口，部署后点一次即可把云端现有数据修正。
  - 修复内容：本群有发言记录（`message_count > 0`）或近 30 天活跃却被标 `in_group=0` 的行改回在群；从 `bot_members`、同 openid 其他群 `bot_member_groups` 与 `qun:<QQ号>` 占位行（按本群/跨群名片一对一认领）回填 QQ 号；迁移占位行上的 `mc_bindings` / `mc_players` / `mc_quota` 到真实 openid（`UPDATE IGNORE`，有冲突残留则保留占位不删）后清理占位行。
  - 补 `tests/memberProfileRepair.test.ts`；本机真实库 SQL 冒烟通过（合并 75 个占位、回填 300+ QQ 号），全量测试 622/622。

## 2.85.42 (2026-12-30)

- **名单对账加「明明在群」保护 + 跨群名片认领（避免 werqa 这类在群成员被误标退群）**：
  - 根因：Q群名单按群名片、机器人按 openid，没绑 QQ 号时同一个人会被当成两份档案，对账时真实在群且有发言记录的成员因名单没对上被误标「已退出」。
  - `markMissingQunUins` / `markMissingMembers` 标退群前排除「本群有发言记录（message_count > 0）或近 30 天活跃」的成员——还在群里发言的人绝不会因为名单没对上被标退群。
  - `importQunMembers` 认领候选增加「同 openid 其他群的群名片」（`otherCards`），认领顺序为 已有 QQ 号 → 本群群名片 → 跨群群名片 → 全局昵称，一对一认领，避免生成 `qun:<QQ号>` 占位造成同人分裂。
  - 补 werqa 场景测试，全量 621/621 通过。

## 2.85.41 (2026-12-30)

- **跨群同人识别加固（避免「不同群不同昵称 / 某群缺 QQ 号」被误标已退群）**：
  - `importQunMembers` 认领候选改用**本群群名片** `member_groups.group_card` 优先（此前误用全局 `members.group_name`，跨群昵称不同时认领失败会生成 `qun:<QQ号>` 占位档案，与真实 openid 档案分裂，导致其中一份被误标退群）。
  - `markMissingQunUins` 对账前先从全库 `bot_members` 与**同 openid 其他群的 `bot_member_groups`** 回填缺失的 `qq_uin`，再按 QQ 号 + openid 认人；只标本群真正缺席者，其他群状态不受影响。
  - 补跨群同人不同昵称的测试，全量 620/620 通过。

## 2.85.40 (2026-12-30)

- **修复分多次「从 Q群 导入」（每页 41 人）时每批都误标已退群的问题**：
  - 根因：旧版单次导入里按批次做 `NOT IN` 对账，每一批都会把其他批刚标「在群」的人重新标「已退出」；且退群事件对未建档的人直接 INSERT `in_group=0` 造出幽灵「已退出」行（线上 4 条已备份清理）。
  - 改为「累积导入 → 全部完成后统一对账」：新增 `src/features/qunImportSession.ts` 按群累积每次导入的 QQ 号与 openid；单次导入只正向标「在群」并更新本群 `group_card`，不判退群；后台新增「✅ 全部导入完成，统一标记退群」按钮（带确认框）调 `POST /api/members/qun/import` `{action:"reconcile"}`，用 `markMissingQunUins` 按完整名单一次性算缺席者再按缺席 id 更新，只影响当前群，同一 QQ 号跨群 / 不同群昵称按 QQ 号 + openid 认人不误标，名单不足 10 人跳过。
  - 官方名单同步 `markMissingMembers` 同步改为「先按完整名单算缺席，再按缺席 IN 更新」（不再分批 NOT IN 互相覆盖），名单为空/过少自动跳过；`markMemberLeft` 不再为从未建档的人凭空造「已退出」行；`ensureMembers` 不再拿单群昵称覆盖全局 `members.name/group_name`，昵称按群存 `member_groups.group_card`。
  - 补 `tests/qunImportReconcile.test.ts`（82 人分两批导入累积、只标本群缺席者、QQ 号认人、名单过少跳过），更新 `tests/qunHttp.test.ts`，全量 619/619 通过。

## 2.85.39 (2026-12-30)

- **群友头像支持手工上传（解决官方 40184001 无好友关系）**：
  - 详情抽屉新增「📷 上传头像」按钮（选图 ≤4MB），后端 `POST /api/member/avatar/upload` 按文件头校验 png/jpg/gif/webp、压到 200KB 内、落盘 `public/avatars/manual/<sha1(openid)>.<ext>`，并在 `bot_members.avatar` 写入 `local:/avatars/manual/…`。
  - 头像读取新增本地引用白名单（严格 40 位十六进制文件名，防路径穿越），`/api/member/avatar` 直接读本地文件不走外网；`setMemberAvatar` 改为 upsert，手工上传不依赖成员行已存在；「🔄 刷新头像」失败提示补充可改用上传。
  - 本地库端到端验证上传 → 签名读取返回 200 image/png；测试 617/617 通过。

## 2.85.38 (2026-12-29)

- **群友档案接入真实 QQ 头像**：
  - 采集：消息上下文新增 `avatar` 与 `mentionAvatars`，`bot_members` 新增 `avatar VARCHAR(1000)`（启动时 `ensureColumn` 自动补列，无需迁移）；收到群聊 / 私聊消息时自动保存 `author.avatar` 与被 @ 成员的 `mentions[].avatar`，老数据为空时保持首字母色块。
  - 展示：群友档案列表与详情抽屉改为显示真实头像，裂图或缺失自动回退首字母色块；新增 `GET /api/member/avatar?openid=…&exp=&sig=` 短时签名代理，首次抓取缓存到 `public/avatars/`，只允许 `*.qlogo.cn` / `*.qq.com` 防 SSRF，按文件头识别真实图片格式，缓存目录已加入 `.gitignore` 与打包排除。
  - 刷新：详情抽屉新增「🔄 刷新头像」、群内新增 `/头像 [openid]`（别名 `/刷新头像`、`/avatar`），走官方 `GET /v2/users/{openid}/info` 主动更新（40184001 需好友关系时如实提示）；`/我的资料` 同步回显头像链接与 Markdown 图。
  - 测试：新增 `tests/memberAvatar.test.ts`（白名单 / 文件头 / 消息上下文采集），更新 `official-latest.test.ts`，全量 617/617 通过；本地库端到端验证头像代理返回 200 image/png 并落盘缓存。

## 2.85.37 (2026-12-29)

- **图库全选旁新增「🗑 删除（选中）」批量删除**：勾选后可一次删除多条图库条目（删除前弹确认框，说明本地上传会连磁盘文件一起删、外链只删登记）；新增 `POST /api/greeting/delete-batch`（最多 500 条、id 去重、逐条删记录与本地文件、失败逐条返回），勾选框提示同步更新；补批量删除测试与删除确认守门测试。

## 2.85.36 (2026-12-29)

- **连续刷屏支持分段规则（可增删多段、窗口分钟 / 条数 / 禁言秒数均可改）**：
  - 新增 `src/floodTiers.ts` 纯规则层：`FloodTier = { minutes, count, muteSeconds }`，默认预置「4 条 / 3 分钟 → 禁言 60 秒」「6 条 / 10 分钟 → 禁言 300 秒」；支持数组 / JSON / 每行「分钟,条数,秒数」解析，最多 10 段，同时命中多段取窗口最长的一段。
  - `RuntimeSettings.repeat.floodTiers` 落 `bot_settings.runtime.repeat`（无需新表 / 迁移），`applySettingsPatch` 校验窗口 1~1440 分钟、条数 2~200、禁言 1~2592000 秒，非法值整批拒绝。
  - `createModerationPlugin` 记录最大窗口内的消息时间并按各段过滤，命中分段直接禁言（写违规记录与禁言审计、群里提示「分段刷屏：N 分钟发 M 条」），命令不计入刷屏；全局 `repeat.enabled` 总开关控制。
  - 后台「设置 → 参数设置 → 自动禁言」新增分段列表：每行可改分钟 / 条数 / 禁言秒数，支持「➕ 添加一段」「载入示例」与逐段删除（带确认框），全删即关闭分段规则。
  - 新增 `tests/floodTiers.test.ts`（4 条，含插件实测），`npm test` 613/613 全过；无头 Edge 截图核对参数页分段列表无硬伤。

## 2.85.35 (2026-12-29)

- **活动：报名选项扩展（旁观 / 评委 / 自定义、启停、多选）+ 单选群改多选**：
  - 新增 `src/activityOptions.ts` 纯规则层：内置「参赛 / 旁观 / 评委」（默认仅启用参赛，老活动与 `/报名 编号 备注` 行为不变），每项可独立启停、设置「占名额」（旁观 / 评委默认不占名额），支持自由添加最多 12 个自定义选项与删除；兼容别名（参加/选手、观众/围观、裁判/评审）与老数据（空 options 按参赛）。
  - 数据库：`bot_activities.signup_options`、`bot_activity_templates.signup_options`（选项 JSON）与 `bot_activity_signups.options`（逗号分隔多选标签），`src/db/init.ts` 启动时 `ensureColumn` 自动补列，无需手工迁移；新增 `setActivitySignupOptions`。
  - 群命令：`/报名 [编号] [选项...] [备注]` 支持多选（如 `/报名 1 参赛 评委`），多选项活动先给选项按钮；通知卡片列出可报选项，`/名单` 显示每人身份与各选项人数。
  - 后台：发起 / 编辑表单新增报名选项勾选、占名额开关与自定义添加/删除（删除有确认）；报名名单新增「报名选项」列、逐人「改选项」内联多选编辑、补录时勾选多选；顶部群筛选与发起表单的「群」改为复选框多选（全选 / 清空），一次选多个群发起会给每个群各开一场并分别群发通知。
  - 接口：`/api/activities` 的 `groupOpenid` 与 `/api/activity/create` 的 `groupOpenids` 支持多群，`/api/activity/signup/add` 支持 `options`，新增 `/api/activity/signup/options`，`create/update/detail/template` 贯通 `signupOptions`。
  - 新增 `tests/activityOptions.test.ts`，`npm test` 609/609 全过；无头 Edge 截图核对活动面板、发起表单与多选群弹层无硬伤。

## 2.85.34 (2026-12-29)

- **「发消息 → 自定义彩字」改名为「🎨 自定义文字」，拆成「彩字」与「文本」两模式**：
  - **彩字**：保留原 Canvas 实时预览 + 5 个预设，导出 PNG 走 `msg_type=7`（手机 / 电脑都稳显彩色字）。
  - **文本**：新增官方自定义 Markdown 全部语法速插（43 个按钮，覆盖标题 H1~H6、文字样式、链接、图片、有序/无序/嵌套列表、块引用、分割线、空行占位、表格、代码块、任务列表、LaTeX 公式与颜色/字号/下划线/拼音/加框/划掉、`'''` 特殊文本、交互文本、@群友），选中文字自动套用，直接发 `msg_type=2`；新增取色器生成 `$\textcolor{#HEX}{\text{…}}$` 彩色文字与 HTML `<font color>` 按钮（标注仅电脑端）。
  - **手机兼容处理**：针对「电脑显示红字手机不显示」，新增 `public/js/markdown-text.js` 的 `mobileSafe()` 与「手机兼容」开关，发送时把 `<font>` / LaTeX 颜色与特殊效果降级为纯文字，预览区同时提示兼容性风险。
  - 新增 `tests/customMarkdownText.test.ts` 核验官方语法覆盖与手机兼容降级，全量 605/605 通过。

## 2.85.33 (2026-12-29)

- **修复总积分漏算（兑换南瓜币 / 群友档案积分偏小）并新增全库积分自检**：
  - 根因：`bot_checkins.fish_points` 记录钓鱼累计收入，按口径应已包含在 `points + spent_points` 内；历史数据里个别账户的 `points` 被扣减却未补记 `spent_points`，导致钓鱼积分没算进总积分（如 PumpkinVegetable 的 `group:` 账户 `fish_points=333`、`points=12`、`spent_points=60`，漏算 261 分）。
  - 数据修复：全库 35 个积分账户逐一核对，仅 PumpkinVegetable 一例异常，已事务补回 261 分到 `points`（现总积分 285、累计获得 345、可兑 570 南瓜币）；补回前完整备份 `bot_checkins`，修复后全库自检 0 漏算。
  - 新增 `auditCheckinGaps()` / `repairCheckinGaps()`（`src/db/fun/checkin.ts` + `NullDatabase` 桩），`unifiedCheckinSql` 与 `getUnifiedCheckin` / `listUnifiedCheckins` 增加 `earnedPoints = points + spentPoints`（累计获得，所有积分都计入）；后台「服务器 → 兑换南瓜币」新增紧凑「🔍 积分自洽自检」卡片，展示全库当前积分 / 已花 / 累计获得 / 钓鱼累计，明细可展开，一键「补回漏算积分」带确认框（`GET /api/pumpkin/audit`、`POST /api/pumpkin/repair`）。
  - 群友档案详情补充展示「可用积分 / 已花 / 累计获得 / 钓鱼来源」；`overview` 接口附带 `audit` 汇总；补 2 条测试，全量 **603/603** 通过。

## 2.85.32 (2026-12-29)

- **修复总积分口径不一致（群友档案 / `/积分榜` / 兑换南瓜币显示偏小或只显示签到积分，只有 `/我的积分` 正确）**：
  - 根因：`/我的积分` 走 `getUnifiedPoints()`，只认 `openid`、`group:openid`、`c2c:openid` 三个精确账户；而群友档案 / `/积分榜` 的 `unifiedCheckinSql()` 与南瓜币汇总用 `SUBSTRING(key, LOCATE(':', key)+1)` 剥离**所有**冒号前缀，把 `qun:` / `guild:` 等其他前缀账户误并入同一 openid，且 `pumpkinBoard()` 全部群模式用 `getCheckins(8000)` 截断，账户行数多时漏掉私聊 / 钓鱼账户。
  - `CHECKIN_OPENID_SQL`、`listPumpkinGroupBindings` 与 `stripScenePrefix` 统一改为只剥离 `group:` / `c2c:` 前缀，其他 key 原样保留，与 `/我的积分` 严格同源。
  - 新增 `listUnifiedPointAccounts()`（全表按 openid 汇总全部账户明细，不设截断），`pumpkinBoard()` 全部群与选群两条分支共用同一份总积分，兑换时仍按账户明细原子扣分。
  - 前端「兑换南瓜币」恢复总积分说明、兑换记录表头改为「消耗总积分」、`mode=single` 显示「单人兑换」，`pumpkin.js` 加 `?v=2.85.32` 破浏览器缓存；`check-frontend.mjs` 支持带 query 的资源引用。
  - 补 4 条测试（精确前缀口径、全表不截断、兑换南瓜币双分支同源、场景前缀剥离），全量通过。

- **修复 `/api/members?limit=all` 报 `Unknown column 'c.spent_points' in 'SELECT'`**：`memberSelectSql()` 改为 JOIN 总积分子查询后仍引用旧列名 `c.spent_points` / `c.fish_points`，与 `unifiedCheckinSql()` 输出的 `spentPoints` / `fishPoints` 不一致；现统一为别名列，并补 SQL 列引用一致性测试防止回归。

- **所有列表表格统一分页 / 排序 / 筛选与外观**：
  - 新增 `public/js/unitable.js` 自动增强后台全部 `<table>`：统一工具条（整表关键字搜索、自动识别枚举列筛选下拉、命中条数、一键清空）、点击表头排序（数字 / 日期智能解析，▲/▼ 指示）、统一分页条（每页 10~500 条 + 首页/上一页/下一页/末页 + 「共 N 条 · 第 X–Y 条」）。
  - 已有独立分页的 8 张表沿用原分页，统一美化 `.tbl-pager` / `.pe-pager`；新分页偏好存 localStorage。
  - 通过重排 / 隐藏现有行 DOM 实现，不重建行内容，保留行内按钮与详情抽屉事件；MutationObserver 监听异步刷新并自动重算，支持 JS 动态填充表头（如好感榜）。
  - `admin.css` 增加统一表头、斑马纹、悬浮高亮、排序箭头、空态与工具条样式，适配深 / 浅色主题与紧凑档案表；同步更新 README。

- **补齐所有积分展示与消费的总积分口径**（修复「有的只显示签到积分、看不到钓鱼积分」）：
  - 新增 `unifiedCheckinSql` / `getUnifiedCheckin` / `listUnifiedCheckins` / `countUnifiedCheckins` / `spendTotalPoints`，按 openid 汇总 `bot_checkins` 所有账户（群聊 / 私聊 / 旧裸 key）的 `points`、`spent_points`、`fish_points`、`streak`、`total`、`last`。
  - 群友档案列表与详情、群成员列表、CSV 导出、`/积分榜`、`/签到`、`/我的战绩`、`/钓鱼`、签到卡片与积分榜 Markdown 模板全部改为总积分；`/我的积分` 额外显示钓鱼积分来源。
  - `/抽卡`、`/转盘`、`/押注` 改为按总积分校验并原子跨账户扣分（`spendTotalPoints`），避免显示总积分却报余额不足。
  - 补 1 条测试（总积分档案 / 排行榜 / 跨账户分摊扣分），全量 **593/593**（另有 3 条跳过）。

- **统一总积分 + 南瓜币逐人兑换与 @ 通知**：
  - 签到 / 钓鱼 / 抽卡 / 转盘 / 赛马 / 成就 / 海龟汤 / 公会战等全部进同一份 `bot_checkins.points`；兑换榜按 openid 汇总群聊与私聊所有积分账户为「总积分」，不再只取单一账户。
  - 新增 `getUnifiedPoints` / `spendUnifiedPoints`（事务 `FOR UPDATE` 原子扣多个账户），发币失败按账户明细原样退回；`listPumpkinGroupBindings` 同步改为总积分汇总。
  - 新增 `POST /api/pumpkin/exchange-one` 与总积分榜每行「兑换」按钮，单人点一下即可兑换，成功后固定 `@` 通知本人（推送群 + 当前群 + 所在群兜底，Markdown 真 @ 失败退回 `@昵称`）；流水记 `mode='single'`。
  - `/我的积分` 显示总积分，群友档案 / 批量踢出筛选 / 兑换后台文案同步改为「总积分」。同步更新 README，补 4 条测试。
  - 验证：`npm run check` / `npm run build` 通过，全量 **592/592**（另有 3 条跳过）。

- **群友档案改成分页**：从「首屏 200 行 + 滚到底自动追加 / 继续加载按钮」改为通用表格分页（首页 / 上一页 / 下一页 / 末页 + 每页 10~1000 条，默认 50，页大小存 localStorage），显示「共 N 位 · 第 X–Y 位」；表头全选改为「全选当前页、翻页累加」，搜索 / 筛选 / 排序变化时回到第 1 页；后端 `/api/members?limit=all` 与统计 / CSV 导出口径不变。同步更新 README 与样式。

- **新人欢迎 / 进群退群收不到事件的排查与配置补齐**：
  - 默认 `QQBOT_INTENTS=GROUP_AND_C2C_EVENT` 不含 `1<<24`（官方 `GROUP_MEMBER_EVENT`，即平台「其他群友状态事件」），因此收不到 `GROUP_MEMBER_ADD` / `GROUP_MEMBER_REMOVE`，既没有新人欢迎也没有退群记录。
  - `INTENT_FLAGS` 新增官方名 `GROUP_MEMBER_EVENT`（与 `GROUP_MEMBER` 同义）；启动提示改为按 intents 位判断并区分 WebSocket / Webhook 模式；网关 4014 给出具体授权提示。
  - `deploy.sh` 支持 `QQBOT_INTENTS` 覆盖；`.env.example` / `deploy.env.example` / 群友档案后台提示 / README 排障表 / 部署文档同步补齐平台端勾选步骤。
  - 测试新增 1 条（`tests/config.test.ts`），`npm run check` / `npm run build` 通过，全量 **588/588**（另有 3 条跳过）。

- **修复语音条播放卡住不出声**：
  - `toSilk` 输出补上 SILK 流结束标记 `0xFF 0xFF`（微信/QQ 客户端靠它判断语音结束，缺失时进度条不动、无声，转文字仍能用）。
  - 语音截断上限从 60 秒降到 59 秒，避免正好顶到 QQ 上限时客户端卡在最后一秒。
  - 前端语音提示、README 同步更新。

## 2.85.31 (2026-12-29)

- **发消息新增「语音」类型（自动转 SILK 语音条）**：
  - 网页发消息页消息类型在「图片 / GIF / 视频」后新增「语音」；可选本地音频、填 URL 或从图库挑语音，语音模式下「从图库选择」只列语音条目。
  - 后端上传语音时自动把 mp3/wav/ogg/m4a/aac/amr/flac 用 ffmpeg 解码成 24kHz 单声道 PCM、再经 silk-wasm 编码成 SILK v3（`0x02#!SILK_V3` 头）后按 `file_type=3` 上传，解决官方 `40034002 富媒体文件格式不支持`；本身是 SILK 的直接透传，超过 60 秒自动截断，外链语音先下载再转码。
  - `/发语音` 命令同样受益：给 mp3/wav/ogg 也能发出真语音条。
  - 新增 `src/silk.ts`（`isSilk` / `toSilk` / `silkFileName`）；`scripts/copy-data.mjs` 把 `silk-wasm` 的 cjs + wasm 拷进 `dist/vendor`，增量包自带无需线上另装；修正 `fileNameFromBase64` 对 SILK 头的识别（补上漏掉的下划线）。
  - 发消息页本地文件选择放开音频类型，切换消息类型时清空已选媒体。
  - 顺带修兑换南瓜币配置区：推送群复选框不再被 `width:100%` 撑大（群名能看到了），配置项改按内容自适应宽度的 flex 布局（数字框窄、下拉框跟最长选项走）。

## 2.85.30 (2026-12-29)

- **「兑换南瓜币」绑定匹配修复 + 选群取绑定玩家 + 界面紧凑化与双分页**：
  - 修复「已绑定却显示未绑定」：签到积分 key 带 `group:` / `c2c:` 前缀，现去掉前缀后再匹配绑定，并合并同一 openid 的重复积分行。
  - 新增「选择群」：选群后积分榜只取该群内有角色绑定的玩家（`bot_member_groups` × `bot_mc_bindings`，兼容旧 EasyBot `qun:<QQ号>` 绑定）；切换群自动保存；同人多绑定优先当前绑定与 Java 角色。
  - 积分榜与兑换记录各自提供独立分页（每页 10 / 20 / 50 / 100 + 上下页），`/api/pumpkin/overview` 新增 `boardLimit` / `boardOffset` 与 `boardTotal` / `boardReady`。
  - 配置区改四列紧凑网格（响应式 3 / 2 列），输入框与下拉框统一等宽，压缩卡片留白与推送群区域高度。
  - 推送 @ 使用去掉前缀后的玩家 openid；同步更新 README 功能说明。

## 2.85.29 (2026-12-28)

- **「兑换南瓜币」支持兑换后群推送**：
  - 配置新增推送开关与推送群（多选，存 `bot_settings.pumpkin.exchange` 的 `pushEnabled` / `pushGroups`），后台页面可从群列表勾选、全选 / 清空。
  - 兑换成功后在每个指定群推一条结果：单人成功用官方 `<qqbot-at-user>` 真 @ 本人（Markdown 失败退回 `@昵称` 纯文本），多人成功只发汇总不 @，附人数、发放总数与失败提示；推送失败不影响兑换。
  - `/api/pumpkin/settings` 与 `NullDatabase` 同步支持新字段；补单元测试，同步更新 README 功能说明。

## 2.85.28 (2026-12-28)

- **「服务器 → 兑换南瓜币」**：左侧服务器子菜单末位与顶部页签新增「🎃 兑换南瓜币」（`?tab=server&svtab=exchange`）。群内签到积分（`bot_checkins.points`）按 1 积分 = 2 南瓜币（比例可配）兑换游戏内南瓜币：展示玩家积分榜与折算、绑定状态；手动「立即转换」先原子扣积分再经 MCQQBotBridge 下发 `eco give`，失败自动退回积分；每笔写 `bot_pumpkin_exchanges` 流水并在网页展示。每日定时 / 周期定时默认关闭，可手动开启，由 Scheduler 扫描触发；同步更新 README 功能说明与接口表。

## 2.85.27 (2026-12-28)

- **「全物品查询」嵌入高度自适应**：`.main` 改为纵向 flex 容器，`#tab-mcitems.active` 撑满剩余高度，iframe 随容器伸缩占满主区域底部，消除精简界面后的大片空白；全屏 / 退出全屏与其它页签布局不受影响，同步更新 README 功能说明。

## 2.85.26 (2026-12-28)

- **「戳一戳」生效群改为勾选 + 连戳真实禁言**：
  - 后台生效群从手填 OpenID 文本框改为从 `/api/groups` 加载的群勾选列表（全选 / 清空，一个都不勾 = 所有群），已存的旧 OpenID 保留为「未知群」勾选项。
  - 连戳达阈值（默认第 10 下）真正调用官方 `setGroupMemberMute` 禁言戳人者 180 秒并写 `bot_mutes` 审计；对应文案改为「十连戳达成，奖励：{name} 安静三分钟」，禁言失败如实提示「没禁成」；后台可开关与调整次数 / 时长。
  - 增量更新包改为只打本次新增 / 变化的文件（附删除清单与基线清单），同步更新 README 功能说明。

## 2.85.25 (2026-12-28)

- **「MC工具与资源 → 全物品查询」精简**：移除顶部说明区的 `class="card"` 卡片样式，删除外部链接输入框与「保存并加载」按钮，固定嵌入内置静态副本 `/mc-items/index.html?embed=1`，保留刷新 / 新窗口打开 / 全屏；同步精简 `public/js/mcitems.js` 与 README 功能说明。

## 2.85.24 (2026-12-28)

- **修复「戳一戳」两项线上问题**：
  - **游戏群 nudge 被误判为群指令**：官方 `message_type=104` 的 `content` 是「昵称戳了戳你」，基岩昵称以群服互通命令前缀开头（如 `.Dsy2333520`）时会命中 `.指令` 解析并回复「没有自定义指令」。将 `createPokePlugin()` 提到所有群消息插件最前，`mcbridge` 插件显式跳过 `message_type=104`，`isNudgeToBot` 优先取 `ctx.nudge.to`，并补基岩昵称场景的回归测试。
  - **后台「群玩法 → 👆 戳一戳」加载失败**：`public/js/poke.js` 与页面 DOM 元素 ID 不一致导致 `Cannot set properties of null (setting 'value')`。按现有页面重写前端脚本（统计卡 / 配置保存 / 分类启停 / 生效群 / 预览 / 自定义文案 / 文案库筛选分页 / 屏蔽清单），所有 DOM 读写加空值保护；文案库状态筛选与后端对齐。
  - **顺带修复后台脚本加载顺序**：`activity-schedule.js` 调整到 `activity-core.js` 之前加载，避免页面初始化时 `saveSchedule / resetSchForm / syncSchSpecPlaceholder` 未定义报错；无头浏览器实测零异常。
  - 同步更新 README 功能说明。

## 2.85.23 (2026-12-28)

- **「🧰 MC工具与资源」新增「🔎 全物品查询」**（`?tab=mcitems`）：iframe 嵌入 Minecraft 全物品查询独立网页（Java Edition 26.4.1，1686 个原版物品、1247 张内联贴图，中英双语 / 分类筛选 / 属性速查，零依赖离线可用）。
  - 内置静态副本 `public/mc-items/index.html` + `mc-item-search.js`，走 `/mc-items/*` 公开静态路由；也可在页面填入云端单独部署的 HTTPS 地址，保存到 `serverInfo.mcItemsUrl`，留空恢复内置副本。
  - 提供刷新 / 新窗口打开 / 全屏，HTTPS 后台自动拦截 `http://` 混合内容并给出提示。
  - 配套生成《云端服务器单独网页提示词.md》（放在 Minecraft 全物品查询数据目录），包含部署提示词、Nginx/Caddy 静态托管配置、URL 参数与嵌入代码。

## 2.85.22 (2026-12-28)

- **图库接入 QQ 官方「素材管理」（`qqbot-media://`）**（按官方 20261021 文档）：
  - 新增「📦 官方素材管理」卡片：展示四步使用流程与限制，支持「⬆ 上传图片到官方素材」（`prepare` → `PUT <presigned_url>` → `complete`，自动登记进图库并复制 Markdown 引用）、「🔄 拉取素材列表」、「导入到图库」（按 URL 去重）、逐条复制引用 / 导入 / 删除释放配额（删除有确认框）。
  - 后端：`src/materials.ts` 纯规则（格式 / MIME / 大小校验、哈希、Markdown 语法、列表解析），`QQApi` 新增 `prepareMediaImage` / `putMediaImage` / `completeMediaImage` / `listMediaImages` / `deleteMediaImage` / `uploadMediaImage`，图库 `/api/greeting/official-list|upload|import|delete` 与 `/api/greeting/add` 支持 `qqbot-media://` 引用；`preview_url` 仅内存缓存 10 分钟、不落库。
  - `resolveMediaUrl` 直通 `qqbot-media://`，官方素材可参与早晚安配图轮转（平台自动转存，无需公网媒体基址、无需缓存到磁盘）；卡片显示「📦 官方」标与「复制引用」，隐藏查看/下载/缓存按钮。
- **后台页面收紧留白**：全局压小卡片 padding / 间距 / 统计字号 / 输入框与按钮内边距，图库长说明与「过期链接自动清除 / 媒体基址」收进「详细说明 / 高级设置」折叠区，官方素材流程可展开查看；整体内容高度明显缩短。

## 2.85.21 (2026-12-28)

- **新增「群玩法 → 👆 戳一戳」**（完整链路：群命令 + 官方 nudge 自动回应 + 网页配置 + 文档 + 测试）：
  - 内置 **334 条**常规回应 + **20 条**连戳递进彩蛋，12 个分类（傲娇嘴硬 / 软萌卖乖 / 沙雕整活 / MC 服务器 / 催话接话 / 猫娘日常 / 冷笑话·谐音 / 游戏·二次元 / 干饭·摸鱼 / 日常·寒暄 / 稀有彩蛋 / 动作·反戳）；权重池 + 10 次去重抽选，支持 `{name}` / `{count}` 占位符。
  - 官方 QQ `message_type=104 / nudge` 自动回应（`nudge.to.is_you` 或 `bot: true` 才算戳机器人），`createPokePlugin()` 排在闲聊 / AI 前；群命令 `/戳一戳`（别名 `/戳戳`、`/poke`，支持 `测试` / `状态` / `列表` / 管理员 `开|关`），已登记菜单图与 @机器人欢迎卡「娱乐」分类。
  - 状态机 `PokeResponder`：同人冷却（默认 5 秒）、连戳窗口（30 秒）、每群每分钟上限（12 条）、连戳 2/3/5/7/10/12/15/20/30/50/100 档递彩蛋，不拉黑不禁言。
  - 网页后台「群玩法 → 👆 戳一戳」（`?tab=poke`）：4 张统计卡、玩法配置（开关 / 冷却 / 窗口 / 限流 / 分类启停 / 生效群可选可填）、抽一条预览、自定义文案增删改、334 条文案库检索与逐条屏蔽 / 解禁、恢复默认（删除类操作均带确认框）。
  - 配置落 `RuntimeSettings.poke`（兼容线上老库，缺字段补默认），接口 `/api/poke/overview|lines|preview|settings|custom/add|custom/delete|block|unblock|reset`；不新增数据库表。
  - 新增 `tests/poke.test.ts`、`tests/pokeapi.test.ts`；验证 `npm run check` / `npm run build` / `npm test` 570 项全过，菜单图与后台页面截图核对。

## 2.85.20 (2026-12-28)

- **新增一级菜单「🧰 MC工具与资源」**（放在「群玩法」后面），子菜单「🔗 资源导航」：
  - 分类资源小卡片页：图标 + 标题 + 一句话简介 + 域名 + 分类 + 开源标记；搜索框（标题 / 简介 / 域名 / 标签）+ 分类 chip（带数量）；卡片 hover 青色描边并上浮，整张卡可点、新标签页打开。
  - **后台可增删改**：`⚙ 管理资源` 展开表单 + 列表（编辑 / 停用 / 重拉图标 / 删除）；同一链接不允许重复收录。
  - **数据**：新表 `mc_resources`（`title/url/description/category/tags/icon/oss/sort/enabled`）+ `src/db/mcres.ts` 读写方法；首次启动自动写入 **152 个**内置站点种子（10 个分类：服务端核心 / 插件与模组 / 启动器 / 工具与生成 / 地图与渲染 / 文档与百科 / 社区与论坛 / 开发与库 / 运维与面板 / 素材与光影），`meta.mc_resources_seed_v1` 幂等只灌一次。
  - **图标自动拉 favicon 并缓存**（`src/features/mcresicon.ts`）：`/mcres-icons/<id>` 先试 `/favicon.ico`，再解析首页 `<link rel="icon">`，存 `public/mcres-icons/<id>.<ext>`；拉不到 10 分钟冷却，前端用「首字母色块」兜底；`icon` 字段可手填 emoji 覆盖。
  - **接口**（`src/features/mcresapi.ts`）：`GET /api/mcres/list`（`?all=1` 含停用）、`POST /api/mcres/add|update|delete|toggle|refresh-icon`；新增 `tests/mcresapi.test.ts` 覆盖校验 / 重复链接 / 停用 / 改删。

## 2.85.19 (2026-12-28)

- **发信息新增「🎨 自定义彩字」**（`public/index.html` + `public/js/send.js` + `public/admin.css`）：
  - 消息类型里新增「自定义彩字」，用前端 Canvas 实时预览，发送时导出 2 倍高清 PNG 图片，走现有 `msg_type=7` 的 `media_base64` 通道（零后端改动）。
  - 随心配：文字内容（可多行）、字号、内边距、圆角、文字颜色、渐变终点色、背景颜色、背景渐变终点、描边颜色；粗体 / 阴影 / 描边 / 文字渐变 / 彩虹逐字 / 背景渐变 / 透明背景 开关。
  - 5 个预设一键套用：红底白字 / 渐变彩字 / 描边高亮 / 渐变海报 / 彩虹。
  - 彩虹逐字用 `Array.from` 按字符拆分，emoji 不再被拆成两半。

## 2.85.18 (2026-12-28)

- **首屏与静态资源提速**：
  - `index.html` / `admin.css` / `js/*.js` / `/bj-portal/*` 支持 gzip、ETag / 304 协商缓存；页面里的资源链接自动注入 `?v=<版本>`（由文件 mtime+size 计算），带版本参数时走 `immutable` 长缓存，改文件或重启后自动换 URL。
  - 接口 JSON 响应超过 1KB 自动 gzip（小包不压）；`/bj-portal/portal.js`（约 900KB）压到 216KB。
  - 实测：`/` 182.9KB→33.3KB、`admin.css` 70.2KB→13.2KB、首屏 HTML+CSS+JS 合计 711KB→165KB（省 77%）；重复访问返回 304；本机 20 并发吞吐约 1724→5400 req/s（`npm run bench:http`）。
- **后台查询热点**：
  - `/api/overview` 不再每次顺序执行 50 次 `COUNT(*)`：只统计页面用到的 9 张表，并发查询并缓存 10 秒；连接池 5→10。
  - 消息 / 日志分页：第一页先取数据，不满一页直接得出总数，省掉 `COUNT(*)`；满页与翻页的总数缓存 8 秒。消息记录页的会话统计（整表 GROUP BY）缓存 10 秒。
  - `/api/guilds` 消除 N+1：会长名、待审数、公告数由每个公会 3 条查询改为 3 条批量查询（IN / GROUP BY）。
  - `bot_messages` 新增 `idx_messages_event (event_type, received_at)`，老库启动时自动补索引；同步 `deploy/schema.sql`。
- **前端轮询**：概览 10 秒轮询与日志自动刷新在标签页不可见时暂停，切回来继续。
- 新增 `scripts/bench-http.ts`（`npm run bench:http`），不连网关/数据库即可复测 HTML/CSS/JS/portal.js 的传输量、304 与吞吐。

## 2.85.17 (2026-12-28)

- **后台左侧菜单重组 + 设置升级为分组**：
  - 删除左侧一级菜单「数据管理」及冗余的签到积分榜；倒计时列表与「清空积分与倒计时」移入「设置 → 倒计时列表 / 清空积分与倒计时」。
  - 删除「命令配置」分组，其命令列表 / 自定义命令 / 本地台词 / 命令统计全部并入「设置」子菜单；原「设置」页拆为「设置 → 参数设置」与「设置 → 运行配置」（含访问 Token）。
  - 左侧顺序调整：概览、服务器、信息互动、群玩法，末尾依次为图库、运行日志、设置；旧 `?tab=data` 自动跳到倒计时列表。
  - 页面脚本 `loadData` 更名为 `loadCountdowns`，只渲染倒计时表；`core.js` 的 `TITLES` / `NAV_GROUPS` 同步新页签。
- **清理过时文案与文件**：删除废弃的本地 JSON 存储 `src/store.ts`；移除「本地 JSON 数据」「数据文件」提示及 `/api/overview` 的 `dataFile` 字段（旧数据迁移仍读 `config.dataFile`）；修正指向旧设置页的文案；同步 README 菜单结构、设置入口与空数据库模式说明。
- 验证：`npm run check` 通过（30 个引用 / 29 个 JS 语法合法）；`npm test` 557 项（556 通过 / 0 失败 / 1 跳过）；`npm run build` 通过。

## 2.85.16 (2026-12-27)

- **网页后台菜单与页签重排**（按用户 7 条要求）：
  - 活动通知卡片里的 **🕗 开始 / 🏁 结束 / ⏳ 截止** 三项改为可配置显不显示：`bot_activities.show_detail`（3 位 `111` 默认全显，老库自动补列）、后台活动创建/编辑表单三个复选框、群内 `/活动改 显示 开始,截止`（支持 `全部` / `无` / `101`），markdown 与纯文本同步按位渲染；活动详情显示当前卡片时间配置。
  - 删除管理后台手动群发通知时缺省的「> 由管理后台再通知一次」公告（留空公告只重发活动卡片本身，填了仍显示 `**📣 公告**：…`）。
  - 数据管理、运行日志、设置、图库升为左侧一级菜单；发消息移入「信息互动」组；左侧所有一级项、分组头、子菜单统一为「图标 + 文字」格式，并统一侧栏滚动与图标字号。
  - 删除所有界面的 `id=pageTitle` 和 `id=pageSub` 元素及代码引用，改为**顶部多页签**：打开过的页面常驻并可切换、点 × 关闭、右键菜单（关闭此页签 / 关闭其他 / 关闭右侧 / 关闭全部）、全部关闭显示空态；页签列表持久化在 localStorage，刷新后恢复并加载数据（URL `?tab=` 优先）；服务器子页切换同步更新页签标题。
  - 消息记录页删除第二个「消息记录」标题（仅保留顶部页签标题与操作按钮）。
  - 验证：check 通过、全量 557/557 通过；无头 Edge + mock 接口 22 项交互断言全过（菜单格式、页签开关/切换/右键/刷新恢复、活动表单三项显隐提交 payload 等）并截图确认。

## 2.85.15 (2026-12-27)

- **网页显示里的 EasyBot 统一改为 MCQQBotBridge**（EasyBot 已不再使用）：
  - 服务器概况页：「🟢 群服互通 · 实时在线（MCQQBotBridge）」副标题「插件连接状态 + MCQQBotBridge 实时在线玩家（PLAYER_LIST）」，在线人数提示「来自 MCQQBotBridge 实时查询」/「群服互通实时（MCQQBotBridge PLAYER_LIST）」。
  - 群服互通子页提示改为「MCQQBotBridge 插件连本机 /bridge，保存后立即重连」；页签/子页说明改为「MCQQBotBridge 自研插件桥：…」。
  - MC 玩家页空列表提示「暂无玩家登录记录（等 MCQQBotBridge 插件上报）」。
  - 同步 README 页面功能描述与 settings.ts 注释里过时的 `/easybot bind`（历史默认文案常量保留，用于把旧配置里的老提示自动升级为新的「绑定 {code}」提示）。

## 2.85.14 (2026-12-27)

- **群服互通后台界面重排：顶部压成一条工具栏，每台服务器收成单行摘要卡，展开后按节折叠**（用户：看得眼花缭乱、每个服务器重复占用空间太多）：
  - 顶部全局卡从「标题 + 两个大下拉 + 三行长说明」改为一条工具栏：标题、总开关（选项精简为 开启 / 关闭，说明移进 title 提示）、心跳（秒）、添加服务器 / 保存全部 / 刷新状态；加载状态在下一行小字显示。
  - 每台服务器默认只显示一行摘要：折叠箭头 + 连接状态点 + 名称/标识 + 插件在线/未连接标签 + QQ 群 + 平台（Java / 基岩 / Java + 基岩）+ 在线人数（超过 2 人只列前 2 位并加「等」，悬停 title 看全名单）+ 状态标记（已停用 / 未选 QQ 群 / 强制绑定 / 待绑定 N）；未连接标签悬停提示检查插件配置。点击整行（或键盘 Enter / 空格）展开编辑；多台默认全部收起，只有一台时自动展开；刷新状态 / 保存后保留各卡展开与小节折叠状态，新建服务器自动展开。
  - 展开后只显示基础设置（标识、名称、Token、对应 QQ 群、绑定平台、验证码有效期、踢出码有效期、绑定关键词 + 启用 / 允许游戏内绑定 / 强制绑定 + 踢出提示）；其余收进两个默认收起的小节：「转发、模板与屏蔽词」（4 个转播开关 + 冷却 + 两组屏蔽词 + 6 条模板）与「群内 MC 指令」（前缀、普通群友指令、游戏管理员、自定义指令）；小节标题右侧显示摘要（如「转发/播报开 4/4 · 屏蔽词 3」「群指令开 · 前缀 ! · 管理员 2 · 自定义 2」）。
  - 表单栅格列宽 180→230px（宽屏基础设置 4 列对齐）；切换复选框 / 下拉 / 平台后立即重渲染刷新头部摘要与标记，已输入的文字保留；操作按钮（发测试消息 / 删除这台 / 待绑定验证码）移到展开区底部。
  - 测试：无头 Edge + mock 接口验证 17 项交互（默认收起、摘要标签、点击/键盘展开收起、小节折叠、复选框/平台/名称改动后重渲染保内容并同步头部、保存 payload）全部通过，并截图确认收起/展开两种布局；check 通过。

## 2.85.13 (2026-12-26)

- **群服互通网关配套自研 MC 插件 MCQQBotBridge 1.0.1 的审查优化**（自研插件全面替代 EasyBot 插件的联调收尾）：
  - `src/mcbridgehub.ts`：`notifyBindSuccess` 新增 `account_qq` 字段（群档案里的 QQ 号，供插件显示「绑定 QQ号 成功」）；`PLAYER_JOIN` 优先取插件上报的 `player.platform`（`java` / `bedrock`，旧插件仍按 `.` 前缀兜底），被强制绑定踢出的玩家不再记入在线名单（新插件在登录前拒绝，不会再有退出事件来清理），只有放行的才入名单；`START_BIND` 被拒时回 `{code:'', time:'', why}`（未开启游戏内绑定 / 没有解析出玩家名），申请时清掉过期码与同服同角色旧码（旧码作废），在线名单里没有该角色时用最近登录记录的 UUID 兜底；网关请求报文改为业务字段在前、`op/exec_op/callback_id` 在后，避免业务字段覆盖协议字段；`findBindings` 各平台并行查询（登录校验少等串行 DB 往返）并在查询失败时记警告；`QUERY_BIND_STATUS` 成员昵称并行查询。
  - `src/features/mcbridge.ts`：绑定成功时读群档案 `qqUin` 作为 `account_qq` 推给插件（读不到为空，插件退回群昵称）。
  - `tests/mcbridge.test.ts`：更新被踢玩家不计在线、`BIND_SUCCESS_NOTIFY` 带 `account_qq`、绑定后再进服才入在线名单、`START_BIND` 拒绝原因等断言。
  - 联调：配自研插件 `MCQQBotBridge-1.0.1.jar` 做真实网关联调 16 项 + mock 网关协议健壮性 6 项全部通过（握手/重连/关闭码/Ping-Pong/并发请求/强制绑定/绑定码）；check / build 通过，全量测试 **556/556**。

## 2.85.12 (2026-12-26)

- **后台 MC 绑定、玩家、好感度长列表分页 + 全列排序**（用户：数据太长翻不到头、不好看，要能设分页、档位最多 1000；所有列表的列都可以排序）：
  - 分页：每页条数档位 `10 / 20 / 50 / 100 / 200 / 500 / 1000`（上限 1000），默认 MC 绑定 / 玩家信息 / 名额 / 好感榜 20 条、好感流水 50 条；底部统一「首页 / 上一页 / 下一页 / 末页」+ 「共 N 条 · 第 a–b 条 · 第 x / y 页」，每页条数与排序列写入 localStorage（`qqbot.tbl.*`），刷新后保持；筛选 / 搜索 / 切换榜单自动回第 1 页。
  - 排序：所有可排序列点击表头切换升 / 降序（数字与时间列首次默认降序，▲/▼ 指示 + `aria-sort`），当前排序列高亮；MC 绑定 / 玩家信息 / 名额 / 好感榜 / 好感流水的排序列都由后端白名单映射（防 SQL 注入，未知列自动忽略）。
  - 后端：`src/db/settings.ts` 的 `getMcBindings` / `getMcPlayers` limit 上限 500→1000，`getMcQuotas` 支持 `limit`（默认 100，上限 1000）；`src/http/misc.ts` `/api/mc/bindings`、`/api/mc/players`、`/api/mc/quota` 上限 1000（`/api/mc/quota` 新增 `?limit`）；`src/db/fun.ts` 的 `listBotFavors` / `queryFavorLogs` / `listFavorPairs` / `listFavorReceived` 新增 `sort` / `order`；`src/features/favorapi.ts` `/api/favor/boards`、`/api/favor/logs` limit 上限提至 1000 并透传 `sort` / `order`。
  - 前端：`public/js/core.js` 新增通用表格分页 / 排序工具（`TBL_PAGE_SIZES`、`tblReadPref/tblSavePref`、`tblSortRows/tblSlice/tblPaintSort/tblPaintPager`、`tblWirePager/tblWireSort`）；`public/admin.css` 新增 `.th-sort`、`.th-arrow`、`.tbl-size`、`.tbl-pager` 等样式；`public/index.html` 为 MC 绑定（角色绑定 / 玩家信息（登录上报） / 绑定名额）与好感度（榜单 / 流水）表格补 `th-sort` 表头、每页条数下拉与分页条 DOM；`public/js/commands.js` 重写 `loadMcBind()`（三表并行拉取 `?limit=1000`，前端排序 / 分页 / 筛选）；`public/js/records.js` 好感榜与流水按列定义渲染表头并透传 `sort/order`；`public/js/welcome-soup.js` 绑定好感度筛选与条数下拉并重置页码。
  - BlockJournal 玩家面板（`Players.vue`）：列表底部新增分页条（「第 x–y 名 · 共 N 人」+ « / ‹ 上一页 / now x / y / 下一页 › / »），头部新增每页条数下拉（10~1000，默认 20，localStorage `bj.players.pageSize`），筛选 / 排序 / 条数变化回第 1 页；已重建 `public/bj-portal/portal.js` + `assets/portal.css`。
  - 测试：`tests/favor.test.ts` 新增「接口：好感度榜单与流水支持列排序和 1000 条分页」（榜单 / 人气榜 / CP 榜 / 流水各列排序 + 翻页 + 未知 sort 忽略）；无头浏览器验证 MC 绑定 101 条 6 页、好感榜 35 人 2 页、流水 366 条 8 页、玩家 130 人 7 页，列排序 / 翻页 / 1000 档 / 筛选均正常；check / build 通过，全量测试 **556/556**。

## 2.85.11 (2026-12-26)

- **群服互通后台去掉顶部三段说明文字**（用户：我不需要这些说明文字）：`public/index.html` 删除「沿用现有 EasyBot 2.x 服务端插件…」「群内 MC 指令：…」「插件 config.yml 改两处…」三段 `.hint` 说明，仅保留隐藏占位 `<span id="mcBridgeUrl" hidden>` 供 `svLoadBridge()` 赋值，不再中断脚本。
- 测试：无头浏览器验证页面无说明文字、`#mcBridgeUrl` 存在且无报错；check/build 通过，全量测试 **555/555**。

## 2.85.10 (2026-12-26)

- **修复群服互通后台报错 `Cannot set properties of null (setting 'textContent')`**：`public/index.html` 中群服互通顶部三段说明被整段包在 `<!-- ... -->` 注释里，导致 `#mcBridgeUrl` 元素不在 DOM 中，`svLoadBridge()` 给它赋 `textContent` 时抛错、整页群服互通配置渲染中断。已取消该注释块（沿用说明 + 群内 MC 指令说明 + `service.url` 配置说明恢复显示），并在 `public/js/server.js` 对 `#mcBridgeUrl` 加空值保护。
- 测试：无头浏览器打开 `?tab=server&svtab=bridge` 验证 `#mcBridgeUrl` 显示 `ws://…/bridge`、说明文字正常、无 JS 报错；check/build 通过，全量测试 **555/555**。

## 2.85.9 (2026-12-26)

- **群内 MC 指令：普通群友默认可直接发 list / help（白名单可配）+ 同群多服务器同时执行**（用户：没看到普通权限在哪，明明 /list 所有人都能用；发 !list 只显示了一个服务器）：
  - `src/settings.ts`：`McBridgeServerConfig` 新增 `mcPublicCommands`（普通群友可用指令白名单，默认 `['list', 'help']`，逗号分隔/数组均可，最多 200 项、每项 ≤64 字；解析时去掉开头 `/`、转小写去重；字段缺省用默认值、显式传 `[]` 表示不给普通群友开放）。
  - `src/features/mcbridge.ts`：新增 `isMcPublicCommand`（首词命中 / 多词项前缀匹配）；`resolveGroupMcCommand` 在自定义指令未命中后先判白名单（放行给所有群友，权限交给 MC 服务器自己校验），再判游戏管理员，最后拒绝并列出白名单 + 自定义普通指令；`handleGroupMcCommand` 改为对同群所有前缀匹配且允许执行的服务器并行 `RUN_COMMAND`，按台分段 `【服务器名】` 汇总回复（无权限/未配置的台自动跳过，全失败回第一条错误），执行时按绑定来源 `note = 群服互通:<服务器>` 优先取该服绑定的角色名。
  - 后台 `public/js/server.js` / `public/index.html`：群内 MC 指令区新增「普通群友可用指令（逗号分隔，默认 list, help）」输入框与 `mcPublicCommands` 保存；自定义指令权限下拉文案改为「所有人可用 / 仅游戏管理员」；说明文字同步更新。
  - 测试：白名单单测（`list` / 带参数 / 多词项 / 清空）与同群两服 `!list` 广播集成测试（生存服 + 创造服分别回复），check/build 通过，全量测试 **555/555**。

## 2.85.8 (2026-12-26)

- **左侧主菜单：一次只展开一组 + 可收起/展开整条侧栏**（用户：主界面左侧主菜单一次只能打开一个，并且可以展开收起左侧主菜单）：
  - `public/js/core.js`：分组改手风琴——`navGroupToggle` 展开一组时会合上其它分组与服务器子菜单；`navRevealTab` 切到「概览 / 发消息 / 服务器」等顶级项会合上所有分组；`navGroupsInit` 只恢复一个历史展开组。新增 `navSetCollapsed / navIsCollapsed / navExpandIfCollapsed`（`body.nav-collapsed` + localStorage `qqbot.navCollapsed`）。
  - `public/js/gallery.js`：展开服务器子菜单时合上其它分组；侧栏收起时点菜单图标先展开侧栏再切换。
  - `public/index.html`：品牌区新增折叠按钮 `#sideToggle`；导航文字包进 `span.lbl` 并补上 `title`。
  - `public/admin.css`：收起态侧栏变 58px 图标窄条（隐藏文字、子菜单、分组展开体、页脚），`.side-toggle` 按钮样式；≤760px 窄屏隐藏折叠按钮、不启用收起样式。
- **README.md**：同步补全 2.85.0 ~ 2.85.8 的功能说明（BlockJournal 同款玩家界面、数字绑定码与有效期、`{code}/{player}/{minutes}` 占位符、玩家信息表、群内 MC 指令、服务器顶部页签、左侧菜单手风琴与收起）。

## 2.85.7 (2026-12-26)

- **QQ 群内可直接输入并执行 MC 服务器指令（按游戏管理员 / 自定义指令权限控制）**（用户：QQ群内可以输入指令；MC 的指令只有配置了游戏管理员才行，或者自定义指令也可以发，也要有管理或者普通权限）：
  - 协议：`McBridgeHub.runCommand()` 走 EasyBot 2.x `RUN_COMMAND`（`player_name` / `command` / `enable_papi:false`），等 `CallBack` 拿 `success` + `text` 输出。
  - `src/features/mcbridge.ts`：新增 `parseGroupMcCommand` / `isMcAdmin` / `resolveGroupMcCommand` 与 `handleGroupMcCommand`；群消息（先剥开头 @机器人）以前缀开头即触发：命中自定义指令按该指令权限放行并支持 `{args}` 占位；未命中时游戏管理员可直接执行任意 MC 指令，普通群友拒绝并提示可用指令；输出去掉 MC 颜色码、截断 800 字回群，不再当聊天转进游戏。
  - `src/settings.ts`：`McBridgeServerConfig` 新增 `mcCommandsEnabled`（默认开）、`mcCommandPrefix`（默认 `!`，1~8 字不能带空格）、`mcAdmins`（游戏管理员 OpenID，最多 100 个）、`mcCommands`（`{ name, command, permission: 'all'|'admin' }`，最多 100 条，校验触发词不重复 / 不能有空格）。
  - 后台「群服互通」每台服务器新增「群内 MC 指令」区：开关、前缀、游戏管理员（从群友列表勾选或粘贴 OpenID，带移除按钮）、自定义指令行编辑（触发词 / MC 指令 / 普通权限·管理员 / 删除）；`public/index.html` 说明同步补充。
  - 测试：占位符与权限单测 + `RUN_COMMAND` 集成测试（普通群友自定义指令、拒绝管理员指令与任意指令、管理员任意指令与 `{args}`、不转发聊天），check/build 通过，全量测试 **555/555**。

## 2.85.6 (2026-12-26)

- **服务器模块页签从卡片里抽出来做成顶部吸顶胶囊条**（用户：`id="svTabs"` 太难看了，可以抽离放到头部，做好看一点）：
  - `public/index.html`：`#svTabs` 从内层卡片移到 `#tab-server` 顶部独立 `.sv-head`；页签改用 `.sv-tab` 胶囊按钮（带 `role=tablist/tab`），右侧单独放数据源状态 `#svStatus`；刷新/改展示群/速查工具栏独立成 `.sv-toolbar`。
  - `public/admin.css`：`.sv-head` 吸顶（`position: sticky; top: 8px`）、半透明毛玻璃底、圆角与阴影；`.sv-tab` 悬停浅底、选中态主题色描边 + 淡底 + 微光；窄屏自动换行、取消吸顶。
  - `public/js/server.js`：页签事件与高亮选择器同步改为 `#svTabs .sv-tab`。
  - check/build 通过，测试 554/554。

## 2.85.5 (2026-12-26)

- **群内绑定改用 4 位数字码（不用记角色名）；登录信息与绑定结果写进「玩家信息」**（用户：如何改成数字替换名字，名字太难记了；绑定后玩家名字 uuid、ip 等等更新到玩家信息里面）：
  - 数字绑定码：`src/mcbridgehub.ts` 每次玩家尝试登录（含被强制绑定踢出）分配 4 位纯数字绑定码（同服最近登录内唯一、15 分钟有效）；踢出提示支持 `{code}`/`{player}` 占位符，提示里没写 `{code}` 会自动补一行「本次绑定码：【4821】，在 QQ 群发送『绑定 4821』即可绑定角色」。群里「绑定 4821」按码绑定，仍然兼容「绑定 游戏名」。
  - 默认踢出提示改为 `请先在 QQ 群绑定账号后再进服：在群里发送「绑定 {code}」`，旧默认自动迁移；后台说明同步更新。
  - 有效期占位符：绑定踢出提示模板新增 `{minutes}`（别名 `{ttl}`），和 `{code}` / `{player}` 一样自己写在提示里；没写 `{minutes}` 且文案里也没提「分钟/有效期/过期」时自动补一行「绑定码 N 分钟内有效，过期重新进服即可刷新」。默认提示改为 `请先在 QQ 群绑定账号后再进服：在群里发送「绑定 {code}」（{minutes} 分钟内有效）`，旧默认自动迁移。
  - 有效期可配置：每台服务器新增 `loginCodeMinutes`（数字绑定码有效期，1~120 分钟，默认 15），后台「群服互通」新增「数字绑定码有效期（分钟，踢出提示里的 4 位码）」输入框；踢出提示里的 `{minutes}`、群里发错码/找不到人时的提示与过期判断统一按该配置，按服务器生效。
  - 玩家信息：新增 `bot_mc_players` 表（platform + player_name、uuid、last_ip、last_server、qq_openid、login_count、first_seen、last_seen），`PLAYER_JOIN` 上报即 upsert（含被踢玩家），绑定成功/已绑定登录时回写 qq_openid 并补齐绑定表 uuid。`src/db/settings.ts` 新增 `recordMcPlayer` / `bindMcPlayerOwner` / `getMcPlayers` / `updateMcBindingUuid`，`deploy/schema.sql` 与启动建表同步；`GET /api/mc/players`（token）。
  - 后台「角色绑定」页新增「玩家信息（登录上报）」表：玩家 / 平台 / UUID / 最近 IP / 服务器 / 登录次数 / 最近登录 / 绑定 QQ，和绑定列表共用筛选与刷新。
  - 测试：新增数字码踢出提示、按码绑定、按名绑定、玩家信息入库与绑定归属断言；`check`/`build` 通过，测试 **553/553**。

## 2.85.4 (2026-12-26)

- **强制绑定不再卡死：群里直接「绑定 游戏名」即可完成绑定，不用先进游戏输入 `/easybot bind`**（用户：玩家都进不去游戏怎么输入 /easybot bind）：
  - `src/mcbridgehub.ts`：`PLAYER_JOIN` 登录校验时记录最近 15 分钟内尝试登录的玩家名 + UUID（被强制绑定踢出的也记），新增 `findRecentLogin()` / `recentLoginNames()`。
  - `src/features/mcbridge.ts`：新增 `parseBindTarget()`，群消息支持「绑定 #验证码」（原流程）与「绑定 游戏名」（直接绑定刚尝试进服的未绑定角色，忽略大小写）；找不到时回复最近尝试进服的玩家名提示。`/绑定 Steve`、`绑定Steve`、基岩版 `.名字` 都支持。
  - 默认踢出提示改为「请先在 QQ 群绑定账号后再进服：在群里发送「绑定 你的游戏名」」，旧默认值自动迁移；后台群服互通页说明同步补充群内直绑用法。
  - 测试：新增群内直绑 Alex、找不到玩家提示、`parseBindTarget` 解析断言；`npm run check`/`build` 通过，测试 **553/553**。

## 2.85.3 (2026-12-26)

- **皮肤墙与加入时间直接复用 BlockJournal 现成数据，不再需要手工配 `.env` 或拷皮肤文件**（用户：皮肤墙和加入时间都是空的，直接用现成的数据不就行了）：
  - 数据库自动发现：`src/features/bjplayers.ts` 新增 `bjHomeDirs()` / `bjFileEnv()` / `bjDbConfig()`，在 `QQBOT_BJ_DB_*` 未配置时自动读取同机 BlockJournal 的 `.env.cloud`（或 `.env`，支持 `DB_MODE=cloud/local`）里的 `DB_CLOUD_*` / `DB_LOCAL_*` 连接 `postracker`；查找目录含 `QQBOT_BJ_HOME`/`QQBOT_BJ_ENV_FILE`、兄弟目录 `../blockjournal`、`/opt/blockjournal` 等。显式环境变量仍优先。
  - 皮肤文件自动复用：新增 `resolveSkinFile()`，皮肤墙不再把 `file` 前缀剥错，URL 统一为 `/uploads/skins/<uuid>/<hash>.png`；静态路由 `/uploads/*`、`/skins/*` 依次在 QQBot `public/`、`server/uploads/` 与 BlockJournal 的 `server/uploads/`（`/opt/blockjournal/server/uploads/skins`）、`public/`、`dist/` 中查找，无需把皮肤拷进 QQBot。
  - 加入时间快照自动发现：`joinSnapshotCandidates()` 增加 BlockJournal `server/data/join-times.json`、`data/join-times.json` 与 `QQBOT_BJ_JOIN_FILE` 兜底，QQBot 自带 `data/join-times.json` 缺失时也能读到。
  - 验证（去掉全部 `QQBOT_BJ_DB_*`，只用自动发现）：`/api/bj/skins` 返回 `total: 337, real: 20, totalSkins: 26`；`/api/bj/join/overview` 返回 335 人 / 8 个月；实测 `/uploads/skins/...` 与 `/skins/default-steve.png` 均 200 image/png；check/build 通过。

## 2.85.2 (2026-12-26)

- **去掉玩家板块重复的左侧「玩家列表 / 皮肤墙 / 加入时间」子菜单**（用户截图反馈出现两套相同侧栏）：
  - 根因：`QQBotPortal.vue` 外层渲染了一次 `PlayersSidebar`，而 `Players.vue` / `Skins.vue` / `JoinAnalysis.vue` 各自内部又渲染了一次。
  - 修复：`QQBotPortal.vue` 只保留 `<main class="bj-portal-main"><router-view /></main>`，侧栏交给各视图自带的那一份（与 BlockJournal 原始版式一致），内容区最大宽度从 1180px 放宽到 BlockJournal 原版的 1380px。
  - 重新构建 `public/bj-portal/{portal.js,assets/portal.css}`；深/浅色主题沿用 2.85.1 的 QQBot token 映射。
  - 验证：本地真库预览，玩家列表/皮肤墙页面「玩家列表」导航文本均只出现 1 次；截图 `logs/shot-bjportal-list.png`（深色）、`logs/shot-bjportal-light.png`（浅色）。

## 2.85.1 (2026-12-26)

- **玩家板块主题色与 QQBot 后台统一并跟随深浅切换**（用户：主题色也要一样）：
  - `public/js/server.js` 的 `svMountBjPortal` 新增 `bjPortalThemeCss()` / `bjApplyTheme()`：读取 QQBot 当前主题 token（`--bg / --surface / --surface-2 / --border / --text / --muted / --accent / --blue / --orange / --red / --purple / --bg-grid`），映射为 BlockJournal 面板的变量体系并注入 Shadow DOM 内 `<style id="bjThemeVars">`；用 `MutationObserver` 监听 `html[data-theme]`，点击顶栏「主题」时面板实时同步。
  - 默认深色：面板底色 `#070b14`、纸卡 `#0e1626`、文字 `#d6e7f5`、强调色 `#00d9ff`，与后台深色科技风一致；切浅色则为 `#eaf1f8 / #ffffff / #102a42 / #0090c4`。主按钮文字颜色同步（深色用 `#04121b`，浅色用 `#ffffff`）。
  - 验证：本地连真库预览，深色/浅色面板计算样式与截图均与 QQBot 后台一致；`npm run check` 通过。

## 2.85.0 (2026-12-26)

- **后台「服务器 → 玩家」改为 BlockJournal 一模一样的玩家板块界面**（用户：南瓜币曲线没看到，少了皮肤墙和加入时间，直接改成他一模一样的界面）：
  - 在 BlockJournal 侧新增 `vite.qqbot.config.ts` / `src/qqbot-portal.ts` / `src/QQBotPortal.vue`，只打包玩家板块（`Players.vue` / `Skins.vue` / `JoinAnalysis.vue` / `PlayersSidebar.vue` / `SkinModal.vue` / `BalanceChart.vue` 与 `main.css`）到 `public/bj-portal/{portal.js,assets/portal.css}`；QQBot 后台用 Shadow DOM 挂载（`:root` 转 `:host` 隔离样式），无 iframe、不调用 BJ 站点，接口全部走 QQBot 自己的 `/api/bj/*`。
  - 玩家板块左侧「玩家 / 玩家列表 / 皮肤墙 / 加入时间」三个入口齐全；玩家档案含皮肤卡（查看/下载皮肤、更新此玩家皮肤、全服皮肤墙）、南瓜币曲线（分时曲线 + 均价虚线）、南瓜币变化明细、世界时长分布、客户端与身份、最近会话、击杀、昵称、IP、MC 统计与 QQ 绑定。
  - 后端 `src/features/bjplayers.ts` 补齐 `listSkinsWall()`（全服皮肤墙 337 人 / 20 张真实皮肤 / 26 次皮肤版本）、`getJoinOverview()` / `getJoinStats()`（与 BJ 同一份 `data/join-times.json` 快照，335 人 / 8 个月）、`publicKey()`；`src/http/bj.ts` 新增 `getBjPortalApi` 把 `/api/bj/*` 映射到 BJ 的 `/api/*` 契约（旧 `/api/bj/players`、`/api/bj/player` 兼容保留），`getBjPortalStatic` 提供前端静态资源；皮肤同步写操作只读降级。
  - 线上如需显示南瓜币曲线与真实皮肤，在 `.env` 配 `QQBOT_BJ_DB_HOST/PORT/USER/PASSWORD/DB=postracker`，并把 `/opt/blockjournal/public/skins` 同步到 `/opt/qqbot/public/skins`（详见 UPDATE.md）。
  - 验证：check / build 通过，全量测试 **553/553**；本地连云端只读库自检真实数据（1076 个南瓜币采样点、337 玩家、335 加入时间），无头 Edge 截图 `logs/shot-bjportal-{list,profile-top,profile-chart,skins,join}.png`。

## 2.84.0 (2026-12-26)

- **后台「服务器 → 玩家」融合 BlockJournal 的玩家查询逻辑，改为 QQBot 原生界面**（用户：不是硬搬，代码变成 qqbot 的、界面要适合 QQBot）：
  - 后端新增 `src/features/bjplayers.ts`：把 BlockJournal `planDb.ts` / `joinData.ts` 的全量玩家聚合、玩家档案、加入时间快照、南瓜币历史/明细/全服走势、按名搜索与皮肤查询原样移植为 QQBot 的只读 CommonJS 模块；`src/http/bj.ts` + `src/http.ts` 暴露 QQBot 自己的 `/api/bj/players`、`/api/bj/player`（Token 鉴权，无 UUID 门禁）与 `/skins/*`、`/uploads/*` 材质路由。
  - 数据源：Plan 库（档案 / 时长 / 世界 / 会话 / 击杀 / 昵称 / 扩展资料）+ `data/join-times.json`（真实首次进服时间与 `#编号`，从 BlockJournal 复制）+ `QQBOT_BJ_DB`（默认 `postracker`，南瓜币曲线 / 变化明细 / 皮肤记录，可用 `QQBOT_BJ_DB_HOST/PORT/USER/PASSWORD` 覆盖；不可用则降级）；`only_full_group_by` 下修正 `MAX(bal.balance)`。
  - 前端：`public/index.html` 玩家表改为 # / 玩家（含加入编号）/ UUID / 加入时间 / 游玩时长 / 上线次数 / 最近上线 / 南瓜币 / 状态，支持搜索、6 种排序与分页；`public/js/server.js` 新详情弹窗为 QQBot 原生深色风格，融合 BJ 的皮肤头像与历史、世界时长分布条、南瓜币 SVG 曲线与变化明细、最近 12 次会话、最近击杀、历史昵称、权限组，以及原有 2.83.0 的登录 IP、地理位置、客户端版本、MC 原版统计、扩展表格、QQ 绑定。`public/admin.css` 补深色曲线/条形/皮肤样式。
  - 原 `/api/server/players`、`/api/server/player`、`playerDetails.ts` 与群命令不受影响；`core.js` 顶层 `loadOverview` 加 typeof 保护。
  - 验证：check / build 通过，全量测试 **553/553**；真库自检 337 玩家；无头 Edge 截图 `logs/shot-qqbot-players-{list,detail,detail-more}.png`。

## 2.83.0 (2026-12-26)

- **后台「服务器 → 玩家」全量资料与详情弹窗**（用户：要显示加入时间、游玩时间、IP 等等所有资料，点开可查看详情）：
  - 列表新增「加入时间（`plan_users.registered`）、累计游玩、最近在线、最近登录 IP（`plan_user_info.join_address` / `plan_sessions.join_address_id → plan_join_address`）、登录次数」；点任意一行或搜「查详情」打开完整档案弹窗（Esc / 点遮罩 / 关闭按钮退出）。
  - 详情：`src/playerDetails.ts` 只读汇总 Plan 库 20 组资料 —— 基础（UUID / 平台 / 首次加入 / 累计游玩 / AFK / 有效游玩 / 最长与平均单次 / 登录与被踢次数 / OP 与封禁）、战斗经济与延迟、登录 IP 与地理位置、Java/基岩账号与客户端版本/协议版本/权限组、扩展资料（前缀/家/监禁/禁言/余额等）、各世界各模式游玩时长、最近 20 次登录会话（含每次 IP / AFK / 击杀 / 死亡）、最近 15 次 PVP 击杀、历史昵称、MC 原版统计分类汇总与 Top 30（中文名映射）、扩展表格（任务等），以及本机器人 `bot_mc_bindings` 的 QQ 绑定记录。
  - 不改 Plan 任何表，详情查询全部 SELECT 且并发执行（真库单次约 50ms）；`PlanLookup.playerDetails` 为可选方法，老调用方与群命令不受影响。
  - 新增 `tests/playerDetails.test.ts`（3 条）；check / build 通过，全量测试 **553/553**。真库只读自检：337 玩家，详情返回 20 组字段 / 2 IP / 20 会话 / 30 统计。

## 2.82.0 (2026-12-26)

- **消息记录：所有群 / 私聊都显示卡片，每张卡片各自分页**（用户：所有存在的群和聊天都要显示，不是没有消息就不显示；每次都要显示消息，并且上下页每个卡牌都有）：
  - **原因**：原来整页只按全局分页拉 100 条消息（`GET /api/messages?limit&offset`），再按「哪个群 / 私聊」把这一页的消息临时分组画成卡片 —— 某个群这一页没消息，它的卡片就整个不见了；翻页也是全局翻页。
  - **会话列表接口**：新增 `GET /api/messages/conversations`（`listMessageConversations`），一次给出所有存在的会话：群目录（`getGroups`：成员表 / 群表 / 发送目标）∪ 消息里出现过但目录里没有的群；私聊（`scene='c2c'` 出现过的 user_openid）∪ 成员表里聊过私聊的人（`c2c_name` 非空）；有 `SERVER_RELAY` 消息时再加一张「服务器」卡。每个会话带 `key / scene / openid / title / total / lastAt`，有最近消息的在前、没消息的排后面（按标题）。支持 `?scene=group|c2c` 筛选。没消息的群 / 私聊 `total=0` 也返回，页面照样给卡片。
  - **`/api/messages` 按会话查**：`queryMessages` 新增 `groupOpenid`（`group=`）、`eventType`（`eventType=`）、`excludeEventType`（`excludeEventType=`）三个条件；群卡 `?group=<群openid>&excludeEventType=SERVER_RELAY`、私聊卡 `?scene=c2c&user=<openid>`、服务器卡 `?eventType=SERVER_RELAY`，都带同一套关键词 / 起止时间筛选。
  - **前端（`public/js/records.js`）**：`loadMessages()` 先拉会话列表，所有会话都画成卡片（没消息的卡片显示「这个会话还没有消息」，有筛选时「没有符合条件的消息」），然后每张卡片各自请求自己的第 1 页（并发 4 路、请求带序号防串台）；卡片内新增分页条「上一页 ｜ 第 x / y 页 · 本页 N 条 ｜ 下一页」，右上角「共 N 条」；每页条数仍跟顶部「50 / 100 / 200 条/页」；卡片底部发送框 / 📎 / 🖼 不变（服务器卡不带发送框）。底部原来那对全局「上一页 / 下一页」按钮去掉，换成会话统计（「共 N 个会话（群聊 X · 私聊 Y）· 每张卡片都能上下翻页 · 全部消息永久保留」）。
  - **CSS**：新增 `.msg-card-pager`（卡片内的分页条）与 `.msg-rows-empty`（卡片内空状态）。
  - **测试**：新增 `tests/messageConversations.test.ts`（按群 / 事件类型条件与参数、会话列表含没消息的群、服务器卡只在有消息时出现、排序、`scene` 筛选、两个接口参数）；`tests/records.test.ts` 期望对象补 3 个新字段。`npm run check` / `build` 通过，`npm test` 550 项全过。真库验证：5 个群（含 1 个从没发过言的 `ke_g__` 空群）+ 1 个私聊共 6 张卡片，空群卡片正常显示「这个会话还没有消息」+「第 1 / 1 页 · 本页 0 条」，大群「第 1 / 187 页 · 本页 100 条」。

## 2.81.1 (2026-12-26)

- **修「清除过期链接没用」：链接本身已过期（`expires_at` 过了）的记录直接清掉**（用户：怎么清除过期链接没有用）：
  - 原因：`pruneMediaLinks` 只有两条规则 —— 按 `created_at` 超过保留天数（默认 7 天）删、按条数上限删最旧的；而 QQ 附件链接约 2 小时就失效（`expires_at` = 收到时间 + 2 小时），条目卡片早标了「链接已过期」，可它们才登记不到一天、没到 7 天也没超条数，所以点「🧹 清理过期链接」只会清掉 0 条，自动清除也一样。
  - 修法：`pruneMediaLinks` 先清 `kind='media'` 且没缓存到磁盘、`expires_at IS NOT NULL AND expires_at < ?` 的记录（不管新不新），再按保留天数 / 条数清；返回值新增 `expired`（其中链接已过期清掉的条数），`deleted` 仍为总数；自动清除日志也带 `expired`。
  - 时区：`expires_at` 是 JS 按进程本地时间写的（`msgmedia.formatLocalTime`），比较的「现在」也用同格式本地时间字符串（新增 `opts.now` 便于测试），不依赖 MySQL `NOW()` 时区，云服务器进程 / MySQL 时区不一致时不会误删。
  - 前端：清理确认框 / 成功提示 / 卡片说明 / 按钮 title 都写明「链接已过期的直接清掉，再清超过保留条数 / 天数的」，提示里显示「（其中链接已过期 N 条）」。
  - 测试：`tests/retention.test.ts` 新增「链接已过期直接清、用同格式本地时间比较、仍只清未缓存外链」；全量 546 通过；真库自检（过期 3 小时的行清掉、未过期 1 小时的行保留，测试行已删）。

## 2.81.0 (2026-12-26)

- **图库过期链接自动清除 + 已经在图库的不再记录**（用户：图库过期链接自动清除；已经在图库的也不要记录）：
  - **自动清除（不用手点按钮）**：新增 `src/features/galleryprune.ts` 的 `runGalleryPruneTick`，挂在 `Scheduler` 的 30 秒 tick 上；按保留策略（`gallery.media_retention`：最多 maxRows 条 / 保留 maxDays 天）清掉还没缓存到磁盘的 `kind=media` 外链登记，只删数据库记录、不动 `/greetings/` 文件。开关与检查间隔存 `gallery.auto_prune`（`enabled` 默认开、`intervalMin` 默认 30 分钟，夹在 5~1440），上次运行时间 / 清掉条数也记在这里（重启不丢、间隔没到不重复跑）；启动时跑一次改为走同一函数（关着就跳过）。原来「登记附件时顺手清一次」的节流逻辑删掉，统一由 tick 驱动。新增 db 方法 `getGalleryAutoPrune` / `saveGalleryAutoPrune`（`src/db/greeting.ts`，`db.ts` 声明 + `NullDatabase` 桩）。
  - **已经在图库的不再记录**：`db.addGreetingImages`（消息附件自动登记）除同一 `path` 外，`name` 相同（`name` 非空）也算已在图库 —— 链接被「缓存到磁盘」后 path 变成 `/greetings/…`，同一张图再发一次（链接带新 rkey 签名）不会再记一条链接；查重 SQL 一次带上 `path IN (...) OR (name <> '' AND name IN (...))`，仍是一次 SELECT + 一条多行 INSERT。新增 `idx_greeting_name (name(191))`（`deploy/migrations/024-greeting-name-index.sql` + 建表 + 启动 `ensureIndex`）。历史资源 `GET /api/greeting/history` 的 `inGallery` 也认同名媒体；`POST /api/greeting/add` 带 `from:"history"` 时同链接 / 同名直接回 `duplicate:true`（`getGreetingImageByName`）不再新增。
  - **网页后台**：图库页新增「过期链接自动清除」卡 —— 保留条数 / 天数 + 自动清除开关 + 检查间隔 + 「保存策略」（`POST /api/greeting/retention`，保存前弹确认框，说明会按新策略删除未缓存的外链登记），卡上显示上次自动清除时间与条数；`GET /api/greeting/list` 返回新增 `mediaAutoPrune`；图库底部提示行带上自动清除状态与间隔。
  - **测试**：新增 `tests/galleryAutoPrune.test.ts` 5 条（同名已在图库不再登记、设置默认值 / 上下限 / 只改传了的字段、tick 开关关着不跑 / 到间隔跑并记时间 / 间隔没到不跑、`/api/greeting/retention` 保存与列表带出、历史资源同名 `inGallery` 与导入 `duplicate`）；`tests/messageHotPath.test.ts` 跟进批量登记带 name 查重。全量 545 通过；`npm run check`、`npm run build` 通过；真库自检索引建成、设置的读写与同名去重生效（测试数据已清）。

## 2.80.1 (2026-12-26)

- **网页后台所有删除 / 移除 / 清理操作统一先弹确认框**（用户：每个删除都要有是否确认删除）：
  - 补上三处遗漏：活动报名名单「移除」→ 确认「确定把「某某」移出这场活动的报名名单吗？」；公会战「取消报名」→ 确认「确定把「某某」从公会战报名名单里移出吗？」；消息记录「🧹 清理旧附件」→ 填完天数后再确认「确定删除超过 N 天的消息附件 / 卡片内容吗？消息正文会保留，删掉的内容无法恢复」（填 0 只关闭策略，不删数据，不弹确认）。
  - 其余删除入口逐一复核都已有确认：活动 / 模板 / 定时任务 / 图库图片 / 自定义命令 / 倒计时 / MC 解绑 / 常用目标 / 服务器 / 公会解散（输全名）/ 公会成员移出 / 公会战提前结算与赛季 / AI 记录清空 / 过期链接清理 / 运行日志清空 / 清空积分与倒计时 / 恢复默认设置 / 批量踢出（输「确认踢出」+ 可选密码）。
  - 新增 `tests/deleteConfirm.test.ts` 守门测试：扫 `public/js/*.js` 里所有删除 / 移除 / 清理 / 取消类接口调用，前面必须有 `uiConfirm` / `uiPrompt` 确认框，防止以后新增删除功能漏掉确认。纯前端改动，升级后刷新管理页（Ctrl+F5）即可。

## 2.80.0 (2026-12-25)

- **优化 6/7/8：消息热路径合并、配置读缓存、群友表分块渲染**（`待优化问题.md` P1 三项）：
  - **消息热路径 SQL 合并**：`upsertMember` 原来 2 条 SELECT（本群群名片 + 成员两个名字）合并成 1 条 `members LEFT JOIN member_groups`，改名记录 / `members` upsert / `member_groups` upsert 用 `Promise.all` 并发（群聊 5 条 SQL → 3 条、私聊 2 条，串行等待 3 次 → 1 次）；新增 `addGreetingImages` 批量登记，一次 `SELECT ... WHERE path IN (...)` 查已存在 + 一条多行 `INSERT` 写新增（原来每个附件 3 条 SQL），批内重复链接去重；`registerAttachmentLinks` 优先走批量方法，旧桩退回逐条。整条群聊文本消息 6 → 4 条 SQL，带附件的消息不再随附件数线性增长。
  - **`getMediaBase()` 读缓存**：按数据库实例隔离的 5 秒 TTL 内存缓存（`MEDIA_BASE_CACHE_MS = 5000`，空值也缓存），`setMediaBase` 写入后立即失效，另导出 `clearMediaBaseCache()`；图库列表 / 发图 / 欢迎语 / 引导图不再每个请求查 `bot_settings`。
  - **群友档案表分块渲染**：后端 `/api/members?limit=all` 保持全量；前端 `renderMemberTable` 拆出 `memberRowHtml` + `appendMemberChunk`，首屏先渲染 200 行，表尾「继续加载（还有 N 位）」由 `IntersectionObserver` 滚到底自动追加（不支持时点按钮），提示显示「已显示 X / Y 位（共 Z 位）」；筛选、表头全选与批量踢出仍按全量计算，行为不变。
  - **测试与验证**：新增 `tests/mediaBaseCache.test.ts`（缓存命中 / 按库隔离 / 写入失效 / TTL 过期）与 `tests/messageHotPath.test.ts`（批量登记去重与 SQL 条数），`tests/memberGroupCard.test.ts` 补热路径 SQL 计数断言，`tests/msgmedia.test.ts` 补批量登记与失败静默用例；全量 538 测试 537 通过 / 1 跳过 / 0 失败，`npm run check` 通过（14 个引用、13 个 JS 语法合法）。纯后端 / 前端脚本改动，升级后重启服务并刷新管理页即可。

## 2.79.0 (2026-12-25)

- **优化 3/4/5：图库与消息保留策略、索引补齐、媒体短时签名链接**（`待优化问题.md` P0/P1 三项）：
  - **图库自动登记上限 + 分页**：`bot_greeting_images` 加 `idx_greeting_kind_id (kind, id)`；`listGreetingImages` 支持 `offset` 分页，新增 `countGreetingImages` / `greetingMediaSummary`（统计卡与分页无关），`/api/greeting/list` 返回 `total` / `hasMore` / `offset` / `limit` / `mediaRetention`，前端图库加「加载更多」；媒体库外链默认最多 5000 条 / 7 天，收消息登记按 5 分钟节流自动触发清理，也可在图库点「🧹 清理过期链接」调上限或手动清理（`/api/greeting/cleanup`）。清理只删 `kind=media` 且尚未缓存到本地的外链记录，绝不删 `/greetings/` 文件。
  - **消息索引 + 可选保留策略**：`bot_messages` 加 `idx_messages_group (group_openid, received_at)`、`idx_messages_scene (scene, received_at)`（按群 / 场景搜不再全表扫）；新增 `pruneMessageAttachments`，默认超过 7 天只清空 `attachments` / `ark_data` 长 JSON，正文与消息行永久保留；启动跑一次，消息记录页「🧹 清理旧附件」可改天数或填 0 关闭（`/api/messages/prune`），设置存 `bot_settings`（`message.attachment_retention_days`）。
  - **短时签名替代 `?token=`**：三条新窗口媒体路由（`/api/messages/attachment`、`/api/greeting/view`、`/api/greeting/download`）不再接受把长期 Token 放 URL，改为 10 分钟有效、绑定路径与查询参数的 `?exp=&sig=` HMAC-SHA256 签名（密钥仍为 `QQBOT_HTTP_TOKEN`），header `X-Local-Token` 仍可用；前端 `public/js/hmac.js` 同步生成签名。签名不能调用任何管理 API，过期 / 改参数 / 换路径即 401。**升级后需刷新管理页**以生成新链接，旧 `?token=` 媒体链接会失效。
  - **迁移与验证**：`deploy/migrations/023-indexes-and-retention.sql`（幂等）+ 启动 `ensureIndex` 自动补三个索引；新增 `tests/mediaSign.test.ts`（含前后端 HMAC 一致性）、`tests/retention.test.ts`；全量 529 测试 528 通过 / 1 跳过 / 0 失败，`npm run check` 通过（14 个引用、13 个 JS 语法合法）。

## 2.78.1 (2026-12-25)

- **README 查缺补漏（与代码 / CHANGELOG 对齐）**：
  - 清掉残留的 2.77 旧描述（`msg-media` 自动下载 / 补缓存、历史资源「图片下载转存」），把消息记录、图库、群友档案三行统一到 2.78 现状；修掉群友档案表格里多出的一根竖线与 `/api/server/overview` 行里未转义的 `|`。
  - 补齐管理 API 表：活动 16 条、定时任务 8 条、图库 10 条（list/history/upload/add/base/enable/kind/delete/compress/reset）、`/api/usage` 与兼容旧版 `/api/messages/media/cache`；现在代码里所有 `/api/...` 路径都能在 README 查到。
  - 数据库表清单补齐 18 张漏列的表（events / schedules / member_names / member_changes / mod_settings / mod_violations / ai_sessions / feeds / game_stats / love_saves / achievements / race_bets / wheel_logs / bombs / votes / vote_ballots / pets / bonds），表总数更正为 55，`deploy/schema.sql` 更正为 50；迁移清单补 018–022。
  - 顶部路径与 Node 版本更正（`C:/Users/admin/.mic/QQBot`、Node ≥20 推荐 22）；群友档案章节补 2.67–2.69 要点；图库章节明确「手工外链会下载转存 vs 历史资源 / 自动登记只记链接」与「发消息图库选择器只列已缓存到磁盘的」；云端部署补 `COMMIT-MESSAGE.txt` 与提交信息说明；常见问题补「图片裂图 / 附件过期 / 视频点开变 download / 媒体库条目」4 条。
  - 纯文档更新，无需重启机器人（刷新页面即可；云端包照常出具）。

## 2.78.0 (2026-12-25)

- **消息附件全部自动进图库（只记链接 + 显示过期时间 + 批量缓存到磁盘）；修视频点击变下载（文件名 download 无后缀）**（用户 1：不管过不过期都存到图库，用链接不要下载，每个显示过期时间，可批量选择是否缓存到磁盘；用户 2：视频点击变成下载、没后缀、名字对不上，也改链接不要下载 + 显示过期 + 批量缓存）：
  - **找到裂图真凶**：QQ 架构 CDN 见到 `Referer` 直接 400 `invalid url`（curl 带 Referer 即复现）—— 所以图片 `<img>` 加 `referrerpolicy="no-referrer"`，点开的链接 `rel="noopener noreferrer"`；去掉 2.77 的「收到就下载图片到 msg-media」自动行为与前端 onerror 补缓存（`bot.ts` 不再 prefetch，收消息只登记图库链接）。
  - **图库新增链接型条目**：`bot_greeting_images` 加 `expires_at`（启动 `ensureColumn` 自动补列 + `deploy/migrations/022-greeting-link-expiry.sql`）；`GreetingKind` 加 `media`（消息附件自动登记的媒体库，不进早安 / 晚安轮转，`pickGreetingImage` / `peekGreeting` 已排除）；`greetingColumns` / `addGreetingImage` 带 `expiresAt`；`listGreetingImages('media')` 只查 media。
  - **自动登记**：`src/features/msgmedia.ts` 新增 `attachmentExpiresAt`（收到时间 + 2 小时估算，rkey 不透明解不出准确时间）、`registerAttachmentLinks`；`bot.ts` 消息入库后调用（图片 / 视频 / 语音 / 文件全都登记，不下载）。
  - **过期显示**：`publicView` 新增 `isLink` / `isLocal` / `expiresAt` / `linkExpired`；历史资源列表也带 `expiresAt`。
  - **查看 / 下载代理**：新增 `proxyMedia`（流式转发 + Range）：`GET /api/messages/attachment?id=&index=&mode=view|download`（view 内联看/播放，download 用原名带后缀，不再是 `download` 无后缀）+ `GET /api/greeting/view|download?id=`；这三条新窗口链接允许 `?token=`（其它接口仍只认 header）。
  - **批量缓存到磁盘**：`POST /api/greeting/cache {ids}` 逐条下载（图片压缩、视频/语音/文件 ≤32MB 原样），原地 `updateGreetingImageFile` 换成 `/greetings/xxx`（不产生重复条）；`downloadRemote` 加 limit 参数。
  - **前端**：图库卡片加 ☑ 勾选框、有效期 / 已过期标签、查看 / ⬇ 下载 / 缓存到磁盘按钮、链接原文；工具栏加「全选 / 已选 N / ⬇ 缓存到磁盘（选中）」；用途筛选加「媒体库（消息附件）」；kind 下拉加「媒体库」；「发消息」「卡片输入框」的图库选择器只列已缓存到磁盘的；历史资源导入改「仅链接」并带 `name` / `expiresAt`。
  - **消息记录**：附件旁显示「有效期至 MM-DD HH:MM」/「链接已过期」；视频、语音、文件链接走 `/api/messages/attachment?...mode=view`（新窗口播放/查看），另附 ⬇ 下载。
  - 新增 `tests/msgmedia.test.ts`：过期时间、附件登记（全类型 / kind=media / expiresAt）、附件代理（inline + 文件名）、批量缓存到磁盘、`/api/messages/attachment` 路由与 token 校验；全量 521 通过 / 1 跳过；tsc 0。

## 2.77.0 (2026-12-25)

- **修消息记录图片附件裂图（QQ 附件签名链接过期）**（用户：截图里 multimedia.nt.qq.com.cn 的那张图是裂的）：
  - 原因：QQ 官方附件链接带 rkey 签名，过一会儿就失效；页面之前直接拿原链 `<img src>`，于是裂图。
  - 新增 `src/features/msgmedia.ts`：收到消息后把图片附件下载到 `public/msg-media/<sha1>.<ext>`（≤15MB，20 秒超时），并在 `attachments` JSON 里回写 `local: "/msg-media/…"`；同名 sha1 只留一份；下载失败静默。
  - `src/bot.ts`：`insertMessage` 成功后 `prefetchMessageAttachments`（只在有附件时）；`src/db.ts` 新增 `getMessageAttachments` / `updateMessageAttachments`。
  - `src/http.ts`：`/msg-media/` 静态出口（免 Token，只认白名单：sha1 + 图片后缀，带 Content-Type）；`POST /api/messages/media/cache {id,index}` 补缓存。
  - 前端：图片附件优先 `a.local || 原链`；`<img onerror>`（捕获阶段委托）自动调补缓存接口，成功就换成本地地址（只试一次，失败不弹窗）。
  - 图库「历史资源」也接上：`historyMediaType` 列表带 `local`，缩略图用本地缓存；导入时若已缓存直接读本地文件（链接过期也能导入）。
  - 新增 `tests/msgmedia.test.ts` 6 条（类型判断、JSON 解析、下载落盘+回写+不重复下载、失败不写库、预下载只挑图片、静态白名单与补缓存接口）；全量 516 通过 / 1 跳过；tsc 0。

## 2.76.0 (2026-12-25)

- **图库扩容成「各种媒体」+ 消息卡片输入框可发媒体 / 选图库**（用户：图库怎么只存图片，其他获取到或手动存的各种媒体都要记录链接或文件；除服务器卡片外，卡片输入框旁边也能加媒体 / 选图库）：
  - 图库数据：`bot_greeting_images` 新增 `media_type`（image / video / audio / file）与 `name`（原始文件名 / 链接标题）；`deploy/migrations/021-gallery-media.sql`（幂等）+ 启动 `ensureColumn` 自动补列；`GreetingImageRow` / `addGreetingImage` 带上这两个字段。
  - 图库接口：「上传本地媒体」不再只收图片 —— 认得出图片仍走 8MB + 压缩；视频 / 语音 / 文件 ≤32MB，原样落盘（sha1 + 原后缀）并记 `mediaType` / `name`；外链添加非图片只记链接 + 类型（`/api/greeting/add` 认 `mediaType` 或按后缀判断）；列表带 `mediaCounts` 与 `type` 筛选；「压缩大图」只压图片（视频等跳过）；静态出口 `/greetings/xxx` 支持 mp4 / mp3 / pdf 等后缀 + Range（视频可拖进度条）；「历史资源」扫描改成**所有附件**（`listHistoryImageAttachments` 不再只挑 `image/*`，每条带 `mediaType`）。
  - 早安 / 晚安取图（`pickGreetingImage`）仍只从 `media_type='image'` 里挑，不会把视频当插图发出去。
  - 前端：图库页「上传本地媒体（图片 / 视频 / 语音 / 文件）」、类型筛选下拉、卡片缩略图（图片 img / 视频 video 首帧 / 语音 🎵 / 文件 📎 + 文件名）、统计卡「媒体总数」+ 图片/视频/语音/文件分布、历史资源卡片按类型标标签。
  - 消息卡片输入框（服务器卡片除外）新增 **📎 本地文件**（≤5MB，base64 走 `/send` `msg_type:7`）与 **🖼 图库**（浮层网格，带 `media_gallery_id` + `media_type`）；「发消息」页的图库选择器也按媒体类型显示缩略图并带 `media_type`。
  - 测试：新增 `tests/galleryMedia.test.ts` 6 条（附件归类、视频上传落盘、外链记链接、类型筛选与计数、压缩只压图片、静态白名单），`tests/greetingHistory.test.ts` 跟进「历史资源含视频」；全量 510 通过 / 1 跳过；tsc 0。

## 2.75.0 (2026-12-25)

- **消息记录新增「服务器」分类卡片 + QQ 式日期分隔 + 卡片内直接回复**（用户：额外加一行服务器信息记录，是服务器分类卡片，记录自己转发的服务器消息；日期同一天只显示一个、换天中间横杠分隔、只留时分秒；加输入框发到对应消息）：
  - **服务器卡片**：`db.insertServerMessage` 把群服互通转发到群的服务器消息（chat / join / leave / death）写入 `bot_messages`（`event_type=SERVER_RELAY`、`author_name` 记服务器名、`group_openid` 记转到的群）；`src/features/mcbridge.ts` 发送成功后顺手入库（写库失败不影响发群）；前端把 `SERVER_RELAY` 归成一张「服务器」卡片（橙色标签、作者名前面 📡）。
  - **日期优化**：消息行时间改成 `时:分:秒`（`HH:MM:SS`）；同一张卡片里同一天只在开头出一条横杠分隔（`.msg-day`，文案：`今天 · 12月25日 周五` / `昨天 · …` / `12月25日 周五` / 跨年带年份），换天才再出一条。
  - **卡片底部输入框**：每张卡片底部一个发送表单（`.msg-send-form`）→ `POST /send` 发到该卡片对应的目标；为能直接回复到人，**私聊改成按人分卡**（`u:<userOpenid>`，标题用对方昵称 + 橙色「私聊」标签），群聊仍按群分卡；服务器卡片发到它被转发去的群。
  - 测试：`tests/messageMedia.test.ts` 新增 2 条（`insertServerMessage` 入库字段、插件转发后写入消息记录），全量 504 通过 / 1 跳过；tsc 0。

## 2.74.0 (2026-12-25)

- **图库增加「历史资源」 + 发消息可直接选图库的图**（用户：图库增加历史资源，发信息那就可以选择图库的资源）：
  - 图库「历史资源」：新 `GET /api/greeting/history?limit=60` 从 `bot_messages.attachments` 扒出所有收过的图片附件（`db.listHistoryImageAttachments`：只看 `contentType` 是 `image/*`、按 url 去重、时间新的在前，带来源群名 / 发送者 / 时间 / 尺寸）；图库页底部新卡片「历史资源」→ 扫描后逐张 / 全部导入（走 `/api/greeting/add` 带 `from:"history"`，`created_by` 记 `web:history`；下载转存 + 压缩，拉不动才退外链）；外链型已在图库的标「已在图库」。
  - 发消息选图库：`/send` 新增 `media_gallery_id`（`greetingSendSource` 把图库 id 变成可上传的源：`/greetings/xxx` 读本地文件，外链直接给 URL；找不到图 / 文件丢了回 400）；发消息页「图片 / GIF / 视频」下新增 **🖼 从图库选择** 按钮 + 图库图网格选图（选中后显示 `已选图库 #id · 宽×高`，清除按钮可取消）。
  - 新增 `db.getGreetingImageById` / NullDatabase 桩；测试 `tests/greetingHistory.test.ts` 3 条，全量 502 通过 / 1 跳过；tsc 0。

## 2.73.0 (2026-12-25)

- **消息记录存附件 / 结构化卡片，`<faceType=…>` 表情标签解析**（用户：消息记录里的 `<faceType=6,faceId="0",ext="…">` 是什么；能不能记录图片 / 表情 / 视频 / 小程序卡片链接）：
  - 先回答：`<faceType=…>` 是 QQ 客户端内嵌的表情标记（faceId 是表情编号，`ext` 是 base64 的 `{"text":"描述"}`，你那条解出来是空串），不是文字也不是图片；之前入库只存 `content`，官方事件里的 `attachments` / `ark_data` 根本没落库。
  - 后端：`bot_messages` 新增 `attachments`（MEDIUMTEXT，JSON：url / contentType / filename / size / width / height / voiceWav / asr）与 `ark_data`（MEDIUMTEXT，官方结构化卡片 JSON）；`insertMessage` 写入，`queryMessages` / `searchMessages` 读出；`types.ts` 新增 `MessageArkData`、`MessageContext.arkData`，`context.ts` 把 `ark_data` 带进来。`ensureColumn` 启动自动补列 + `deploy/schema.sql` + `deploy/migrations/019-message-attachments.sql` / `020-message-ark-card.sql`（幂等）。
  - 前端：消息卡片 / 气泡把 `<faceType=…>` 解成 `[表情:描述]`（无描述就 `[表情]`）；附件渲染为图片缩略图（点开原图）、🎬 视频 / 📎 文件 / 🎤 语音（带 ASR）链接；`ark_data` 渲染成卡片块（预览图 + 来源标签 + 标题跳官方 `jump_url` + 描述）。
  - 测试：新增 `tests/messageMedia.test.ts`（附件与 ark_data 入库、查询取出），全量 499 通过 / 1 跳过；tsc 0。
  - 说明：官方附件 `url` 是带签名的下载链接，**可能有时效**（过期就打不开），要长期留存需要收消息时下载到本地；结构化卡片只存官方给的 `ark_data`（`fields.jump_url` 等），进群前的旧消息无法回溯。

## 2.72.0 (2026-12-25)

- **消息卡片：比例 350×450、卡内滚动、列数随宽度自适应**（用户：参考高度 450px 宽 350px；卡内可鼠标滚动；一行数量随宽度变）：
  - `.msg-cards` 改成 `repeat(auto-fill, minmax(min(350px, 100%), 1fr))`（不再写死三列 / 两个断点），屏宽变列数自动重算；
  - `.msg-card` 固定 `height: 450px` + flex 纵向，卡片头 `flex: 0 0 auto`，`.msg-rows` `flex: 1 1 auto; min-height: 0; overflow-y: auto`（带细滚动条 + `overscroll-behavior: contain`）——卡里消息多了就能在卡内滚动，卡片本身不拉高；
  - 卡片内行按 350 宽收紧：时间只到分钟（`MM-DD HH:MM`，72px）、作者名最大 78px 省略号；空状态 / 加载中卡片加 `msg-empty` 占整行不拉高。

## 2.71.0 (2026-12-25)

- **消息记录卡片一行三个 + 右下角气泡改增量拉新**（用户：一行三个卡片、多的换行；`/api/messages?limit=20` 是不是请求太频繁，能不能有新的只加新的）：
  - 前端 `.msg-cards` 改网格：`grid-template-columns: repeat(3, minmax(0,1fr))`（≤1500px 两列、≤1000px 单列），多了自动换行；卡片头 / 紧凑行也收窄了一点。
  - 后端 `/api/messages` 新增 `since` 参数（`db.queryMessages` 条件 `received_at >= ?`，秒级归一化），只回该时间之后的新消息；`since` 无新消息时回包基本是空的。
  - 气泡轮询：首次 / 打开面板 / 手动 ↻ 全量拉 20 条（`loadMsgBubble(true)`）；平时只带 `since=<已知最新 receivedAt>` 拉增量，按 id 去重（同秒重复）后拼到列表最前，新到的标 `is-new`、未读数累加，列表封顶 40 条；面板开着 5 秒一次、收着 10 秒一次，页面在后台不拉，`visibilitychange` 回前台立即补一次。
  - 测试：新增长量参数用例（db `queryMessages` 带 `received_at >= ?`，接口 `since` 透传），全量 497 通过 / 1 跳过；tsc 0。

## 2.70.0 (2026-12-25)

- **消息记录按会话分类卡片 + 全局右下角消息气泡**（用户：增加分类显示哪个群 / 私聊，缩小行高，一个分类一个卡片；全局右下角气泡显示消息记录的消息）：
  - 消息记录页：`loadMessages` 把当前页消息按「群 OpenID / 私聊」分组，每个分类一张 `.msg-card` 卡片（卡片头：群聊标签 + 群名 + 群 OpenID 尾号 + 本页条数）；卡内改用紧凑 flex 行 `.msg-row`（时间 / 发送者 / 非普通消息事件小标签 / 内容，行高比原表格小）。群名取自群目录（`/api/groups` + `groupLabelOf`），拿不到用「群 尾号」。原 `messageBody` 表格换成 `messageCards`。
  - 全局右下角消息气泡（所有页面都有，`#msgBubbleWrap`）：💬 圆钮 + 未读角标，点击展开「消息记录 · 最新」面板（最近 20 条：私聊/群标签 + 发送者 + 时间 + 内容，新到的亮边框）；每 6 秒拉一次 `/api/messages?limit=20`，有新消息亮角标，打开面板后清零；面板里「全部」跳到消息记录页、↻ 手动刷新；没 Token / 接口失败时静默不打扰。
- 仅前端 `public/index.html` 改动；tsc 0；全量 496 通过 / 1 跳过。

## 2.69.0 (2026-12-25)

- **群友档案界面和详情：补齐提示标签**（用户：没记录 OpenID、没有 QQ 号、退群、禁言的都要显示标签，界面和详情都要）：
  - 前端新增 `memberFlagTags()`（列表行名字后 + 详情抽屉顶部共用）：无 OpenID（`qun:QQ号` 占位）、无 QQ 号、已退出 / 已被踢出、禁言中（悬停显示到期时间 / 剩余 / 原因）。
  - 列表的禁言状态：`loadMutes()` 改为取 `/api/mutes?limit=500`，缓存 `openid → 当前禁言记录`（`memberMuteCache`）并在渲染后即时刷新标签；列表 / 解除禁言后都会更新。
  - 详情：顶部同样带这排标签；ID 区占位档案不再把 `qun:QQ号` 当 OpenID 展示（显示「无 OpenID · 未记录真实 OpenID（Q群导入占位）」），没 QQ 号的文案改成「未记录」。
- 全量 496 通过 / 1 跳过；tsc 0。仅前端 `public/index.html` 改动。

## 2.68.0 (2026-12-25)

- **群名片按群单独记**（用户：群友档案的群友名字每个群都是不一样的，要单独记）：
  - 新列 `bot_member_groups.group_card`（本群群名片，同一个人在不同群可以不同）；`deploy/schema.sql`、`deploy/migrations/018-member-group-card.sql`（幂等）、启动自动补列 `ensureColumn` 都加上了。
  - 启动一次性回填 `migrateMemberGroupCards`（`bot_meta.member_group_card_v1` 幂等）：先拿 `bot_members.group_name` 回填 `last_group_openid` 那个群，其它群从历史群消息取每个人在该群最后说的名字。
  - 写入：群消息 `upsertMember`（同时把 `member_groups.group_card` 写上，改名判定按本群旧名片比，不再拿别的群名片误记改名）；官方同步 `ensureMembers`（本群旧名片变了才记变更历史，并写 `group_card`）；进群事件 `markMemberJoined`（若带了昵称就写本群名片）；「从 Q群 导入」`importQunMembers`（`card` 写进本群 `group_card`，变更历史 oldValue 用本群旧名片）。
  - 读取：群友档案列表选了某个群时展示名用该群 `group_card`（`getMembers`/`searchMemberPicks`，取不到才回退全局名）；详情「所在群」每条带该群名片（`getMemberGroups` 返回 `card`，详情抽屉显示「名片 xxx」、名字区优先显示点击进来的群名片）；`listGroupMemberProfiles`（踢人候选）名字也优先用本群名片；搜索也认各群名片（`groupCards`）。
- **批量管理 · 按维度筛人踢出：活动报名下拉框没数据修复**：
  - 原因：`#kickActivity` 只在点「筛选候选人」后拿返回的 `activities` 才填，选完目标群 / 刚进页面时下拉里只有「（不按活动筛）」。
  - 修：前端新增 `kickLoadActivities()`，选完目标群（`kickGroup.onchange`）和 `loadMembers` 后自动请求 `GET /api/activities?groupOpenid=…&limit=200` 把该群活动填进下拉；点「筛选候选人」仍会再对齐一次。
- 新增 `tests/memberGroupCard.test.ts` 3 条（列表按群展示名片、发言写 `group_card` 且按本群旧名片判改名、详情所在群返回名片）；全量 496 通过 / 1 跳过；tsc 0。
- 无新表；老库启动自动补列并回填，无需手动迁移。

## 2.67.0 (2026-12-25)

- **群友档案不再被 500 条截断**（用户：档案总数最多才 500，要显示全部）：
  - `src/http.ts` `/api/members` 支持 `limit=all`（传 0 给 `db.getMembers` → SQL 不拼 `LIMIT`；数字上限 500 → 100000）；`/api/member/export.csv` 改为全量导出（原来固定 `getMembers(500)`）。
  - `src/db.ts` `getMembers(limit <= 0)` 不拼 `LIMIT`。
  - `public/index.html` 群友档案 `loadMembers` 改传 `limit=all`，档案总数 / 列表 /「显示 X / Y 位」都按全库（或当前筛选）全部显示。
  - 新增 `tests/memberProfile.test.ts`：600 人场景验证 `limit=all`、>500 的数字 limit、CSV 全量；全量 493 通过 / 1 跳过。
  - 顺带重建了被 `.gitignore` 的 `data/` 规则挡掉的 `src/data/fortune.ts`、`src/data/soup.ts` 语料（按脚本从开源源重新生成，tsc 0）。
- **每次更新出云端压缩包**（用户：每次都要生成本次更新打包云端的压缩包）：
  - 新增 `scripts/package-patch.sh`：`npm run build` 后按 git 改动自动生成 `dist-deploy/qqbot-patch-YYYYMMDD-HHMM-update.tar.gz`（只含本次改动的 dist / public / 文档 / 迁移，按 `/opt/qqbot` 相对路径）与 `-full.tar.gz`（完整 dist + public + deploy + 文档，可选 `--with-data`）；两包都带 `UPDATE.md`（文件清单 + 解压重启命令 + 本次更新摘要）与 `COMMIT-MESSAGE.txt`（本次提交信息，可用 `--msg` 指定，缺省按 CHANGELOG 最新一节生成）。
  - 每次更新生成提交信息并按其提交（本次：`feat: 群友档案全量显示，取消 500 条上限；新增云端更新包脚本 (2.67.0)`）。
  - `.gitignore` 补 `.workbuddy/fortune-src` / `.workbuddy/soup-src`（语料源缓存不进仓库 / 不进包）。
  - 本次已出 `dist-deploy/qqbot-patch-20261225-*-update.tar.gz` 与 `-full.tar.gz`；解压覆盖 `/opt/qqbot` 后 `systemctl restart qqbot`（无数据库改动）。

## 2.66.0 (2026-12-23)

- **修 Q群导入（「从 Q群 导入」）两个 bug**（用户：不勾「只预览不写库」报 `Unknown system variable 'openid'`；每次只有第一页）：
  - **写库报 `Unknown system variable 'openid'`**：`src/db.ts` `importQunMembers` 里的 SQL 残留了 87 处 `@@openid@@` 之类的占位符（以前打补丁时没替换成反引号）—— `SELECT @@openid` 被 MySQL 当成系统变量。全部替换成 `\`openid\`` 等；`/只预览不写库` 勾着时只跑 SELECT 没暴露，取消勾选真写库就炸。新增测试：`src/db.ts`里不许再出现`@@` 占位符。
  - **每次只有第一页（41 人）**：`src/qun.ts` `fetchQunMembers` 首页会依次试 bkn 变体（skey 带不带 `@` 算出的 bkn 不一样，不带 `@` 的那个会 `ec=4`），首页靠后面的 bkn 才成功时，翻页循环却固定用 `bkns[0]`（错的那个）→ 第二页拿到空页就收工。现在**记住首页试出来的那个可用 bkn**（`activeBkn`）翻页继续用；某页空了先换其它 bkn 写法再试，再换小一点的页跨度。新增测试：首页 bad→good、之后 st=10/20 页都用 good、共 25 人全拉回来。
  - 实测：用用户提供的 Cookie 拉群 1105621074（264 人）—— 修前 `total 264 members 41`，修后 `total 264 members 264`；另在临时库 `qqbot_qun_smoke` 跑了 `importQunMembers`（dryRun + 真写 + 二次导入 marker 对账）OK 后已删库，未碰正式数据。
  - 测试：全量 **493/493** 通过。

## 2.65.0 (2026-12-23)

- **修正：一键获取群成员只用官方 QQ 机器人接口**（用户澄清「我是让你用官方QQ一键获取，和获取QQ号是两种」）：
  - 回退 2.64.0 的「官方没权限自动改用 Q群管家」兜底：`src/http.ts` `/api/members/sync` 不再读 `qunCookie`、不再调 `pullMembersViaQun`；官方 `GET /v2/groups/{group_openid}/members` 报 `40012010 应用无接口访问权限` / `11253`（平台内邀·白名单能力）时只如实回 502 + `permissionDenied:true`，error 里带上白名单提示（去 QQ 开放平台申请）。`src/features/membersync.ts` 只留 `isOfficialMembersDenied()` 与提示文案 `OFFICIAL_MEMBERS_DENIED_HINT`（删掉 `pullMembersViaQun`）。
  - 「从 Q群 导入」不变：那是 qun.qq.com 的 Cookie / 名单，补的是 QQ 号 / 群名片 / 群内最后发言，和官方成员名单是两种数据来源、互不替代。
  - 官方接口调用对齐文档：`getGroupMembers(groupOpenid, cursor)` 只带 `cursor`（去掉多余的 `limit`；官方每页最多 30 条，游标 `next_cursor`），`listGroupMembers` 默认最多 40 页；解析官方字段 `username / member_role(member|admin|owner) / joined_at(RFC3339) / union_openid / bot`，新增 `OfficialGroupMember` 类型与 `rfc3339ToLocal()`（东八区）。
  - 一键获取（官方）顺带写回更多官方数据：`syncRoster` 把 `role` / `joinedAt` 交给 `db.ensureMembers`；`ensureMembers` 把群身份写进 `bot_member_groups.qun_role`（0 成员 / 1 管理员 / 2 群主）、入群时间写进 `join_at`，变了记一条资料变更历史（field `qunRole` / `joinAt`，source=`official`）。
  - `public/index.html`：去掉 `qunCookieFromUi()` 与「已改用 Q群管家」的弹窗文案，恢复为官方接口结果弹窗；按钮 title 与「从 Q群 导入」面板说明改成「官方接口（白名单能力，40012010 需去平台申请）与 Q群导入是两种来源」。
  - 测试：重写 `tests/membersync.test.ts` 4 条（权限报错识别 + 提示文案 / 官方字段映射与翻页 / syncRoster 把 role+joinedAt 交给 ensureMembers / 带 qunCookie 也走官方、失败如实 502）；全量 491/491 通过。
  - `/群成员` 命令同步改到新的 `getGroupMembers(groupOpenid)`（单页，`username` 优先）。

## 2.64.0 (2026-12-23)

- **「一键获取群成员」官方接口无权限（40012010 应用无接口访问权限）→ 自动改用 Q群管家 名单**：
  - 现象：`POST /api/members/sync {"allGroups":true}` 全部群报 `OpenAPI 调用失败 code=40012010: 应用无接口访问权限` —— `GET /v2/groups/{group_openid}/members` 是 QQ 开放平台的白名单能力，应用没开通就整群拉不到（不是代码问题）。
  - 新增 `src/features/membersync.ts`：`isOfficialMembersDenied(msg)` 识别 40012010 / 11253 / 无接口访问权限 / permission 等；`pullMembersViaQun(db, {groups, cookie|curl, markLeft, fetchImpl})` 逐群用 `fetchQunMembers` 按群号拉全员 → `importQunMembers` 并进档案（QQ 号 / 群名片 / 入群时间 / 最后发言 / 身份，记变更历史）；名单完整（members ≥ total）才允许标「已退出」；没有记录群号的群返回 `failed` 带「先在从 Q群 导入里填群号」；Cookie 只在这次请求里用，不落库。
  - `src/http.ts` `/api/members/sync`：所有群都失败且是权限错误时——请求带 `qunCookie`（或 `qunCurl`）且能解析出 Cookie/skey（或 cURL）→ 走 Q群管家 兜底，成功返回 200 `{ ok:true, via:'qun', fetched, added, updated, claimed, rejoined, left, failed[], officialError }`；Q群管家也失败 → 502 带两边错误；没带 Cookie → 502 带 `permissionDenied:true` 与提示（申请白名单 / 用 Q群管家 + 记住 Cookie）。
  - `public/index.html`：`qunCookieFromUi()`（页面 Cookie 输入框 → cURL 输入框 → localStorage 记住的 Cookie）；「⚡ 一键获取群成员」「同步群成员」两个按钮请求里带上 `qunCookie`；成功弹窗写明「官方群成员接口没有权限（40012010），已改用 Q群管家 拉取：…」并带「补全资料 N 人」；按钮 title、「从 Q群 导入」面板说明补了 40012010 与做法。
  - 测试：新增 `tests/membersync.test.ts` 4 条（错误识别 / Q群管家 逐群并档 + 完整才标退群 / 半截不标 + Cookie 失效带回错误 / 接口无 Cookie 时 502 permissionDenied+白名单提示）；全量 **491/491**。
  - 使用：先在「从 Q群 导入」贴一次 qun.qq.com 的 Cookie 并勾「记住 Cookie」（每个群还要有群号：qun.qq.com 地址 #gid= 后面那串，导入过一次会自动记），以后点「⚡ 一键获取群成员」就会自动走 Q群管家。

## 2.63.0 (2026-12-23)

- **「服务器 · 概况」当前在线玩家改用 EasyBot（群服互通插件）的实时接口**（用户反馈：在线玩家还是没显示，要用 EasyBot 的接口）：
  - 原因：原来在线玩家来自 Plan 只读库的 `plan_sessions`（`session_end IS NULL`），Plan 的会话采样滞后（库里现在 0 条未结束会话），所以总是空的。
  - `src/mcbridgehub.ts`：新增 `request(serverId, execOp, fields, timeoutMs)`（发 Packet + `callback_id`，等插件 CallBack，超时 2.5s 返回 null；使用已有的 `pendingCalls`）；`queryPlayers(serverId)` 发 **`PLAYER_LIST`**（easybot-bridge 协议 Packet）→ 解析 `list[].player_name / player_uuid / bedrock`；`queryServerInfo(serverId)` 发 **`GET_SERVER_INFO`** → `server_name / server_version / has_geyser / is_online_mode`。插件没回包（老版本不支持）返回 null。
  - `src/features/serverapi.ts`：新增 `bridgeOverview(bot)`（按 serverId 缓存 8 秒，断连清缓存；`source=live|events|none`：live = PLAYER_LIST 回的，events = 插件进退服事件累积的，none = 未连接）；`/api/server/overview` 多返回 `bridge{available,enabled,total,connected,onlineCount,servers[{id,name,connected,pluginVersion,serverDescription,lastSeen,source,count,players[],serverInfo}]}`、`onlineSource=bridge|plan`、`onlineCount`（bridge 优先）、`planOnlineCount`、`online[]`（bridge 玩家带 serverId/serverName/platform，秒数/延迟为 null；Plan 时照旧）；Plan 未连上时仍回 `bridge`（在线玩家卡也能用 EasyBot 数据）；`/api/server/players` 多返回 `onlineNames[]` 与 `onlineSource`，状态列按 EasyBot 在线名单标「在线」。
  - `public/index.html`：概况新增 **🟢 群服互通 · 实时在线（EasyBot）** 卡片区（每台服务器一张卡：插件在线/未连接标签、服务器名·版本·插件版本·Geyser 互通、在线玩家数、数据来源「实时 / 事件」、在线玩家名标签、来源说明）；「在线玩家」卡在 bridge 连续时显示 EasyBot 实时在线数与「N/M 台插件已连接 · Plan 采样在线 X 人」；「当前在线玩家」表加「平台」列并标「来自 EasyBot 实时查询 / 来自 Plan 采样」；未配群服互通时给出引导。
  - 测试：`tests/mcbridge.test.ts` 新增「PLAYER_LIST / GET_SERVER_INFO 请求插件查询在线玩家」；`tests/serverapi.test.ts` 新增「概况：群服互通（EasyBot）在线优先」；全量 **487/487**。无头 Edge 截图 logs/shot-server-263.png 确认页面（假 hub：生存服在线 3 人 + 小游戏服未连接）渲染正常。
  - 说明：插件连上后即可显示；若插件版本太老不支持 PLAYER_LIST，会退回进退服事件累积的名单（卡片上会标「事件」）。

## 2.62.0 (2026-12-23)

- **「服务器 · 概况」修正 + 多服务器卡片**（需求：在线 / 今日活跃显示错误、没有总玩家分类；增加多个服务器卡片，显示每个服务器玩家）：
  - 原因：`plan.summary()` 以前 `ORDER BY id DESC LIMIT 1` 只取最后一台 `plan_servers`（多服时取到空的那台，且各统计 SQL 不分 server_id 混在一起）；页面又把 `online / players` 挤在「在线 / 今日活跃」一张卡里（hint 写今日活跃），看着像「今日活跃 333」；`startOfToday()` 用进程本地时区，云服务器 UTC 时「今天」从北京 8 点算。
  - `src/plan.ts`：新类型 `PlanServerOverview` + `PlanLookup.serverOverviews()`（`PlanReader` 实现，`NullPlanReader` 返回 `[]`）：每台 `plan_servers` 一条 —— `live`（5 分钟内有 TPS 采样）、`lastSampleAt`、`online` + `onlinePlayers[]`（该服未结束 session，含 ping/时长；**采样过期时残留 session 不算在线**，在跑时取 session 数与最新 `players_online` 的较大值）、`todayActive` + `todayPlayers[]`（该服今天登录过的玩家名，最多 20）、`totalPlayers`（该服 distinct user）、最新 `tps/mspt/cpu/ramMb/entities/chunks/sampledOnline`。
  - `summary()` 改为基于 `serverOverviews()` 汇总：`online` = 各服之和、`todayActive` = 全库今日去重、`players/weekNew` = plan_users、TPS 等取「最新采样最新」的主服务器，新增 `serverCount`；`startOfToday()` 改成固定东八区 0 点。
  - `/api/server/overview` 返回增加 `servers[]`、`serverCount`、跨服 `online[]`（带 `serverId/serverName`），`onlineCount` 用汇总在线；旧 Plan 实现没有 `serverOverviews` 时退回旧 `onlinePlayers()`。
  - 网页「服务器 → 概况」：顶级卡片拆成 **在线玩家 / 今日活跃 / 总玩家**（各一张，不再混写）+ TPS/MSPT + CPU/内存 + 实体/区块；新增「服务器 共 N 台」区，**每台服务器一张卡片**（运行中/离线/无采样标签、在线·今日活跃·总玩家·TPS 四个小格、在线玩家标签、今日活跃玩家名、最近采样时间 / MSPT / CPU）；同名服务器标题显示 `名称 @ host` 区分；下面跨服在线玩家表加了「服务器」列。
  - `serverinfo.ts` `/服务器` 文案末尾多 ` · N 台服`（serverCount>1）。
  - 验证：真实 Plan 库（2 条 plan_servers：1 号 324 玩家 / 2 号 2 玩家）`serverOverviews` 与 `summary` 正确；无头 Edge 截图 logs/shot-server-262.png 确认页面 3 张玩家卡 + 2 张服务器卡；新增 `tests/serverapi.test.ts` 多服务器用例，全量 485/485。

## 2.61.0 (2026-12-23)

- **群友档案 4 大增强**（需求：一键获取群成员存库 + 每项资料变更历史 / 列表更多数据行高更小 / 详情显示 ID / 批量与按维度踢出）：
  - **资料变更历史（每项）**：新表 `bot_member_changes`（`openid`, `group_openid`, `field`, `old_value`, `new_value`, `source`, `changed_at`）+ `member_groups` 加 `leave_kind` / `kicked_by` / `kicked_at`（`ensureColumn` 自动补列 + `017-member-changes.sql` + schema.sql）。
    - `db.recordMemberChange` / `recordMemberChanges`（批量）/ `getMemberChanges`；`MemberDetail.changes`。
    - 写入点：`ensureMembers` 官方名单名字变了（更新 `group_name`/`name` 并记 `groupName`，source=official；以前只在空名字时补）、`importQunMembers` 补 QQ 号 / 群名片 / 入群时间 / 最后发言 / 群身份（qun，逐项比旧值）、`markMemberJoined` / `markMemberLeft` / `markMissingMembers`（inGroup 状态，event / sync）、`markMembersKicked`（kick）。
  - **一键获取群成员**：群友档案页顶部新按钮 `⚡ 一键获取群成员` → `POST /api/members/sync`（当前筛选了具体群就同步那个群，否则 allGroups），结果弹窗显示「官方名单 X 人 / 新增 Y / 标记已退出 Z」。
  - **列表更紧凑 + 更多数据**：`member-table.compact`（td padding 9→3px、头像 32→22、字号 12px、单行不换行）；新增 勾选列、状态（在群 / **已被踢出** / 已退出 / 私聊 + 被踢数）、等级、最后发言列、QQ 号（群友列第二行）、最多 11 列；`groupList` 前缀 `+` 在群 / `-` 已退 / `x` 已踢（被踢的群红标签）；搜索也认 QQ 号与 OpenID。
  - **详情显示 ID**：详情抽屉顶部新增「ID」区——OpenID、QQ 号、当前群 OpenID（各带「复制」按钮），并显示档案主键 `场景:OpenID`；所在群条目显示「已被踢出（by … · 时间）/ 已退出」。
  - **批量踢出 + 按维度筛人踢出**：
    - `api.ts` `batchRemoveGroupMembers()`（`POST /v2/groups/{group_openid}/batch_remove_members`，单次 ≤20）；`bot.ts` `kickGroupMembers()` 自动按 20 人分批（间隔 300ms），成功 → `db.markMembersKicked`（保留档案标「已被踢出」），失败逐条带原因。
    - `features/memberkick.ts`：`normalizeKickCriteria` / `hasKickFilter` / `findKickCandidates` / `parseLocalTime`——维度：从未发言、最后发言早于 N 天、最近活跃早于 N 天、入群早于 N 天（Q群导入才有）、本群发言 ≤N、积分 ≤N、MC 最后上线早于 N 天（`plan.lastSeenByNames` 新方法，绑定了 MC 的才筛，在服里算现在 / 从未上线算很久）、是否报名某个活动（报名了 / 没报名，`listActivitySignups`）、保护管理员/群主（默认开）、也筛已退群/被踢（默认关）。
    - 新接口：`POST /api/members/kick/candidates`、`POST /api/members/kick`（必须 `confirm: "确认踢出"`；设置了 `RuntimeSettings.memberAdmin.kickPassword` 时 403 校验）；`/api/members/stats` 多了 `kicked`。
    - 页面：「批量管理 · 按维度筛人踢出」卡（目标群下拉复用群目录、条件输入、筛选候选人表格 + 全选候选 + 踢出所选）；表头和行勾选 → 「批量踢出所选」；红色二次确认框（显示人数/名单，手输「确认踢出」+ 可选密码），网页还可保存/清除「踢人确认密码」。
  - 已验证：真实 MySQL 自检（进/退/再进 → 变更历史、批量踢 → leaveKind=kicked / kickedBy、ensureMembers 改名 → groupName 历史、listGroupMemberProfiles / getMembers.kickedGroups / getMemberDetail.changes）；无头 Edge CDP 实测：勾选 2 人 → 批量踢按钮可用；空条件筛候选人 113 人（管理员保护 40）；勾选 1 个候选 → 确认框显示「将踢出 1 人」+ 目标群；点开详情出现 ID 区与「资料变更历史（每项）」；截图 logs/shot-members-261.png、shot-kick-261.png、shot-member-detail-261.png。
- 新增 `tests/memberadmin.test.ts` 5 条（条件解析 / 各维度筛人 / 活动报名 / MC 上线 + Plan 不可用 / 接口齐全含二次确认与密码 403）；全量 **484/484**。
- 出 `dist-deploy/qqbot-patch-20261223-2049-update.tar.gz` 与 `-full.tar.gz`；解压覆盖 /opt/qqbot 后 `systemctl restart qqbot`（启动自动建表补列）。

## 2.60.0 (2026-12-23)

- **群服互通「绑定平台」改成可多选**（用户问「绑定平台什么意思，怎么只能单选」）：
  - 原因：`platform` 只有 Java / 基岩单选，而「Java 基岩互通」服务器（Geyser）里两种名字都有，单选会把基岩玩家记成 Java。
  - `McBridgeServerConfig.platform: 'java'|'bedrock'` → `platforms: ('java'|'bedrock')[]`；`normalizeBridgePlatforms()` 解析数组 / `基岩, java` 字符串，兼容旧配置里的单个 `platform` 字段（没填 → `['java']`），不认识的值整批拒绝；统一排序 `['java','bedrock']`。
  - 绑定时自动认平台 `pickBindPlatform(platforms, playerName, existing)`：① 该角色名已有绑定 → 沿用那个平台；② 名字以 `.` 开头（Floodgate/Geyser 基岩前缀）→ 基岩，其余 → Java（须在勾选里）；③ 都不符合 → 勾选里第一个。
  - `McBridgeHub.findBindings` 改为按 `platforms` 顺序 + java/bedrock 都查（绑定状态查询、强制绑定判定照常跨平台）。
  - 网页「服务器 → 群服互通」：绑定平台下拉换成两个复选框「Java」「基岩」（可多选，至少勾一个，取消最后一个会提示并挡回去）；保存 payload 写 `platforms`；新增服务器默认 `['java']`。
  - 测试：`tests/mcbridge.test.ts` 改 1 条断言 + 新增 2 条（platforms 解析 / 互通服自动认平台含插件全流程），全量 **479/479**；真实库 POST 保存 `platforms:["java","bedrock"]` → 无头 Edge 截图 `logs/shot-bridge-260.png` 确认两个复选框都勾上 → SQL 快照还原 `bot_settings.runtime`。

## 2.59.0 (2026-12-23)

- **群服互通可配置项大幅扩展**（需求：添加群服互通更多修改配置；网页「服务器 → 群服互通」）：
  - **全局配置**（`McBridgeSettings` 新增）：`enabled` 总开关（默认 true）——关掉后插件 Identify 一律被拒（WS 关闭码 4002 `bridge disabled`），重新打开插件自动连回来；`heartbeatSec` 心跳间隔（10~600 秒，默认 120，写进握手 Hello 的 `interval`）。
  - **每台服务器新增**：`enabled` 启用这台（关闭同样 4002 拒连、不转发、登录不踢人）；`qqCooldownSec` QQ→游戏 转发间隔（同一 QQ 用户连发只转第一条，0=不限）；`bindKeyword` 群里绑定关键词（默认「绑定」，可改「绑定角色」等，1~12 字不含空格）；`qqBlockWords` / `gameBlockWords` 屏蔽词（不分大小写、包含即不转，最多 50 个 / 每个 ≤30 字）；**6 个文案模板**（留空=默认，最多 200 字，`{占位符}` 不认识的保留）：`relayGameFormat` `relayQQFormat` `joinFormat` `leaveFormat` `deathFormat` `bindSuccessReply`；默认值集中在 `DEFAULT_BRIDGE_TEMPLATES`（和原来硬编码的文案一致）。
  - `src/features/mcbridge.ts`：`fillBridgeTemplate()`、`hitsBlockWords()`、`parseBindCodeMessage(content, keyword)` 支持自定义关键词；`formatBridgeEvent` 走模板 + 屏蔽词 + 停用判断；插件 onMessage 过滤停用服务器 / 屏蔽词 / 冷却，绑定成功回复用模板（`{uuidNote}` = `（UUID xxx）`，`{uuid}` 原样）。
  - `src/mcbridgehub.ts`：`bridgeEnabled()` / `heartbeatSec()`；Identify 时总开关关或该台停用 → `ws.close(4002,'bridge disabled')`；Hello 的 `interval` 用配置值；`PLAYER_JOIN` 的强制踢人尊重停用/总开关。
  - `src/features/mcbridgeapi.ts`：`POST /api/mcbridge/settings` 可传 `servers` / `enabled` / `heartbeatSec`（都可单独传，老调用只传 servers 仍可用）；`GET /api/mcbridge/state` 多回 `config: {enabled, heartbeatSec}`。
  - 网页「服务器 → 群服互通」：顶部加**总开关下拉 + 心跳间隔输入**；每台卡片加「启用这台服务器」勾选、QQ→游戏 转发间隔、群里绑定关键词、6 个模板输入框、2 个屏蔽词输入框（逗号分隔，保存时按 `, ， 、 ; 换行` 拆成数组），底部说明模板与屏蔽词规则。
  - 测试：`tests/mcbridge.test.ts` 新增 4 条（默认值/自定义/非法校验、模板替换+屏蔽词+事件文案、插件模板/屏蔽词/冷却/关键词/回复模板、总开关+停用拒连 4002 与 Hello 心跳 45），全量 **477/477**。真实库实测：POST 保存 → 无头 Edge 截图 `logs/shot-bridge-259b.png` 确认新字段正常渲染 → 用 SQL 快照还原 `bot_settings.runtime`。

## 2.58.0 (2026-12-23)

- **海龟汤「屏蔽 / 下架题号」**（需求：网页可以配置管理，并加个「屏蔽/下架题号」的设置）：
  - 新参数 `RuntimeSettings.soup.blocked: number[]`（默认 `[]`，存 `bot_settings.runtime`）；`applySettingsPatch` 用新函数 `parseSoupBlockInput` 解析（数组或 `12, 20-30` 文字，逗号 / 空格 / 换行分隔，支持 `-` `~` 区间；去重升序；越界 / 非数字整批拒绝；上限 `SOUP_BLOCK_MAX = 5000`）；不带 `blocked` 的保存不会清空已屏蔽列表。
  - `src/soup.ts`：`soupBlockedSet()`（过滤非法值，脏字符串也能认）、`pickSoupPuzzle(exclude, random, blocked)` 抽题跳过屏蔽题号。
  - `src/features/soup.ts`：开局抽题避开屏蔽题；**正在玩的那题被下架 → 自动结束旧局换新题**（提示「这题被管理员下架了」）；全库屏蔽时开局直接提示（防守护城河）。
  - `src/features/soupapi.ts` + `src/http.ts`（POST 传 body）：新增 `GET /api/soup/blocked`、`POST /api/soup/block`、`POST /api/soup/unblock`（`{"all":true}` 全部解禁）；`overview` 返回 `blocked{count,available,max}` 与 `settings.blocked`，`search` / `puzzle` 行内带 `blocked` 标记。POST 到只读接口仍回 405。
  - 网页「群玩法 → 🕵️ 海龟汤」：新增「🚫 屏蔽 / 下架题号」卡（输入框 + 保存屏蔽 + 全部解禁 + 已屏蔽题目清单，清单里可单个解禁 / 看汤底）；统计卡新增第 5 张「可用题库」；题库浏览每行加「屏蔽 / 解禁」按钮、被屏蔽的行标「已屏蔽」并变灰；单题详情加「屏蔽 / 下架」按钮。
  - 测试：`tests/soup.test.ts` 新增 3 条（解析 / 抽题与参数校验 / 命令屏蔽行为），`tests/soupapi.test.ts` 新增 1 条（接口全流程）；全量 **473/473**。真实库实测：POST block → `bot_settings.runtime` 落库 `blocked:[1,5,6,7,8]` → 无头 Edge 截图 `logs/shot-soup-258.png` 确认页面正常 → unblock all 还原为 `[]`。

## 2.57.0 (2026-12-23)

- **🕵️ 海龟汤 / 情境推理**（需求：添加海龟汤 / 侦探推理，需要成千上万个）：
  - 题库 `src/data/soup.ts`（约 10.9MB）：合并 8 个开源题库、按汤面去重后 **17,955 条**（汤面 / 汤底 / 最多 3 条提示 / 难度 / 来源）：lpj990/haiguitang 16,434（Apache-2.0）· neurostellar/haiguitang 827 · ZeroTang05/Situation-Puzzle 350（GPL-3.0）· solcat1007/haitao-puzzle 143 · skhdjsh/dsh-turtle-soup 100 · spoonnotfound/soupbase 50（CC BY-SA 4.0）· mazzzystar/TurtleBench 26 · Wangdajin11/turtle-soup 25。重建脚本 `scripts/build-soup-data.mjs`（源文件下载到 `.workbuddy/soup-src/`）；难度按汤面长度 / 来源启发式标注；提示取各库 hints / lpj 的 Clues 前 3 条。
  - 规则 `src/soup.ts`：`soupPuzzle(id)` / `pickSoupPuzzle(exclude)`（避开最近玩过的 120 题）/ `parseSoupInput`（问·提示·猜·揭底·换一题·状态·帮助；没写「问」的整句也当提问）/ `parseJudgeReply`（是·不是·无关）/ `parseGuessReply`（对·接近·不对）/ `judgeSystemPrompt` / `guessSystemPrompt` / `similarityScore`（AI 不可用时的本地字面兜底）。
  - 命令 `src/features/soup.ts`：`/海龟汤`（别名 `/汤`、`/soup`）。开局→汤面；`问 <问题>` 用大模型裁判只答 是 / 不是 / 无关；`提示` 逐条放线索（默认 3 次）；`猜 <推理>` 猜中 +15 积分并公布汤底；`揭底` 看答案（不算猜中）；`换一题` 放弃当前再抽；`状态` / `帮助`。提问次数上限、提示上限、提问间隔、猜中积分、开关 / AI 裁判开关都可在网页改。
  - 表 `bot_soup_games`（每开一局一行，status=playing 即当前局；questions / hints / solved_by / day 等）+ 迁移 `deploy/migrations/016-soup.sql` + `deploy/schema.sql`。
  - `RuntimeSettings.soup = { enabled, aiJudge, maxQuestions:30, maxHints:3, rewardPoints:15, cooldownSec:3 }`（settings.ts 默认 + applySettingsPatch 校验：提问上限 0~200、提示 0~10、积分 0~1000、间隔 0~600 秒）。
  - 后台接口 `src/features/soupapi.ts`：GET `/api/soup/overview` / `games` / `search` / `puzzle`。
  - 网页后台左侧「群玩法 → 🕵️ 海龟汤」（`?tab=soup`）：玩法配置卡、4 张统计卡（题库 / 今日开局 / 正在玩 / 累计）、对局记录筛选表、题库浏览（搜汤面/汤底、按题号看详情、20/50 条每页）。
  - AI 裁判调用流水写进 `bot_ai_logs`（source=`soup`，问题前缀 `[海龟汤]`），AI 记录页加了「海龟汤裁判」来源选项。
  - 菜单图重生成：132 条命令 4 页（海龟汤进「娱乐 · 趣味」）。
  - 测试：`tests/soup.test.ts` 10 条 + `tests/soupapi.test.ts` 4 条；全量 **469/469**。真实 MySQL 建表 / 读写自检通过（对局 → 提问提示计数 → 结算 → 统计）；无头 Edge 截图确认后台页正常（logs/shot-soup-257.png）。
  - README 加「海龟汤」段（玩法参数 + 8 个题库来源表）与命令 / 接口 / 后台行；表数量改 53 张；schema 49 张。

## 2.56.0 (2026-12-22)

- **后台「填群友 / 玩家 / 群」的地方统一「可选可填」**（需求：所有填群友玩家群什么的都可以直接选择或者填）：
  - 新增通用候选下拉组件（`public/index.html`：`attachAnyPicker` / `fetchPickRows` / `PICK_AFTER` / `resolvePick`）：浮动定位（fixed，下方放不下自动翻到上方）、输入即搜、↑↓ 选、回车确认、ESC / 点空白 / 滚动自动收起；同一时刻只留一个下拉；**手填值照旧可用，选中只是帮你填进去**。
  - 群友候选（`/api/members/search`）：发消息目标的私聊场景、命令控制台目标、MC 绑定 QQ、名额 QQ、AI 对话筛选（aiUser）、抽卡流水筛选（gachaUser）、活动补录 openid（选人顺带把昵称填进 `actAddName`）。
  - 群候选（`/api/groups`）：发消息目标（群聊场景）、命令控制台目标、自定义命令限定群（ccGroup）、定时任务 OpenID（schOpenid，跟着 schScene 切群 / 群友）。
  - 玩家候选：本地 `/api/mc/bindings` + 新增接口 `GET /api/server/psearch?q=`（走 Plan 搜索，Plan 没开就只列本地绑定）；MC 绑定「角色名」选人自动填 UUID 与平台；服务器「玩家查询」`svPlayerQuery` 选中即查。
  - 群号候选（qunGroupCode：只列有群号的群，选完同时选中上面的「群」下拉）、公会候选（gwarChallengeName：公会列表按名 / 会长筛）。
  - 新增 `GET /api/server/psearch?q=`（`src/features/serverapi.ts`，Plan 没连上返回 `available:false` + 空 rows）。
  - README 增加「可选可填」说明与接口表。
  - 测试：`tests/serverapi.test.ts` 新增 psearch 1 条；顺手修了 `tests/welcome.test.ts` fixture 的日期写死（过了 12-20 后「今天入群」变成 0 的假失败，改成按东八区当天算）；全量 **455/455**。
  - CDP 无头 Edge 实测：发消息/命令控制台/定时/AI/抽卡/MC 绑定/名额/自定义命令 各输入框聚焦都能弹出候选（群 4 / 群友 30 / 玩家 1 / 公会），手输「秘密」筛到 1 项，↑↓+Enter 能选中并填入，手填的 OpenID 不被覆盖；截图 `logs/shot-pick-256.png`。
  - 出 `dist-deploy/qqbot-patch-20261222-2322-update.tar.gz` / `-full.tar.gz`；改后端 TS + 前端页面，必须重启；无数据库改动。

## 2.55.0 (2026-12-20)

- **新人入群欢迎**（有人进群 `GROUP_MEMBER_ADD` → 自动发一张 Markdown 欢迎卡，网页可配）：
  - `src/welcome.ts` 纯规则：默认标题 `🎉 欢迎入群`、欢迎语 `{at} 欢迎加入本群～`、提示行 `🎉 欢迎加入本群\n💬 请遵守本群规则，玩得开心～`、配图 `/welcome-card.png`；占位符 `{at}`（Markdown 用官方 `<qqbot-at-user id="…" />` 真 @ 新人，纯文本退 `@昵称`）`{name}` `{group}` `{time}`；`welcomeActiveFor`（总开关 + 开启群名单 + 机器人群白名单）；`resolveWelcomeImage`（https 原样 / 本站路径拼媒体基址 / 没基址返回空）。
  - **卡片按钮**（指令按钮）：第一行 `菜单`→`/menu`、`今日运势`→`/运势`、`猫咪指南`→`/玩法`；第二行 `关闭提示`→`/入群欢迎 关`（4 字以内，避免 QQ 截断）；`buttons=false` 时整行不发。
  - `src/features/welcome.ts`：`buildMemberWelcome` / `sendMemberWelcome`（Markdown + 按钮 → 纯文本 + 按钮 → 纯文本 三级降级）、`welcomeImageUrl`、`createWelcomePlugin`（`src/index.ts` 注册，同一人同群 60 秒去重，跳过 appId，先查事件昵称再回档案、最后「新朋友」）、`registerWelcomeCommands`。
  - 配置 `RuntimeSettings.welcome = { enabled(true), title, greeting, notes, image, buttons(true), groups[] }`（`settings.ts` 默认 + `applySettingsPatch` 校验：标题≤40 / 欢迎语≤200 / 提示≤400 / 配图≤500 且只能 https 或 `/xxx` / groups 去重）；`groups` 空 = 所有群都发。
  - 命令 `/入群欢迎`（管理员，别名 `/新人欢迎`、`/新成员欢迎`）：状态 / `关`（名单空时自动转成「指定群」名单 = 已知群除去本群）/ `开`（并打开总开关）/ `测试`（立刻发示例卡到本群）。`/config` 状态里补了说明：`/config welcome` 是机器人进群欢迎，新人进群欢迎走 `/入群欢迎` 或网页。
  - 配图：`scripts/gen-welcomecard.cjs` 生成 `public/welcome-card.png`（1200×600 粉色欢迎卡），`/welcome-card.png` HTTP 路由免鉴权（同 `/bot-card.png`）。
  - 后台接口 `src/features/welcomeapi.ts`：GET `/api/welcome/overview`（配置 + 群列表含 `active` + 预览 + 今日/累计入群 + 最近入群）、POST `/api/welcome/preview`（按请求体文案预览不保存）、POST `/api/welcome/test`（选群发示例卡）、GET `/api/welcome/recent`；DB 未启用回 503。数据**不新增表**（最近入群读 `bot_events` 的 `GROUP_MEMBER_ADD`）。
  - 网页后台左侧「群玩法 → 👋 新人欢迎」（`?tab=welcome`）：欢迎卡配置卡（总开关 / 按钮开关 / 标题 / 配图 / 欢迎语 / 提示文字 / 在哪些群发 multi-select / 保存 / 预览当前文案 / 选群发示例卡）、4 张统计卡、**卡片预览**（Markdown 原文 + 配图提示）、**最近入群** 表。
  - 菜单图重生成：130 命令 4 页（`入群欢迎` 进群管·审核组）。
  - 测试 `tests/welcome.test.ts` 11 条（模板/按钮/生效范围/校验、插件发送与 60 秒去重、白名单与关开关、三级降级、命令、接口概览/预览/测试/503、配图解析）；全量 **440/440**。真实库无头 Edge 截图确认「新人欢迎」页正常（4 群、预览带 `https://127.0.0.1/welcome-card.png`），`/welcome-card.png` 200。
- 出 `dist-deploy/qqbot-patch-20261220-1553-update.tar.gz` / `-full.tar.gz`；改后端 TS + 前端页面 + 静态资源，必须重启；无需数据库迁移（无新表、无新列）。

## 2.54.0 (2026-12-20)

- **每日玩法播报（定时推送 + 可选群 + 网页配置）**：
  - 新配置 `RuntimeSettings.funDigest = { enabled, time(默认 12:00, HH:MM 东八区), groups[] }`，存在 `bot_settings.runtime`；空 groups = 不发。
  - `Scheduler` 的 30 秒 tick 调用 `runFunDigestTick`（`src/features/funpush.ts`）：到点且当天没发过 → 给每个勾选的群发一条「今日玩法速报」（今日推荐 3 个按日期轮换 + 今日赛马 6 匹马 + 玩法一览，带欢迎卡同款分类按钮；Markdown 失败退纯文本+按钮，再退纯文本）。发完把日期写进 `bot_settings.fun_digest_last`，同一天只发一次、重启不重复。
  - 网页后台「群玩法 → 🎮 趣味玩法」顶部新增**每日玩法播报配置卡**：开关 / 每天时间 / 要发到哪些群（多选勾群）/ 保存 / 立即发送播报 / 重新读取；同时可改 **@机器人 欢迎卡标题与介绍**（`RuntimeSettings.guide`，默认 `🎃猫娘机器人` / 用户给的那句介绍），改完立即生效。
  - 新命令 `/玩法播报`（管理员，别名 `玩法日报`、`每日玩法`）：`开 [HH:MM]` 把本群加入名单并开启 / `关` 移出本群 / `现在` 立刻发本群 / 不带参数看状态（含群名列表、今天发没发）。
  - 新接口：`GET /api/fun/overview` 多了 `digest`（状态/时间/群名单/今天待发·到点·已发）；`POST /api/fun/digest/send`（立即发送，可传 `groups` 覆盖；发到已保存名单时记当天已发）。`handleFunApi` 入参多了 `bot` / `body`。
  - `settings.ts`：`applySettingsPatch` 校验 funDigest（时间 HH:MM 归一化、群名单去重）与 guide（标题 ≤40、介绍 ≤300，空拒绝）；`defaultSettings` 默认 `funDigest` 关闭、`guide` 为新文案。
- **@猫娘 信息更新**：欢迎卡标题 → `# 🎃猫娘机器人`，介绍 → `> 南瓜国际服ai助手，陪你玩转群聊的猫娘助手～签到、抽卡、钓鱼、运势、好感、养成、小游戏都在这儿。`；纯文本降级版同步；图片 alt 用标题；重生成配图 `public/bot-card.png`（🎃标题 + 南瓜副标题 + 南瓜图案，`scripts/gen-botcard.cjs`）；后台侧边栏/页面标题品牌也改成 🎃猫娘机器人。
- 菜单生成器加 `/玩法播报`（129 条命令上菜单，4 页重生成）。
- 新增 `tests/funpush.test.ts` 5 条（状态机 / 内容轮换 / tick 到点发送与同日去重、次日再发 / 参数校验 / `/玩法播报` 命令）；`tests/funapi.test.ts` 加 1 条（overview 带播报状态 + POST 立即发送 + 记日期 + 空名单 400）；`tests/fun.test.ts` 欢迎卡断言改成新文案。全量 **429/429**。
- 验证：`npm run check` / `build` 通过；真实库无头 Edge 截图 `logs/shot-digest-254.png` 看板正常（开关/时间/4 个群勾选/欢迎卡标题介绍都在）；用真实服务 POST /api/settings 存播报配置→ overview 显示 `waiting 今天 12:00 发送` → 再还原为关闭（已还原，apiKey 保留）。
- 无新表、无数据库结构变更；出 `dist-deploy/qqbot-patch-20261220-0014-update.tar.gz` 与 `-full.tar.gz`，解压覆盖后 `systemctl restart qqbot`。

## 2.53.0 (2026-12-19)

- **后台左侧菜单补上「群玩法 → 🎮 趣味玩法」**（之前 2.52.0 只做了群内命令，后台没入口，这次补齐）：
  - 左侧群玩法分组新增一项（深链 `?tab=fun`）；「群玩法」组自动展开。
  - 页面：6 张统计卡（成就解锁次数 & 人数 / 今日赛马押注 & 总押注·未结算·已中 / 转盘今日·累计 / 投票进行中 / 群宠物 / 结缘 + 炸弹进行中）；**今日赛马** 6 匹马赔率·冠军·开奖状态 + 今日押注明细（押的马、下注、赔率、待开奖/赢/输、派奖）；**群投票** 实时计票进度条（分组名、发起人、票数、百分比）；**群宠物** 列表（群、宠物、等级形态、经验、被喂次数、最近喂的人）；**结缘** 列表；**成就徽章墙**（14 个徽章 + 全网解锁人数 + 奖励）；**转盘流水**。
  - 新增 `src/features/funapi.ts`：GET `/api/fun/overview` `/api/fun/race?day=` `/api/fun/wheel` `/api/fun/votes` `/api/fun/pets` `/api/fun/bonds` `/api/fun/achievements` `/api/fun/bombs`；`src/http.ts` 在 `/api/fortune` 后分流；数据库未启用时明确回 503（不出假数据）。
  - `db.ts` 新增聚合/列表：`funOverviewStats(day)`、`achievementUnlockCounts()`、`listWheelLogs()`、`listRecentVotes()`、`listAllPets()`、`listRecentBonds()`、`listActiveBombs()`（NullDatabase 同步补齐）。
  - 新增 `tests/funapi.test.ts` 4 条（概览 / 赛马明细 / 投票计票 / 宠物等级 / 结缘 / 405·404 / 503）；全量 **423/423**。真实库灌了临时数据无头 Edge 截图确认 `logs/shot-fun-253.png`，截图后已清掉测试数据。
  - 出 `dist-deploy/qqbot-patch-20261219-2352-update.tar.gz` / `-full.tar.gz`：改了后端 TS（新增接口）与 index.html，必须重启，无数据库结构变更。

## 2.52.0 (2026-12-19)

- **趣味玩法一次加齐**（「全部添加」）：群周报 / 成就徽章 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗，共 12 条新命令（周报、成就、赛马、押注、转盘、数字炸弹、投票、宠物、喂宠物、结缘、塔罗、玩法）。
  - `src/fun.ts` 纯规则：赛马 6 匹马/赔率/冠军按日期哈希（同一天固定，不落库）、转盘权重奖池、数字炸弹猜数、宠物 8 级形态、22 张大阿尔卡那塔罗、14 个成就定义、欢迎卡 8 个分类。
  - `src/features/fun.ts` 命令（全部走签到积分账户，和 /签到 /抽卡 同一份）：
    - **赛马 / 押注**：`/押注 马号 积分`（5~200，每人每天一注）扣积分下注，20:00 后 `/赛马` 自动结算按赔率派奖；`bot_race_bets`。
    - **转盘**：花 5 积分转一次每天 3 次，奖池 积分 2/5/10/20/50、群宠经验 +5、谢谢参与；`bot_wheel_logs`。
    - **数字炸弹**：`/数字炸弹 [上限]` 开局，猜错缩范围、猜中 BOOM 结束；`bot_bombs`（每会话一条）。
    - **群投票**：`/投票 标题 | 选项1 | 选项2` 发起，`/投票 编号 选项号` 投票（可改票）、`/投票 编号` 看结果（进度条）、`/投票 结束 编号`、`/投票 列表`；`bot_votes` + `bot_vote_ballots`。
    - **群宠物**：`/喂宠物` 领养并 +5 经验（全群 60 秒冷却），8 级形态蛋蛋→…→传说，`/宠物` 看状态与 `/宠物 改名`；`bot_pets`。
    - **结缘**：双向好感合计 ≥30 才能 `/结缘 @群友`，`/结缘 解除 @群友`；`bot_bonds`（按 openid 排序）。
    - **成就**：看 `/成就` 时按 14 个条件自动解锁并奖积分（10~50，不重复发），`bot_achievements`；`@群友` 只看不开。
    - **周报**：`db.weekReportStats` 聚合最近 7 天消息（条数/字数/时段/每天）与命令使用、签到、好感、钓鱼/图鉴。
    - **每日塔罗**：`/塔罗` 按 openid+日期哈希，同一天固定，正/逆位牌意与今日指引。
    - **玩法导航** `/玩法 [分类]`：不带分类再发一次欢迎卡；带分类列出该分类的命令。
  - DB：新增 8 张表（`achievements` / `race_bets` / `wheel_logs` / `bombs` / `votes` / `vote_ballots` / `pets` / `bonds`，共 52 张），`deploy/migrations/015-fun.sql` + `deploy/schema.sql` 同步；table 总表数 44→52。
- **@机器人 欢迎卡**（`src/features/guide.ts` + 新插件）：群里只 @机器人 时回 Markdown 卡片——介绍 + 配图（`![猫娘机器人 #640px #320px](media_base/bot-card.png)`）+ **8 个功能分类按钮一排两个**（🎮娱乐 / 💗互动 / 🐾养成 / 🏆排行 / 🎉活动 / 🖥服务器 / 🔧工具 / 📖全部，点击自动发 `/玩法 <分类>`）。
  - 配图 `public/bot-card.png`（1200×600，`scripts/gen-botcard.cjs` 生成），本机 HTTP 新增免鉴权路由 `/bot-card.png`，URL 走 `media_base` 设置（未配置时不带图、按钮照常）。
  - 插件排在闲聊/AI 之前；只拦截「只有 @ 没有别的文字」的情况，带文字/带命令照旧；同人 5 秒冷却避免连点刷屏；markdown 发不出降级纯文本+按钮再降级纯文本。
- 菜单图重新生成（128 条命令 / 4 页）：第 2 页新增「娱乐 · 趣味」（赛马/押注/转盘/数字炸弹），第 4 页新增「趣味 · 养成」（周报/成就/宠物/喂宠物/结缘/塔罗/投票/玩法）。
- 新增 `tests/fun.test.ts` 12 条（纯规则 + 每个新命令 + 欢迎卡插件 + 玩法导航），全部通过；真实 MySQL 建表/读写自检通过；`/bot-card.png` 路由本地 200 验证。
- 出 `dist-deploy/qqbot-patch-20261219-2315-update.tar.gz`（1.9M，完整 dist + public/index.html + 菜单图 + bot-card.png + 文档 + UPDATE.md）与 `-full.tar.gz`（10M+）。解压覆盖到 /opt/qqbot 后 `systemctl restart qqbot`；启动自动建 8 张新表，无需手工迁移。

## 2.51.0 (2026-12-19)

- **好感度防刷：短时间不能一直加**（需求：「每个好感度都不能短时间一直加要有限制」）：
  - **同来源冷却**（`FAVOR_RULES.cooldownSec`）：聊天 / AI 对话 180 秒、成语接龙 120 秒、钓鱼 / 抽卡 60 秒（签到本来一天一次，0）；冷却内同一来源不再加分。
  - **滚动 1 小时上限** `botHourlyCap = 15`：不管用哪种来源，最近 60 分钟对机器人的好感最多 +15 分（轮流刷也封顶）。
  - **每天上限** `botDailyCap = 50` 保留（东八区 0 点重置）。
  - **送好感冷却** `giftGapSec = 600`：两次 `/送好感` 至少间隔 10 分钟（换对象也算），不可能一口气把每天 3 次全送出去；同一人每天一次、每天 3 次不变。
  - 限流数据用 `bot_favor_logs` 的 `created_at` 算（新增 `db.getBotFavorLimit` / `db.getLastFavorGiftAgo`，重启不丢）；流水写入改为 `await`（上次是异步 fire-and-forget，下一条消息看不到）；同一用户的加分加进程内串行队列 `withFavorLock`，并发消息不会同时过冷却。
  - 没加到分时命令回复会说明原因：`好感冷却中，X 分钟后再互动才会计分` / `这一小时的好感已经拿满 15 分啦` / `今天的好感已经拿满 50 分啦`（`favorGainNote` 新增 `limited`/`waitSec`）。聊天静默不加，不刷屏。
  - `/好感度` 面板新增「本小时 X/15 分」、送好感间隔说明与一行防刷规则；后台「群玩法 → 好感度」底部规则说明同步；`/api/favor/overview` 的 `rules` 带 `botHourlyCap`/`cooldownSec`/`giftGapSec`/`limitText`。
  - 新增 `tests/favor.test.ts` 2 条（机器人好感同来源冷却 + 小时上限 + 每天上限；/送好感 10 分钟间隔），原有送礼用例补 `clock.advance` 跳冷却；全量 **407/407**。
  - 出 `dist-deploy/qqbot-patch-20261219-2154-update.tar.gz` / `-full.tar.gz`；本次只改后端逻辑与前端文案，无数据库结构变更、无需迁移。

## 2.50.0 (2026-12-19)

- **后台「群玩法 → 🔮 运势」页**（左侧群玩法分组新增一项，深链 `?tab=fortune`）：
  - 6 张概览卡：今日运势人数 / 平均分 / 今日最旺 / 今日最需要小心 / 大吉+中吉占比 / 语料条数；6 档等级分布表（人数、占比、今日点评）+ 今日签文构成（观音灵签 / 每日三签各几人）与热门幸运色。
  - **今日运势榜**：按分数倒序，支持搜名字 / OpenID、切换前 30/50/100 名；点行直接看 TA 今天的完整运势。
  - **群友运势查询**：复用公共选群友组件（搜名字 / OpenID，↑↓ 选、回车看），展示和群里 `/运势` 完全一致的那一份（评分、签文、宜忌、7 项分运、幸运锦囊、今日一句）。
  - **语料库**：列出总条数与 6 个开源项目及许可。
- 新增 `src/features/fortuneapi.ts` 3 个 GET 接口（`/api/fortune/overview`、`/api/fortune/board?limit=&q=`、`/api/fortune/member?openid=`），`src/http.ts` 统一分流；运势纯函数计算，**不落库、不加表**。
- 榜单口径：只算**发过言**的群友（`messageCount > 0`）——Q群导入的占位行名字可能是乱码（32 位哈希 / QQ 号），进榜会把统计带偏；概览卡提示也改成「只算发过言的群友」。
- 顺手修：`/api/fortune/member` 与好感度 `memberNameOf` 调 `db.getMember(openid)` 没传 `scene` 永远查不到人（档案分 group / c2c 两条），现在先 group 再 c2c 兜底。
- 新增 `tests/fortuneapi.test.ts` 4 条（概览统计与逐人对账、榜排序/搜索/成员结果与 `/运势` 一致、占位行不计、无档案不出假数据）；全量 **405/405**。无头 Edge 看板截图确认：概览卡 24 人 / 平均 45.8、24 行榜、语料库 24974 条与 6 个来源正常。
- 出 `dist-deploy/qqbot-patch-20261219-2105-update.tar.gz`（完整 dist + index.html + 菜单图 + 文档 + UPDATE.md）与 `-full.tar.gz`。增量按 /opt/qqbot 相对路径打包，解压覆盖后 `systemctl restart qqbot`；必须重启、无需改 `.env`、无需数据库迁移。

## 2.49.0 (2026-12-19)

- **每日运势 v2：接入开源语料，扩到约 2.55 万条**（`/运势`、`/md模板 运势`、`/抽签`、`/一言` 共用）：
  - 新增 `src/fortune.ts`（纯函数，按「用户 + 东八区日期」确定性生成）与 `src/data/fortune.ts`（约 2.4MB 自动生成语料），构建脚本 `scripts/build-fortune-data.mjs` 可重复跑。
  - 语料来源（全部开源，许可与条数见 README）：ruanyf/fortunes（BSD，19,426 条金句 + 99 条建议）、mmlong818/daily-fortune（MIT，600 组每日三签 / 4,176 条分项运势）、hhym/guanyinlingqian（数据 CC BY 4.0，100 签观音灵签）、10XuQ/astrbot_plugin_goodluck（MIT）、16bh/dsh-pc-almanac（MIT）、6tail/lunar-javascript 1.7.9（MIT，黄历宜 109 / 忌 85 词）。
  - `/运势` 输出升级：评分与 6 档等级点评 + 进度条、今日签文（观音灵签 / 每日三签按等级匹配等第）、黄历宜忌 + 现代宜忌各 2 条、7 项分项运势（恋爱/事业/财运/健康/人际/干饭/摸鱼）、幸运数字/颜色/方位/物/地点/行动/黄金时段、今日一句（带出处）、今日建议。
  - `/抽签` 从 700 签里随机抽（观音灵签 35% / 每日三签 65%）带签诗与签意；`/一言` 换成 19,426 条金句池；`/md模板 运势` 与 `/运势` 共用同一套结果（以前是另一套少量示例）。
  - 旧内置 FORTUNES / YI / JI / QUOTES 常量移除（`dailySeed` 等导出保留）；菜单描述随新指令说明重新生成。
  - 新增 `tests/fortune.test.ts` 7 条；验证：`npm run check` / `npm run build` 通过，全量测试 **401/401**。
- 出 `dist-deploy/qqbot-patch-20261219-1943-update.tar.gz`（1.9M，完整 dist + index.html + 4 页菜单图 + 文档 + UPDATE.md，149 项）与 `-full.tar.gz`（9.7M，200 项）。增量按 /opt/qqbot 相对路径打包，`tar -xzf … -C /opt/qqbot` 覆盖后 `systemctl restart qqbot`；本次改了后端 TS 必须重启，无需数据库迁移。

## 2.48.0 (2026-12-19)

- **好感度系统**（三套好感共用一份规则 `src/favor.ts`）：
  - **群友 ↔ 机器人**：签到 +5、钓鱼 +3、抽卡 +2、成语接龙 +2、群聊 / AI 对话 +1，每天最多 +50（跨天重置）；等级 Lv.1「陌生」→ Lv.8「羁绊」（0/10/30/60/100/200/400/800 分）。`/好感度` 看自己（等级、进度条、今日已得、收到群友好感），`/好感榜` 看排行。
  - **群友 ↔ 群友**：`/送好感 @群友 [留言]` 每次 +3，每天 3 次、同一人每天一次，不能送自己；`/好感度 @群友` 看双向好感与合计；`/好感榜 群友` 人气榜、`/好感榜 CP` 关系榜；榜单统一 markdown + 翻页 / 跳榜按钮。
  - **AI 对话好感**：`askWithHistory` 把长期好感等级注入系统提示词，按 Lv.1~Lv.8 给不同语气要求（0 分不注入、要求模型不报分数、不编造关系）；闲聊与 `/ai` 都累计好感。
  - **数据库**：新增 `bot_favor_bot` / `bot_favor_pairs` / `bot_favor_logs` 三张表，启动自动建表；`deploy/schema.sql`、`deploy/migrations/014-favor.sql` 同步，`counts()` 纳入这三张表。
  - **网页后台**：群玩法分组新增「💗 好感度」页——6 张概览卡、机器人榜 / 人气榜 / CP 榜切换、好感流水筛选；接口 `GET /api/favor/overview`、`GET /api/favor/boards?kind=bot|received|pairs`、`GET /api/favor/logs?kind=&keyword=&openid=&limit=&offset=`。
  - **菜单**：`scripts/gen-menu.cjs` 补登之前漏掉的 `群公告` / `我的资料` / `词云屏蔽`，新增「娱乐 · 好感」分组（共 116 条命令），重新生成 4 页菜单图并调整分页避免第 2 页溢出被裁。
  - 新增 `src/favor.ts`、`src/features/favor.ts`、`src/features/favorapi.ts`、`tests/favor.test.ts`（13 条）；改动 `src/db.ts`、`src/features/{popular,games,chat,ai}.ts`、`src/registry.ts`、`src/http.ts`、`public/index.html`、`scripts/gen-menu.cjs`。
  - 验证：`npm run check` / `npm run build` 通过，全量测试 **394/394**（新增 13 条）；菜单图 4 页目测无裁切。
- 出 `dist-deploy/qqbot-patch-20261219-1926-update.tar.gz`（1.1M，完整 dist + public/index.html + 4 页菜单图 + 文档 + UPDATE.md + 014 迁移，148 项）与 `-full.tar.gz`（8.9M，195 项）。增量按 /opt/qqbot 根目录相对路径打包，`tar -xzf … -C /opt/qqbot` 覆盖后 `systemctl restart qqbot`；本次改了后端 TS 必须重启，3 张新表启动自动建（或手动执行 `deploy/migrations/014-favor.sql`）。

## 2.47.0 (2026-12-18)

- **对照官方最新变更记录补齐增量能力**（`bot.q.qq.com/wiki/develop/api-v2/changelog.html`，最新一条就是今天 20261218）：
  - **20261211 四类新事件**：`GROUP_BOT_PROACTIVE_MSG_CHANGE` / `GROUP_BOT_RECV_SCOPE_CHANGE` / `GROUP_MEMBER_ROLE_CHANGE` / `GROUP_BOT_PERMISSION_CHANGE` 纳入事件识别并写成人话摘要（含开关前后值、角色、权限项与授权状态），自动进 `bot_events` 和插件 `onEvent`；Intent 都是默认已订阅的 `GROUP_AND_C2C_EVENT`，无需改 `.env`。
  - **20261218 事件下线兼容**：`GROUP_MSG_RECEIVE` / `GROUP_MSG_REJECT` 已合并到 `GROUP_BOT_RECV_SCOPE_CHANGE`，老事件仍认但摘要里标注已下线。
  - **新接口**：`GET /v2/groups/{openid}/announces`（公告 + 入群须知，游标分页）、`GET /v2/users/{openid}/info`（昵称/头像/主动推送开关）。后台新增 `/api/groups/state`、`/api/groups/announces`、`/api/users/info`；概览页加「官方群资料与公告」卡片（选群查状态/公告）；群命令加 `/群公告`、`/我的资料`，`/群信息` 从裸 JSON 改为人话展示 `owner_openid` / `union_group_openid` / `admin_permissions`。
  - **20261218 自动建议 `suggest_prompt`**：单聊文本 / Markdown 最多 3 条、每条 ≤20 字，`POST /send` 与后台「发消息」页都支持；同时接入 `is_wakeup` 互动召回与 `msg_type=6` 输入中状态类型，富媒体/卡片带建议会被拦下。
  - **新字段类型**：`union_openid` / `union_group_openid`，events 与群资料展示带统一标识；权限项统一翻译成人话。
- 新增 `src/official.ts`（纯函数：事件描述、权限/公告/群状态格式化、自动建议校验）与 `tests/official-latest.test.ts`；改动 `src/types.ts`、`src/api.ts`、`src/bot.ts`、`src/http.ts`、`src/features/moderation.ts`、`public/index.html`。
- 验证：`npm run check` / `npm run build` 通过，全量测试 **381/381**（新增 4 个用例含 HTTP 接口集成）。群公告接口需平台白名单（11253），用户基本信息需好友关系（40184001），未开通时后台会显示官方错误码。

## 2.46.2 (2026-12-18)

- **左侧菜单分组折叠**：原来 18 个一级项 + 9 个服务器子项全平铺，现在只保留「概览 / 发消息 / 服务器」三项常驻，其余收进 4 个可折叠分组——消息互动（消息记录、事件记录、AI 对话）、群玩法（活动、定时、图库、群友档案、抽卡图鉴）、命令配置（命令列表、自定义命令、本地台词、命令统计）、系统（数据管理、运行日志、设置）。默认收起，首屏 3 行 + 4 个组标题；展开状态存 localStorage，切到组内页面或深链进页时自动展开对应分组。
- 只改 `public/index.html`，无后端 / 数据库改动；测试 **377/377**。

## 2.46.1 (2026-12-18)

- **修 MCSM 面板混合内容**：线上后台是 HTTPS 时嵌 `http://IP:端口` 会被浏览器直接拦掉（`Mixed Content ... must be served over HTTPS`）。前端现在提前拦截并提示：HTTPS 后台保存 `http://` 地址时直接拒绝并说明要换 `https://`；已有旧配置是 http 的也不再硬加载，空态里说明原因并保留「新窗口打开」。
- 实际改法不用改代码：把后台「服务器 → MCSM 面板」的地址从 `http://123.207.3.73:10873/mcm/...` 换成已有的 HTTPS 入口 `https://mcsm.mchappyhut.club`（已验证该入口返回同一个 MCSM 前端、`/api/auth/status` 正常、没有 `X-Frame-Options` 限制），需要直达某实例可填 `https://mcsm.mchappyhut.club/#/instances/terminal?daemonId=…&instanceId=…`。
- 只改 `public/index.html`，无后端 / 数据库改动；测试 **377/377**。无头 Edge 在自签 HTTPS 页面上实测：填 http 地址保存被拒并弹说明、遗留 http 配置显示拦截空态且仅「新窗口打开」可用、改成 https 地址后正常保存加载。

## 2.46.0 (2026-12-18)

- **后台「服务器 → MCSM 面板」**：把已经部署好的 MCSManager 网页用 iframe 直接嵌进后台（左侧子菜单 + 顶部页签都有入口，深链 `?tab=server&svtab=mcsm`）。支持填面板地址保存（去掉结尾斜杠、只收 `http(s)://`、最多 500 字）、刷新、新窗口打开、全屏（Esc 退出）；同地址在页签间切来切去**不重载**，保住面板登录态；切到别的子页自动退出全屏；未配置时显示引导空态。
- 设置：`RuntimeSettings.serverInfo.mcsmUrl`（默认空串，空即不嵌），存在 `bot_settings.runtime`，保存立即生效不用重启；不动数据库、不动原 MCSM 部署。
- 页面里给了排查提示：MCSM 若返回 `X-Frame-Options` / `CSP frame-ancestors` 拒绝被嵌会白屏，可先用「新窗口打开」，长期方案是给 MCSM 反代同主域子域名（Cookie 仍第一方）或在反代里去掉这两个响应头。
- 新增 `tests/mcsm.test.ts`（合法/清空/非法地址校验、不动其他设置）；测试 **377/377**。无头 Edge（CDP）实测 9 步：空态 → 非法地址被拒 → 保存假 MCSM 地址后 iframe 实际加载出子页面 → 全屏 / Esc → 切概况再回来不重载 → 左侧服务器菜单点击收回 → 清空地址恢复空态；截图 `logs/shot-server-246-mcsm.png`。

## 2.45.0 (2026-12-18)

- **自研群服互通（替代 EasyBot 主程序）**：机器人 HTTP 服务在 `/bridge` 暴露 EasyBot 2.x 桥接协议（WebSocket + JSON），现成的 EasyBot 服务端插件（Bukkit / Velocity 等）直接连过来即可，不用再跑 EasyBot 主程序：
  - 游戏聊天 ↔ QQ 群双向转发（群消息以 `[QQ] 群名片：内容` 进游戏，`/命令` 不转；游戏聊天格式 `【服务器名】玩家：内容`）；
  - 进退服 / 死亡播报独立开关；在线玩家列表实时可见；
  - **游戏内绑定**：玩家 `/easybot bind` 拿 6 位验证码 → 对应 QQ 群发 `绑定 #验证码` → 写入 `bot_mc_bindings`（沿用现有绑定表与 `/名额` 限制，UUID 取插件上报的真实值，只读不写），并通知插件播报绑定成功；
  - 可选「强制绑定」：登录校验时未绑定玩家由插件按其配置踢出；
  - 后台「服务器 → 群服互通」（`?tab=server&svtab=bridge`）：增删服务器、编辑 token / 对应 QQ 群 / 平台 / 各开关、查看插件版本、在线玩家与待绑定验证码数、发测试消息到游戏。
  - 接口：`GET /api/mcbridge/state`、`POST /api/mcbridge/settings`、`POST /api/mcbridge/send`；配置存 `bot_settings.runtime.mcBridge.servers`，保存立即生效不用重启。
  - 新增 `src/mcbridgehub.ts`（协议网关）、`src/features/mcbridge.ts`（群消息/绑定/播报）、`src/features/mcbridgeapi.ts`（后台接口）；`src/settings.ts` 增 `mcBridge` 运行时设置；`src/index.ts`/`src/http.ts` 接线；`public/index.html` 加页面。
  - 验证：build 通过，测试 **375/375**（新增 `tests/mcbridge.test.ts`：握手/鉴权/START_BIND/绑定入库/强制绑定放行/绑定状态查询/双向聊天/命令不转发/状态接口）；无头 Edge 截图确认后台页面（`logs/shot-server-245-bridge.png`，用模拟插件连的本地预览服务，未连真服）。

## 2.44.0 (2026-12-18)

- **修「服务器」菜单点不回去**：已经在服务器模块时，再点左侧「服务器」只开关子菜单——展开时收回、收起时重新展开，**停在当前子页**（比如公会），不跳回概况也不重新加载；切到别的模块照旧自动收起，从别的模块点进来会展开并进概况。小三角 ▾ 的朝向改成跟子菜单实际开合状态走，不再只看父项是否高亮。
- 只改 `public/index.html`，无后端 / 数据库 / 命令改动。验证：测试 **371/371**；无头 Edge（CDP）实测 10 步：默认收起 → 点服务器展开 → 点公会 → 再点服务器收回（仍在公会，标题/页签/高亮不动）→ 再点展开仍停在公会 → 切活动自动收起 → 从活动点服务器展开回概况 → 再点收回；`?tab=guild`、`?tab=server&svtab=mcbind` 深链均正常。

## 2.43.0 (2026-12-18)

- **「公会」和「MC 绑定」并入服务器模块**：左侧一级导航去掉这两项，成为服务器子页（`svtab=guild` / `svtab=mcbind`）；原来的两块独立面板搬进 `tab-server`，顶部页签同步增加「🏰 公会」「⬡ MC 绑定」。旧深链 `?tab=guild`（含 `wtab=roster` 公会战子页）、`?tab=mcbind`、`?tab=server&svtab=groups` 全部兼容，自动落到对应子页。
- **左侧「服务器」下有子菜单**：概况 / 玩家 / 排行榜 / 展示群 / 群内命令 / 公会 / MC 绑定。点服务器进入并展开，切到别的模块自动收起；左侧子菜单与顶部页签**双向同步高亮**，顶栏标题跟着变成「服务器 · 公会」等。只改 `public/index.html`，无后端、无数据库、无命令改动。
- 验证：build 通过，测试 **371/371**；无头 Edge（CDP）实测：默认页子菜单收起 → 点服务器展开到概况 → 点左侧「公会」切到公会面板并同步高亮 → 点顶部「MC 绑定」切页并同步左侧高亮 → 切到活动后子菜单收起；`?tab=guild`、`?tab=server&svtab=groups` 深链均正常；另截图确认概况 / 公会 / MC 绑定三页布局（`logs/shot-server-243-*.png`，用假 bot + 本地预览服务，未启动真机器人）。

## 2.42.0 (2026-12-18)

- **服务器信息按群展示**：`RuntimeSettings.serverInfo.groups` 存白名单（写 `bot_settings.runtime`），**空 = 所有群可见**，非空 = 只有名单里的群能查。9 条服务器命令统一打 `visibility:'serverinfo'`，Router 分发前统一拦截，其它群和私聊给明确提示；名单改动即时生效。
- **后台新增独立「服务器」模块**：左侧导航单列一项，点击后**页签和菜单都在页面顶部**（概况 / 玩家 / 排行榜 / 展示群 / 群内命令；刷新数据 / 改展示群 / 群内命令速查）。概况卡片 + 在线表、玩家搜索与列表翻页、四类榜单翻页、展示群勾选保存、9 条命令速查；深链 `?tab=server&svtab=groups`。
- 新增 `src/features/serverapi.ts` 五个 GET 接口：`/api/server/overview|players|ranks|player|commands`，全部走 Plan 只读库，Plan 未连上返回 `available:false` 与原因，不造假数据。
- 验证：build 通过，测试 **371/371**（新增 `tests/serverinfo-groups.test.ts` 4 条 + `tests/serverapi.test.ts` 6 条）；真实库写入 2 个展示群并重载读回后恢复默认 0 个；真实 Plan 库概况可读；无头 Edge 截图确认模块布局、顶部页签/菜单与展示群勾选正常。
- 注意：这次用「假 bot + 真 HTTP 服务」做 UI 预览，**没有启动真机器人**，不会触发 scheduler 发消息。

## 2.41.0 (2026-12-13)

- **词云屏蔽词去掉数量上限**：`asWordList` 增加 `maxCount` / `maxWordLength` 参数，触发关键词仍限 50 个 / 每个 50 字；词云屏蔽词传 `Infinity`，**数量和单个词长度都不限**，只去空、去重、忽略大小写地过滤。
- 后台「设置」页的「词云屏蔽词」提示同步改掉（原来写着「最多 50 个，每个 50 字以内」），输入框调高到 6 行；README 同步。
- 验证：build 通过，测试全绿；真实库经 `SettingsStore` 写入 120 个屏蔽词（含超长词）并恢复默认，确认不受旧上限影响。

## 2.40.0 (2026-12-13)

- **词云加屏蔽词**：`RuntimeSettings` 新增 `wordcloud.blocked`，默认内置 46 个口水词（我们 / 这个 / 哈哈 / the 等）；`wordFrequency(texts, blocked)` 过滤「相同、互相包含、大小写一致」的词，屏蔽长词时它拆出的双字片段也一起挡掉。
- **两处可改**：网页「设置」页新增「词云屏蔽词」文本框（每行一个，最多 50 个，保存即生效）；群里管理员可用 `/词云屏蔽 列表|加 词|删 词|重置|清空`，改动写进 `bot_settings`，重启不丢。
- `/词云` 榜单结尾显示「已屏蔽 N 个词」，被全屏蔽时给出提示而不是空榜。
- 顺手修了两个**日期写死**的老测试：活动详情的 fixture 改成三天后，定时任务改时间的断言改成跟 `normalizeSpec` 一致（12-13 再跑全量不再是 356/358）。
- 验证：build 通过，测试 **358/358**（新增 `tests/wordcloud.test.ts` 5 条）。

## 2.39.0 (2026-12-10)

- **移除「固定回复」（关键词自动回复）整条功能**：后台导航与页面、`/api/keywords` 五个接口、`/词条加` / `/词条群加` / `/词条删` / `/词条列表` 四条命令、消息匹配插件与 10 秒缓存、`src/db.ts` 里全部词条方法与建表语句一并删除；群菜单第 3 页同步去掉这四条命令（114 → 110 条）。
- **数据库只停代码入口，不动数据**：已有 `bot_keywords` 表与里面的词条原样保留，随时可手工导出或 `DROP TABLE`；全新部署的 `deploy/schema.sql` 不再建这张表，数据同步/导出脚本也不再带上它。
- 没有替代功能：现在群里发任意消息都不会再被词条抢答；需要按命令回固定内容请继续用「自定义命令」页（`/名字` 触发，不抢已有命令）。
- 验证：build 通过，测试 **356 → 353/353**（移除 `tests/keywords.test.ts` 与 `community.test.ts` 里 3 条词条用例，其余全过）；菜单脚本重新生成 4 页共 110 条，命令注册表校验通过。

## 2.38.0 (2026-12-10)

- **定时页两组分类页签**：顶部「类型分类 / 活动分类」。类型分类按**任务类型**（全部 / 一次性 / 每天 / 每隔）和**内容类型**（📅 活动 / ☀️ 早安 / 🌙 晚安 / 💬 普通）分开筛，每个后面带条数；活动分类列出活动名 + 该活动的提醒条数，点一下只看这一场活动的提醒。已删除的活动若还有残留提醒，会以「活动 #id（已删除）」列出来，照常能筛。
- **筛选真下推到 SQL**：`ScheduleFilter` 新增 `contentType`（按 `content` 前缀 `activity:` / `morning:` / `night:` 走 LIKE）和 `activityId`（`activity:<id>:%`），`listSchedules` / `countSchedules` 共用同一套 `WHERE`，所以翻页、总数和筛选完全一致，不是前端只筛当前页。新增 `GET /api/schedule/categories` 一次返回类型 / 内容 / 每个活动的计数。
- **OpenID 下拉改读已保存的群聊**：原来是「📋 从最近会话选」拉 `/api/send/targets`（发消息页的目标），现在直接读 `/api/groups`，显示**群目录里的群名 + 人数**，选中自动填群场景和群 OpenID。顺手修了一个老毛病：进定时页时下拉从来没被填充过，只有点「刷新」才出现。私聊 OpenID 仍可手填。
- **修一个排序坑**：分类计数里「已删除活动」是后补进列表的，原来在补之前就排了序，结果有提醒的孤儿活动会被 `slice(0, 60)` 截掉看不到；改成补完再排序。
- 验证：352 → **356/356**（新增 4 条：`contentType` 四类筛选、`activityId` 与非法值、分类计数、已删除活动）；真实 MySQL 建 3 条临时任务逐一验筛后删除归零；无头 Edge 截图确认两组页签、计数、群聊下拉都正常。

## 2.37.0 (2026-12-10)

- **配图瘦身：超过 500KB 自动压**。新增 `src/imagecompress.ts`，上传 / 导入 / 外链转存三条路都先过一遍：静态图转 **webp**（保留 alpha，PNG 透明背景不会变黑），一档一档往下试 `1600/q82 → 1280/q78 → 1080/q72 → 900/q66 → 720/q60 → 600/q55`，够小就停；动图不换格式只缩宽度（gif 640→280、动画 webp 640→300），免得掉帧。零 npm 依赖，走本机 ffmpeg（`libwebp` / `libwebp_anim` / `gif`），找不到就原样保存并在后台提示一句，绝不因为压不了而不让传。
- **实测效果**：1.53MB JPEG → **118KB**，1.31MB PNG → **81KB**，1.41MB GIF → **439KB**；图库目录 4.4MB → 764KB，肉眼几乎看不出区别。
- **文件名仍是压缩后内容的 sha1**：同一张原图重复上传只留一份，不会因为「压过再传」多出副本。
- **老图补刀：`POST /api/greeting/compress`**。后台图库工具条新增「🗜 压缩大图」，一次把库里超线的大图全压掉：换文件名、改宽高与字节数、删旧文件；压完和库里某张撞车就自动合并，用途 / 用量 / 启用状态全保留。已对现有 5 张图跑过一遍：压 3 张、跳过 2 张、省 3.63MB。
- **外链也管**：`/api/greeting/add` 现在先把图**下载下来转存 + 压缩**（上限 8MB），拉不动（防盗链 / 超时）才退回只存链接；返回里 `stored` 标明是 `local` 还是 `link`。
- **后台可见**：图库新增「占用空间」统计卡、每张卡的**文件大小**（超线的标橙色「⚠ xxKB 偏大」）、工具条提示（ffmpeg 没装会明确告警），上传完提示「其中 N 张压过，省了 xxKB」。
- **DB 新增**：`getGreetingImageByPath(path)`、`updateGreetingImageFile(id, patch)`（只动 path / 宽高 / 字节数），`NullDatabase` 同步。
- 测试 346 → **352/352**（新增 `tests/imagecompress.test.ts` 6 条：字节格式化、认不出格式不丢图、未超阈值不折腾、没 ffmpeg 原样返回、压不动保留原图、探测不抛异常）。

## 2.36.0 (2026-12-10)

- **网页后台新增「定时」页**（`?tab=schedule`）：之前定时任务只能在群里用 `/任务列表` 看，后台完全没有入口。现在统计卡（总数 / 启用停用 / 24 小时内待执行 / 下次排期）+ 按场景、类型、状态筛选 + 关键词搜索，列表带分页。
- **列表可读性**：`describeContent()` 把内部指令串翻译成人话——`morning:daily` → 「☀️ 早安（走图库）」、`activity:8:before:30` → 「📅 活动 #8 · 开始前 30 分钟」，并附一句说明；不再把 `morning:daily` 这种串直接甩给用户。`before:30` 自带冒号，用 `slice(2).join(':')` 拼回来才认得出阶段。
- **新增 7 个接口**（`src/features/scheduleapi.ts`，`/api/schedule*` 由 `http.ts` 分流）：`list` / `overview` / `create` / `update` / `toggle` / `run` / `delete`。
- **立即发一条**：`/api/schedule/run` 真发一次，验证文案和配图；发完记 `last_run` 并按类型重排下次。活动提醒是终态，跑完直接停用。
- **一键套内置**：表单里「填早安」= 每天 08:00 + `morning:daily`，「填晚安」= 每天 23:30 + `night:daily`；「📋 从最近会话选」从 `/api/send/targets` 拉常用目标，选完自动填场景和 OpenID，不用手抄 32 位。
- **调度器重构**：把「发一条」的分发逻辑抽成 `dispatchSchedule()`，`Scheduler.tick()` 和后台「立即执行」共用，避免两边行为漂移。
- **修一个真实 bug**：`db.addSchedule()` 的 SQL 把 `enabled` 写死成 `1`，后台建「先存着别发」的停用草稿会静默变成启用。改成走参数后，停用草稿真的停用（真实 MySQL 复验：`enabled=0` 落库正确）。
- **DB 新增**：`listSchedules(filter, limit, offset)`、`countSchedules(filter)`、`getSchedule(id)`、`updateSchedule(id, patch)`、`scheduleOverview()`，筛选值全部参数化；`NullDatabase` 同步。
- **重新启用会重算**：停用任务恢复时，若 `next_run` 已过点，按当前时间往后推一次，不会一开就立刻炸一条。
- 测试 332 → **346/346**（新增 `tests/scheduleapi.test.ts` 14 条：内容识别、时间校验、列表筛选分页、概况、新建/修改/开关/立即执行/删除、失败路径）。

## 2.35.0 (2026-12-10)

- **每日晚安**：`src/features/night.ts`，48 条文案分六类（温柔 / 搞怪 / 生存服梗 / 星空 / 治愈 / 简短），默认 **23:30**；4 条命令 `/晚安`、`/晚安开 [HH:MM]`、`/晚安关`、`/图库`。定时任务前缀 `night:daily`，复用 `bot_schedules`，`Scheduler.tick()` 认前缀分发。
- **图库（早安 / 晚安共用）**：新表 `bot_greeting_images`（`kind` = morning/night/both，存真实宽高、启用、使用次数、最近使用时间），图片文件落 `public/greetings/`，文件名取内容 sha1（重复导入只留一份）。
  - 轮转：`pickGreetingImage` 按「未用过优先 → `last_used_at` 最早」，取完立刻记账，重启/多实例都不会反复发同一张；后台可「用量清零」。
  - `/早安`、`/晚安` 手动预览走 `peekGreeting`（只看不取），不会打乱定时顺序。
- **尺寸适配**：新增 `src/imageSize.ts`，只读文件头解析 PNG（IHDR）/ JPEG（SOFn）/ GIF（逻辑屏幕）/ WebP（VP8、VP8L、VP8X）真实宽高，零依赖。按 **600×800** 框等比缩放（小图不放大，认不出按 600×340 兜底），生成 `![alt #宽 #高](url)` —— 竖图 1080×2340 算成 `#369px #800px`，不会再被压扁。
- **媒体基址**：本地上传的图存相对路径，发送时拼 `bot_settings.media_base`（后台「图库」页可改，也支持「用当前地址」一键填入）。没配基址时本地上传的图自动跳过、退回纯文字，不发裂图；后台每张卡会标警告。静态出口 `/greetings/<白名单文件名>` 免鉴权（QQ 服务器要来下载），只放行 `[a-f0-9]{8,40}.(png|jpg|jpeg|gif|webp)`。
- **后台图库面板**（`?tab=gallery`）：新模块 `src/features/greetingapi.ts`（list / upload / add / enable / kind / delete / reset / base 八个接口），`http.ts` 见到 `/api/greeting*` 分流。支持多选拖传（jpg/png/webp/gif 混着传，按文件头识别真格式不信后缀）、加外链（后端探尺寸）、改用途、停用、删除（本地文件一并删）、用量清零、网格预览。
- **批量导入**：`node scripts/import-greetings.mjs <文件或目录…> --kind=both [--deep]`，自动拷文件 + 读尺寸 + 入库 + 去重。
- **数据迁移**：`deploy/migrations/012-activities.sql`（活动三表，补 2.33/2.34 遗漏的手动脚本）、`013-greeting-images.sql`。
- **初始化数据**：导入 5 张示例图（1080×2340 webp / 719×1280 jpg / 3826×4783 jpeg / 2560×1600 png / 720×720 gif 动图），全部 `kind=both`，开箱即有图可发。
- 测试新增 16 条（`tests/greeting.test.ts`）：四种格式尺寸解析、等比缩放边界、URL 拼接、基址校验、取图/不取图、晚安文案与命令、`/图库` 提示、Scheduler 分发、markdown 失败降级。全量 **332/332**。

## 2.34.0 (2026-12-10)

- **活动模板一键复用**：模板只存「标题 / 说明 / 时长 / 名额 / 提前提醒 / @全体」，具体时间复用时再给。
  - 新表 `bot_activity_templates`（幂等建表，`UNIQUE(group_openid, name)`，同群同名覆盖），新增 `saveActivityTemplate` / `listActivityTemplates` / `getActivityTemplate`（名字或编号都能取）/ `deleteActivityTemplate` / `bumpActivityTemplateUse`。
  - 内置 6 个模板不落库：⚔️副本团、🏆周末比赛、🎬观影会、🎙语音开黑、🏗建筑活动、📢群务会（各自带时长 / 名额 / 提醒档位）。
  - 4 条命令：`/活动模板`（列表 + 按钮一键开）、`/活动模板用 <名字|编号> [时间]`（默认今天 20:00，过了或不足 30 分钟就明天 20:00）、`/活动模板存 <名字> [活动编号]`、`/活动模板删 <名字|编号>`（内置删不掉）。
- **@全体成员**：`bot_activities` 新增 `mention_all`（新库建表自带，老库 `ensureColumn` 幂等补列）。`/活动发起` / `/活动通知` 任意位置写 `@全体` / `@全体成员` 即识别，`extractMentionAll` 会把字从正文里抠掉，不污染标题与说明。
  - markdown 首行插 `<qqbot-at-everyone />`；**只有发起通知和「开始」那一条提醒**会 at，提前 N 分的提醒不 at，避免半夜炸群；`/活动通知` 里临时写 `@全体` 只对这一次生效。
  - 纯文本降级时 at 不生效（平台限制），活动文案的状态行会标「📣 通知会 @全体」让人知道配置生效了。
- **网页后台活动面板**（`?tab=activity`）：新模块 `src/features/activityapi.ts`，`http.ts` 见到 `/api/activit*` 直接分流，不动主文件。
  - 接口：`GET /api/activities`（跨群列表 + 统计 + 概览 + 群列表）、`GET /api/activity/detail`、`POST /api/activity/create`（可立即群发）、`update`、`notify`、`signup/{add,status,remove}`、`finish`、`cancel`（默认群发）、`delete`、`GET /api/activity/templates`、`template/{save,delete,use}`。
  - 页面：统计卡（报名中 / 进行中 / 已结束 / 报名与到场）+ 按群与状态筛选 + 搜索；左侧活动列表，右侧详情（时间 / 名额 / 报名候补到场 / @全体 标记 / 群发通知 / 修改 / 存为模板 / 结束 / 取消 / 删除）；名单表格可代签到、转正、记缺席、移除、补录；底部列未来提醒计划；「🧩 模板」页展示内置与本群自存模板，一键开。
  - `db.ts` 新增 `listAllActivities` / `countAllActivities` / `activityOverview`（后台跨群查询与统计），`NullDatabase` 全部同步。`counts()` 增加 `activity_templates`。
- **菜单**：`scripts/gen-menu.cjs` 新增「活动 · 模板」分组，4 页共 **110 条**（`menu-4.png` 已重新生成）。
- 验证：`npm run build` 通过，全量 **316/316**（`tests/activity.test.ts` 22 → 30 条：@全体 提取与文案、模板默认时间、内置查找、列表按钮、模板用/存/删；新增 `tests/activityapi.test.ts` 6 条：列表 / 详情 404 / 新建校验与群发 / 名单操作 / 模板列表与一键开 / 非活动路径不接管）；真实 MySQL 跑通模板建表、同名覆盖、按名与按 id 取、使用计数、跨群列表与概览、`mention_all` 补列，最后清理干净；无头 Edge 截图核对活动列表 / 模板 / 发起表单三屏。

## 2.33.0 (2026-12-10)

- **群活动插件**（`src/features/activity.ts`，12 条命令）：发起 → 群发通知 → 定时 / 提前提醒 → 报名（含候补）→ 现场签到 → 出勤统计，一条链路跑完。
  - `/活动发起 标题 | 时间 | 名额 | 说明`（管理员）：`|` 或换行分隔，不写竖线也能从正文里认出时间；名额 `0` / `不限` 表示不限制；支持 `提醒:60,10` 自定义提前提醒。发起后立刻发带按钮的通知，并自动排提醒。
  - `/活动`（列表，带报名 / 名单 / 发起按钮）、`/活动详情` 由列表代替、`/报名 [编号] [备注]`、`/退报名 [编号]`、`/名单 [编号] [页码]`、`/活动签到 [编号] [@人]`、`/活动统计 [编号]`。
  - 管理：`/活动通知`（再群发）、`/活动提醒`（改提前分钟，重建提醒）、`/活动改`（标题 / 时间 / 名额 / 说明 / 截止）、`/活动结束`（提前结算 + 出统计）、`/活动取消`（尽量私聊通知报名者）。
  - 报名一人一条（`UNIQUE(activity_id, openid)`），重复报名不重复计数；名额满进候补并告知排位，有人退出按 `signed_at` 先来后到自动补位。
  - 签到把报名改成 `present`，候补签到直接转正；统计给出报名 / 到场 / 未到 / 出勤率 + 三份名单，不带编号看最近 10 场总览。
- **数据表**（`db.ts`）：新增 `bot_activities`、`bot_activity_signups`（幂等 `CREATE TABLE IF NOT EXISTS`，无需手工迁移）；新增 `createActivity` / `getActivity` / `getGroupActivity` / `listActivities` / `getLatestActivity` / `updateActivity` / `deleteActivity` / `tickActivities` / `signupActivity` / `cancelActivitySignup` / `setActivitySignupStatus` / `countActivitySignups` / `activityStats` / `listActivityStats`，`NullDatabase` 同步补齐。
- **提醒调度**（`scheduler.ts`）：`tick()` 每 30 秒先 `tickActivities()` 推进状态（报名截止 → 进行中 → 已结束），再扫 `activity:` 前缀的定时任务交给 `sendActivityReminder`；活动已结束 / 取消直接跳过，提醒迟到超过 5 分钟（服务刚重启）也不再补发，避免半夜刷屏。默认五档提醒：报名截止前 1 小时、开始前 30 / 5 分、开始、结束。
- **时间工具拆出** `src/timeutil.ts`：`toMysqlDate` / `parseLocal` / `formatLocal` / `humanTime` / `relativeTime` / `parseRemindMinutes`，`scheduler.ts` 继续 re-export `toMysqlDate` 兼容旧调用；`parseLocal` 不再用 `new Date('2026-12-12 20:00')`（V8 会按本地时区猜，服务器换时区就错）。
- **菜单**：`scripts/gen-menu.cjs` 注册活动命令，新增第 4 页「活动 · 运营」，菜单变成 4 页 106 条，`menu-4.png` 已生成。
- 验证：`npm run build` 通过，全量 **302/302**（新增 `tests/activity.test.ts` 22 条：时间解析 / 跨年 / 跨天 / 草稿解析 / 提醒排期 / 文案 / 按钮宽度 / 命令联调）；真实库跑通建表、3 人报名（第 3 人进候补）、退报名候补转正、签到统计、`tickActivities` 与清理。

## 2.32.4 (2026-12-10)

- **榜单不再截断名次：有多少人列多少页**。原来南瓜币 / 在线 / 阵亡 / 击杀都卡在 `MAX_PAGE = 5`（5×10=50 名），玩家列表卡在 10 页（150 名），公会排行卡 5 页，公会战战报 / 排行卡 5 页，积分榜只取前 10。
  - `serverinfo.ts`：`MAX_PAGE` / `LIST_MAX_PAGE` 改为 `Infinity`，页数按真实总数算；页脚去掉「只列前 N 名」；仍保留 `PAGE_CEILING = 10000` 防手滑输入天文页码。
  - `guild.ts`：公会排行去掉 `Math.min(5, …)`，按 `ceil(total / 10)` 出页。
  - `guildwar.ts`：战报按 `countGuildWarEvents` 真实条数分页（一页 8 条），排行 `listGuildWarStats(…, 1000)` 全量 + 按 10 条分页，页码越界自动收束到末页。
  - `popular.ts`：`/积分榜 [页码]` 支持翻页，每页 10 名，`getCheckins(limit, offset)` + `countCheckins()` 分页查询。
  - `db.ts`：新增 `countCheckins()`、`countGuildWarEvents(warId)`，`getCheckins` 支持 limit/offset（默认仍 100 兼容旧调用），`listGuildWarStats` 上限 100 → 5000。
- 验证：`npm run build` 通过，全量 **280/280**（新增 `tests/popular.test.ts` 2 条：15 人两页、空表与翻过头；`serverinfo` / `guildwar` 的旧断言同步）。

## 2.32.3 (2026-12-10)

- **按钮标签省略号修复**：用户实测「图标 + 超过 3 个中文字会显示省略号」。新增 `fitButtonLabel` / `labelWidth`（`src/messages.ts`）：按显示宽度截断，emoji 与中文各算两格、ASCII 算一格，统一收到 8 格以内（约「图标 + 2 字」）；`keyboardRow` 构造时自动兜底，`visitedLabel` 同样处理。榜单翻页键改成 `«首页 / ‹上页 / 下页› / 末页»`，跳转键改成 `🎃南瓜 / ⏱在线 / 💀阵亡 / ⚔击杀 / 👥玩家 / 🏆积分 / 🏰公会 / 🔥战报`，自检按钮也同步缩短。
- **每日早安插件**（`src/features/morning.ts`）：内置 **44 条**文案，分元气 / 治愈 / 搞怪 / 生存服梗 / 天气 / 文艺六类；按「日期 + 群 OpenID」哈希选一条，同一天稳定、跨天变化，重启或多实例都不会各发各的。
  - 命令：`/早安`（立即预览）、`/早安开 [08:00]`（管理员，本群每天定时）、`/早安关`、`/早安图 <https://…|off>`（配图，多个逗号隔开每天随机选一张）。
  - 复用 `bot_schedules` 表，不新增迁移；`Scheduler.tick()` 见到 `morning:` 前缀就走早安渲染，markdown + 内嵌图片失败自动退纯文本，保证早安一定发得出去。
  - **图片**：markdown 正文支持官方 `![text #600px #240px](https://…)` 语法（平台下载转存），按钮本身不支持图片，已在 README 说明。
  - `BotDatabase` 新增 `updateScheduleContent(id, content)`（换配图不用删了重建任务）。
- 验证：`npm run build` 通过，全量 **278/278**（新增 `tests/morning.test.ts` 5 条 + `messages.test.ts` 1 条；`rankview.test.ts` 标签断言同步）。

## 2.32.2 (2026-12-10)

- **按钮自检升级为诊断模式：一次回显官方错误码**。用户实测「自检能看到按钮、榜单却是纯文本」——两条路径只差按钮构造（榜单是多行 + data 带空格参数），靠猜没意义。自检命令改为逐一测试 **4 种组合**（简单按钮 / 榜单同款按钮 × Markdown / 纯文本），把每种的 `✅ 成功` 或 `❌ code=<官方错误码>` 汇总回群里，一次定位卡在哪一级。
  - 榜单同款按钮直接用 `rankButtons({command:'南瓜币',page:2,pages:3})` 生成，与真实榜单完全一致，不再是手搓的近似值。
  - 错误码取自 `ApiError.code`（如 `40034029` 键盘行列超限、`40034127` 无 Markdown 模板权限），照抄即可对照官方文档。
  - `/按钮自检` 描述同步更新；`tests/keyboardSelfTest.test.ts` 重写为 3 条（全成功 / 多行被拒回显 code / Markdown 没权限时纯文本仍可用）。
  - 验证：`npm run build` 通过，全量 **272/272**。

## 2.32.1 (2026-12-10)

- **修「按钮没显示」：Markdown 失败不再连按钮一起丢**。原来富消息发送只试 `Markdown + 按钮`，后台没开 Markdown 能力就整条退回纯文本，按钮跟着没了——看起来像「keyboard 权限没开」。实际上榜单用的是**内嵌指令按钮**（actionType=2），不需要后台申请「消息按钮模板」，而 `msg_type=0` 的纯文本消息同样能带 keyboard。
  - `router` 富消息改成**三级降级**：① Markdown + 按钮 → ② 纯文本 + 按钮（按钮保住，能点能翻页）→ ③ 纯文本兜底。只有按钮整体发不出去才用到第 ③ 级。
  - 新增 `/按钮自检`（别名 `/keyboardtest`、`/键测`）：实际发一条带 3 个指令按钮（签到 / 积分榜 / 南瓜币）的消息，把成功级别回给群里；Markdown 没权限会说明按钮仍可用，按钮也发不出去才提示去 q.qq.com → 高阶能力申请 Markdown / 消息按钮模板（每月 15-20 号审核）。
  - 验证：`npm run build` 通过，全量 **272/272**（新增 `tests/rankview.test.ts` 三级降级 1 条、`tests/keyboardSelfTest.test.ts` 3 条：markdown 可用 / markdown 没权限保按钮 / 全失败给指引）。

## 2.32.0 (2026-12-09)

- **排行榜全面 markdown 化 + 网页式按钮**：积分榜、南瓜币、在线榜、阵亡榜、击杀榜、玩家列表、公会排行、公会战战报 / 赛季排行统一用 markdown 排版（`#` 标题、`>` 统计引用、加粗名字、等宽数值、`---` 分割线），正文下方挂官方 keyboard 按钮——操作跟网页一样。
  - 新增 `src/features/rankview.ts`：`rankMarkdown` / `rankLine` / `rankButtons` / `buildRankResult` 统一渲染，按钮走官方 **actionType=2 指令按钮**（`enter:true` 自动发送），点击即发 `/命令 页码`，无需注册 interaction 回调。
  - 翻页行按当前页动态生成：首页只给「1/N · 下一页 › · 末页 »」，中间页四键齐全「« 首页 / ‹ 上一页 / N/M / 下一页 › / 末页 »」，末页只给首页 / 上一页 / 页码；单页榜单不显示翻页行。
  - 第二、三行是**跨榜跳转**：🎃南瓜币 / ⏱在线榜 / 💀阵亡榜 / ⚔️击杀榜 / 👥玩家列表 / 🏆积分榜 / 🏰公会榜 / 🔥公会战，一行 4 个，点一下直接发对应命令。
  - `router` 新增 `RichCommandResult`（`markdown` + `plain` + `buttons`）：有 `replyWithButtons` 就发 markdown + keyboard，失败降级纯文本；mock / 老环境没有该方法时直接发 `plain`，旧命令输出格式一个字不变。
- 验证：`npm run build` 通过，全量 **268/268**（新增 `tests/rankview.test.ts` 4 条：三态翻页按钮、跨榜跳转数据、markdown/降级格式、router 发送与两级降级）。

## 2.31.3 (2026-12-09)

- **找到「拉取全 0」的真凶：页跨度太大**。用户实测 qun.qq.com 网页自己发的是 `gc=群号&st=0&end=40&sort=0&bkn=…`，`st`/`end` 是**闭区间**，一页正好 **41 个**。之前默认按 100 一页发，接口直接回空列表（`count` 有数、`members` 空），「检查登录」（10 条）反而正常。
  - `fetchQunMembers` 默认页大小改成 `PAGE_SIZE = 41`（`end = st + 41 - 1`，与网页发的 `st=0&end=40` 一模一样），降档序列随之变成 41 → 20 → 10；跨度上限仍留 100，但不再默认用。
  - **循环拉到底**：原来「这页没给满就停」，接口少给一条就整批丢人；改成按真拿到的条数往前推 `st`，**只认空页为终点**，另加 600 页保险丝。每页之间歇 120ms，免得撞 `ec=1002` 调用太频繁。
  - **修「只拉前 41 条就不动了」**：qun 接口的 `count` 有时是**当前页条数**（41）而不是全群人数，拿它当总数会让循环条件 `members.length < count` 一上来就不成立。现在 `count` 只用于展示，拉完的返回总数取 `max(count, 实际人数)`；同时边拉边按 QQ 号去重，**连续两页全是熟人**就停，防止接口对越界 `st` 反复回同一页时转圈。
  - `probe` 从 10 条改成 41 条一页：一次就能看出「接口到底给不给数据」，`max` 也是 41，不会白拉。
- **bkn 可手填**：`fetchQunMembers({ bkn })` 支持直接传网页请求里那个数字，给了就不再自己算（`skey` 前导 `@` 的各种写法仍然自动兼容）。面板 Cookie 下方新增「bkn（可选）」输入框，「检查登录」与「拉取并导入」都会带上，留空按老逻辑从 `skey` 算。
- **群号自动记住**：手填过的群号存本机 `localStorage`（键 `qqbot.qun.groupcode`），下次打开面板自动回填；选的群本身存了 `group_code` 时以群记录为准并顺手写进记忆。
- 接口：`/api/members/qun/pull` 与 `/api/members/qun/probe` 都接受可选 `bkn`；`ec=4` 也翻成中文（skey 与 bkn 对不上，重抄 Cookie 或手填 bkn）。
- **失败时终于能说清为什么了**：`ec≠0` 也把**实际请求参数 + 接口原话**带出来，例如
  `请求 gc=1105621074&st=0&end=40 · ec=4 count=0 keys=[ec,errcode,em] body={"ec":4,"em":"no login [errcode:4:0]"}`，
  面板红字下面直接显示（`error.debug` → `/api/members/qun/pull|probe` 502 的 `debug` 字段 → 前端等宽字体）。
- **请求头补齐成浏览器样子**：`Referer` 去掉 `#fragment`（浏览器不会带）、补 `Accept` / `Accept-Language` / `X-Requested-With` / `Sec-Fetch-*`；`bkn` 变体扩到 4 种（`skey` 带 `@` / 不带 / URL 解码前后），Cookie 里存的是 `%40` 这种转义写法也能对上。
- **新增「粘贴 cURL」原样重放**（面板 Cookie 下方折叠区）：F12 → 右键 `search_group_members` → **Copy as cURL (bash)** → 整段贴进来，服务端照着发，Cookie / bkn / 风控头全是浏览器原样的；只把每页的 `st/end` 换掉（`host` / `content-length` 这类交给 fetch 自己算）。此时 Cookie 框可以不填。
- 接口：`/api/members/qun/pull` 与 `/api/members/qun/probe` 新增可选 `curl`；给了 cURL 时不再强制要求 Cookie / skey。
- 验证：`npm run build` 通过，全量 **264/264**（`tests/qun.test.ts` 增 3 条：cURL 解析 + 原样重放只换 st/end、全失败时 error.debug 带实际参数、**count 只报 41 时仍拉满 120 人**）。本机实测接口无 Cookie 返回 `{"ec":4,"em":"no login"}`，确认网络可达、`ec=4` 就是「服务端认为没登录」。

## 2.31.2 (2026-12-09)

- **修「检查登录能过、拉取全是 0」**：
  - 首页拿不到成员时**自动降档重试**（100 → 20 → 10 条一页）：有些群对 `st/end` 的跨度敏感，100 条一页直接回空列表，而 10 条的探测接口却是好的。
  - 返回字段兼容 `mems` / `member_list` / 包一层 `data.members`（原来只认 `members`，字段名一变就全 0）。
  - 结果为空时把**接口原话**带回来：`ec=0 count=0 成员=0 keys=[…] body={…}`（`describeQunPayload`），面板直接显示，一眼看出是「权限不够」还是「字段没认出来」。
  - 「检查登录」回 0 人时给明确原因：群号不是这个群 / 当前登录的 QQ 不是群主或管理员（普通成员看不到成员列表）/ 新版群用了另一套接口。
- 接口：`/api/members/qun/pull` 多回 `members`（实际拿到几条）与 `debug`；`/api/members/qun/probe` 回 `debug` / `hint`。
- 兜底路子仍是最稳的：F12 → Network → 找 `search_group_members` → 右键 Response **Copy response** → 整段贴进「② 粘贴成员列表」，`{ec,count,members:[…]}` 原样认。
- 验证：`npm run build` 通过，全量 **259/259**（`tests/qun.test.ts` 增 1 条：页大小降档 + 空结果诊断 + `mems` 兼容）。

## 2.31.1 (2026-12-09)

- **贴 Cookie 不用再挑段了**：`parseCookieInput`（`src/qun.ts`）把用户粘进来的任意写法归一——带 `Cookie:` 前缀、整段 Request Headers（多行）、首尾引号、只有 `p_uin` / `p_skey` 都能认，自动抽出 `uin`（去 `o` 前缀）与 `skey`，缺哪个明确告诉他缺哪个。
- 网页「从 Q群 导入」面板改成三步引导：**① 打开 Q群管家**（按群号直接跳 `member.html#gid=`）→ **② 抄 Cookie 整行** → **③ 粘贴（或「直接读剪贴板」）+ 检查登录**；粘贴时实时显示「已识别 QQ xxx · skey @A\*\*\*」，缺项标红。
- 新增 `POST /api/members/qun/probe`：只拉 1 页 10 人验证登录态与群号，返回群人数、当前 QQ、前三位成员，**不写库**；面板上「检查登录」一键调用。
- 新增「记住 Cookie」勾选：只存本机 `localStorage`（键 `qqbot.qun.cookie`），下次打开面板自动回填；不勾就不留痕，服务端始终不落库。
- `pull` 的 Cookie 校验前移：空 Cookie / 缺 `skey` 直接 400 并给中文原因（原来会撞到 502），`dryRun` 不用等一次外部请求才知道抄错了。
- 验证：`npm run build` 通过，全量 **258/258**（`tests/qun.test.ts` 增 1 条 Cookie 容错解析、`tests/qunHttp.test.ts` 增缺 skey 与 probe 三条断言）；无头 Edge 截图核对面板三步引导、识别提示与按钮行（修掉「记住 Cookie」被挤成三行）。

## 2.31.0 (2026-12-09)

- **群友档案能补 QQ 号 / 入群时间 / 群内最后发言 / 群身份了**，数据来自 Q 群管家（`qun.qq.com/member.html#gid=群号`）——官方消息与成员接口都不给这几项，机器人手上一直只有 OpenID。
  - 新增 `src/qun.ts`：bkn 由 `skey` 算（带不带前导 `@` 两种写法都试）、按群号分页拉全员（每页 100，默认上限 5000）、`ec` 错误码翻译成中文、同一 QQ 号去重。
  - 新增合并逻辑 `importQunMembers`：**先按 QQ 号 → 再按本群同名群名片 → 再按唯一 QQ 昵称**认领老档案，都对不上才建 `qun:<QQ号>` 新档；只补空字段，不覆盖已有发言数 / 积分 / 备注 / 标签；`in_group=1` 会把「已退群」改回在群。
  - 勾「名单里没有的标成已退群」才做对账；直连模式只有拉到完整名单（`members ≥ count`）才允许，半截名单不会把整群人误标。
- 网页「群友档案」：
  - 表头加「**从 Q群 导入**」按钮，展开面板：选群 + 群号自动带出（群号存在 `bot_groups.group_code`）+「只预览不写库」（默认勾着）/「名单里没有的标成已退群」，两种方式二选一——① 贴 Cookie 直连；② 粘贴名单（JSON / CSV / TSV，有表头自动认列）。
  - 结果面板给「名单人数 / 新建档案 / 认领老档案 / 补 QQ 号 / 改回在群 / 标成退群」六个数字 + 前 20 条明细（新建 / 认领 / 更新 + QQ 号）。
  - 档案抽屉副标题显示 `· QQ 123456`；「所在群」每行补 `管理员 / 群主` 标签、入群时间、群内最后发言。
  - 导出 CSV 增加「QQ 号」列；深链 `?tab=members&qun=1` 直接展开导入面板。
- 新增接口：`POST /api/members/qun/pull`（Cookie 直连，服务端分页拉取后合并，`dryRun` 只算差异）、`POST /api/members/qun/import`（粘贴名单导入，不需要 Cookie）。
- 新增迁移 `deploy/migrations/011-member-qun.sql`（幂等）：`bot_members.qq_uin`、`bot_member_groups.qq_uin / join_at / last_speak_at / qun_role / qun_synced_at`、`bot_groups.group_code` 与三个索引；启动也会自动补列，`deploy/schema.sql` 同步。
- 验证：`npm run build` 通过，全量 **257/257**（新增 `tests/qun.test.ts` 5 条覆盖 bkn / 归一 / 解析 / 分页 / 重试，`tests/qunHttp.test.ts` 1 条覆盖导入接口与参数校验）；真实 MySQL 实测认领三条（群名片 / 昵称 / 群名片）、新建一条、对账标退群一条、二次导入全部按 QQ 号命中且不重复建；`011` 在缺列老库上连跑两遍幂等；后台面板与抽屉用无头 Edge 截图核对。

## 2.30.0 (2026-12-09)

- **公会加赛季制公会战**，数据仍然只在机器人自己的库里，不碰游戏（想算真实战绩用「补分」录线下成绩）：
  - 新增六张表：`bot_guild_seasons`（赛季）、`bot_guild_wars`（一轮战事）、`bot_guild_war_players`（出战名单 / 路线 / 战功）、`bot_guild_war_flags`（路旗）、`bot_guild_war_events`（战功流水）、`bot_guild_war_stats`（赛季战绩）。启动自动建表，第一次访问自动开第 1 赛季（4 周一季）。
  - 赛制：每轮每会 **8 人首发**（+替补），分**前哨 / 主阵 / 王座**三路；单路先到 **1000 战功夺旗**，三面旗定胜负；到时按 战旗 → 战功 判，平局也记；三旗到手**自动提前结算**。
  - 状态机 `signup → ready → live → settled`（外加 `canceled` 报名不足、`merged` 并到别场）：开战默认 24 小时报名、48 小时战斗；报名截止自动锁定名单、按**战力**就近匹配，匹配不到判轮空（算胜并给旗）。
- **战功来源**：出战成员群发言每分钟 +1（复用公会已有的 60 秒节流）、捐献 1 积分 = 2 战功（单场上限 1000）、每日三条军令任务、网页「补分」。所有加分写 `bot_guild_war_events`，战报可逐条对账。
- **奖励**：胜 120 / 平 80 / 负 50 签到积分，MVP 再 +100；赛季积分胜 30（连胜加成）、平 15、负 10，段位青铜 → 王者六级，超出段位线可在网页看「距下一段还差多少」。
- **群命令 `/公会战`**（别名 `/guildwar` `/gwar` `/会战`）：战况、阵容、报名 [前哨|主阵|王座]、取消报名、换路、开战 [小时]、约战 <公会名>、拒绝、军令 [序号]、战报 [页码]、结算、排行 [页码]、赛季、菜单。报名 / 军令人人可做，开战 / 约战 / 结算限会长 / 副会长。
- **后台「🏰 公会」页调整布局**：顶部统计卡从 4 张扩到 5 张，加「公会战 · 进行中 / 累计场次」；公会详情下方新增公会战面板，五个子页：
  - 战况：段位 + 距下一段进度条、战绩 / 连胜 / 赛季战旗、双方战旗战功与三路进度条（夺旗方标红 / 标橙）、报名表单（成员 + 路线 + 报名 / 取消 / 立即截止并匹配）、今日军令。
  - 阵容：左右两栏按路分组，自己这边可**换路 / 补分**，替补灰显。
  - 战报：战功流水时间线；赛季排行：积分榜并高亮本会；历史：往轮对手、结果、战旗、战功、MVP。
  - 支持深链 `?tab=guild&wtab=roster|log|rank|history` 直接打开子页（截图 / 收藏都方便）。
- 新增接口：`GET /api/guild/war`（赛季 + 战事 + 三路 + 名单 + 战报 + 历史 + 排行一次给齐）、`POST /api/guild/war/{open,signup,cancel,lane,mission,score,match,settle,season,reject}`；`GET /api/guilds` 的 `totals` 增加 `wars` / `liveWars`。
- 新增 `src/guildwar.ts` 放纯规则（路线上限、段位线、军令、赛季积分、奖励），数据库 / 命令 / 网页共用同一份常量，不会各写一套。新增 5 分钟自动推进插件 `guild-war-tick`，群里没人说话也能按时锁定 / 匹配 / 结算。
- 新增迁移 `deploy/migrations/010-guild-wars.sql`（六张表都带 `IF NOT EXISTS`，连跑两遍幂等），`deploy/schema.sql` 同步。
- 验证：`npm run build` 通过，全量 **251/251**（新增公会战规则 / 命令 / 接口测试）；真实 MySQL 实测报名 → 匹配 → 夺旗 → 提前结算 → 超时结算 → 军令 → 战绩累加；无头 Edge 逐页截图核对 5 个子页 + 报名态布局。

## 2.29.0 (2026-12-09)

- **群友档案开始记「进群 / 退群」**，退群只标记不删档（历史发言、积分、公会贡献都保留）：
  - `bot_member_groups` 加两列：`in_group`（当前是否还在这个群）、`left_at`（退群时间）。启动自动补列，老库也能直接升。
  - 收到官方 `GROUP_MEMBER_ADD` / `GROUP_MEMBER_REMOVE` 事件就写档案：进群建档并标记在群，退群标记 `in_group=0` 并记时间（之前这两个事件只进事件审计表，档案完全不动）。
  - 机器人被拉进新群时自动拉一遍官方成员名单，档案里立刻有整群人。
- **默认配置没订阅 `GROUP_MEMBER`，所以事件根本没收到**——现在启动会打一条 warn 提醒；后台「群友档案」也有提示。要实时监听就在 `.env` 的 `QQBOT_INTENTS` 追加 `GROUP_MEMBER` 后重启。
- 没订阅也有兜底：`POST /api/members/sync` 改成**按官方名单对账**，新人补档，官方名单里没有的人标成已退群（`allGroups: true` 一次对齐所有群），并返回 `fetched / added / left`。名单为空时不会把整群标成退群。
- 选人组件升级成**公共组件**（数据源就是群友档案），不再只是公会拉人专用：
  - 聚焦就列出全部群友，**滚到底或点「加载更多」继续翻**，顶部显示「匹配 N 位群友 · 已显示 X」，不再卡在 20 条。
  - 每行显示所在群标签（已退群的群用虚线灰标签），默认不出现已退群的人，切到「全部（含已退群）」才能选到。
  - `GET /api/members/search` 支持 `offset` / `status`，返回 `total` / `hasMore`；新增 `GET /api/members/stats`（全库总数 / 在群 / 已退群 / 只在私聊）。
- 网页「群友档案」：
  - 筛选下拉加「只看已退群」「全部（含已退群）」，每个群选项显示「N 人，已退 M」。
  - 列表「所在群」里已退的群用虚线灰标签 + `已退群` 悬浮提示；档案抽屉的「所在群」显示「已退群」红标和退群时间。
  - 统计卡改「在群 / 已退群」（全库口径，切筛选不会变成 0），档案总数下方小字给「全库 N 位 · 已退群 M 位不删档」。
  - 表头按钮加「同步群成员」（选着某个群就只对账那个群，否则全部群）。
  - 导出 CSV 增加「在群数 / 已退群数 / 状态」三列，「所在群」里退群的群标「（已退）」。
- 新增迁移 `deploy/migrations/009-member-status.sql`（幂等；老库补列，表都没有就先建）。`deploy/schema.sql` 同步新列。

## 2.28.0 (2026-12-09)

- 群友档案和选人组件开始**按「哪个群 / 私聊」分类**，不再只有笼统的一行「群聊」：
  - 新增两表：`bot_member_groups`（一个人 × 一个群一行，各自记发言数与首末活跃）、`bot_groups`（群目录 + 群名）。启动自动建表，并从 `bot_messages` 回填一次（`bot_meta.member_groups_v1` 幂等）。
  - 群消息入库时同步累加群归属；`POST /api/members/sync` 拉进来的潜水群友也会补一条该群归属（发言 0 条），按群筛选时能看见他们。
- 网页「群友档案」：
  - 筛选下拉从「全部 / 群聊 / 私聊」换成**全部 / 只看私聊 / 每个群（带人数）**，切一下只看那个群的人，列表本身也是后端筛的，不受 500 行限制。
  - 列表「场景」列改成「**所在群**」，直接显示群名标签（最多 2 个 + `+N`），私聊过的另打「私聊」标签；搜索框也能搜群名。
  - 档案抽屉新增「所在群 · N 个」区块：每个群多少条发言、最近一次什么时候；有私聊记录的单独列一行，标题栏也会显示是从哪个群点进来的。
  - 统计卡加「覆盖群聊」；表头按钮加「刷新群名」，调官方 `GET /v2/groups/{id}/info` 把群名写进本地（拿不到就继续用 OpenID 尾号）。首次打开页面若发现有群没名字，也会静默自动刷一次（每会话一次）。
  - 从某个群的筛选里点进档案再禁言，目标群用**你筛的那个群**，而不是「最近说话的群」。
  - 导出 CSV 增加「所在群」「群数」两列。
- 选人组件（公会拉人）：输入框旁加同款「全部 / 只看私聊 / 某个群」下拉，结果每行显示所在群标签；按群名也能搜到那个群的人。
- 新增接口：`GET /api/groups`、`POST /api/groups/refresh`；`GET /api/members` 与 `/api/members/search` 支持 `group` / `scene`；`GET /api/member/detail` 支持 `group`；`GET /api/member/export.csv` 增列。
- 验证：`npm run build` 通过，全量 **243/243**（新增 1 条覆盖分群筛选透传、群目录尾号兜底、刷新群名落库、`group` 定位禁言目标、CSV 新表头）；临时 MySQL 库实测：历史消息回填、按群/私聊筛选、群名搜索、官方同步进来的潜水群友按群可查；`008-member-groups.sql` 连跑两遍幂等、发送目标标签能当群名兜底。

## 2.27.0 (2026-12-09)

- 网页后台公会页新增**群友选择器**组件（`➕ 拉人进会`）：
  - 输入即搜（180ms 防抖），**群昵称 / QQ 名字 / 游戏角色 / OpenID** 都能匹配；`↑↓` 选、回车加入、`ESC` 收起。
  - 每条结果显示游戏角色和公会归属，已在别的公会的人打橙色标签并直接拒绝。
  - 选中后走 `POST /api/guild/member/add`，和群里 `/公会 拉 @某人` 写同一套表，群名片立刻更新。
- 新增「同步官方群成员」：调官方 `GET /v2/groups/{group_openid}/members` 分页拉取（最多 10 页 / 1000 人）补进本地 `bot_members`，**只插新人与补空昵称，不动消息数与活跃时间**，可反复点。
- 新增只读/写入接口：`GET /api/members/search`、`POST /api/members/sync`、`POST /api/guild/member/add`。
- 验证：`npm run build` 通过，全量 **242/242**（新增 1 条覆盖搜索透传、两页官方同步、拉人与冲突拦截的接口测试）；临时 MySQL 库实测：群昵称与游戏角色都能命中、空查询按最近活跃排序、`ensureMembers` 补进潜水群友且重复执行新增 0。

## 2.26.0 (2026-12-09)

- 网页后台的「🏰 公会」从只读变成**可管理**：
  - **编辑资料**：公会名（2~16 字、查重）、长期介绍（≤500 字）、公告（≤500 字，留空即清空）、加入方式（自由 / 审批）；可勾「同时记进公告历史」，补一条署名「网页后台」的历史记录，另可给记录打 `@全员` 标记（只是标记，不会真去群里 @ 人）。
  - **成员操作**：设 / 撤副会长（仍受最多 3 个限制、会长不能直接改身份）、转让会长、移出成员（会长需先转让或解散）。
  - **待审批**：直接「同意 / 拒绝」，同意即入会，和自己 `/公会 同意` 等价。
  - **解散公会**：需在弹窗里手动输入公会全名，服务端再校验一次，防止手滑删错。
- 新增 `POST /api/guild/update`、`/api/guild/member/role`、`/member/remove`、`/member/transfer`、`/request/handle`、`/api/guild/delete`；`db.ts` 补 `renameGuild`（含唯一键兜底）。
- 群里命令与网页写的是同一套表，改完群名片立即生效，不需要重启；面板仍是单文件、零前端依赖，深浅主题都适配。
- 验证：`npm run build` 通过，全量 **241/241**（新增 1 条接口测试，覆盖改名 / 公告留底 / 名字冲突 / 副会长上限 / 会长保护 / 审批 / 解散二次确认与 401）；Edge 无头实拍确认编辑表单、成员操作列与审批按钮排版正常。

## 2.25.4 (2026-12-08)

- 群里的公会名片现在**固定显示「介绍」行**：已设置就显示内容（`/公会 信息` 全文、`/公会` 摘要），没设置就提示「还没写介绍（/公会 介绍 <文本> 添加）」，不会再整行消失让人以为没这功能。
- 验证：`npm run build` 通过，全量 **240/240**（补了未设置与清空后的名片断言）。

## 2.25.3 (2026-12-08)

- 群里发的 `/公会` 名片和 `/公会 信息` 现在都会列出**副会长名单**（最多 3 位），名字和会长一样按群名片优先，并标注「Q 群昵称」；没有副会长时不显示这一行。
- 验证：`npm run build` 通过，全量 **240/240**（副会长用例补了名片与信息两处断言）。

## 2.25.2 (2026-12-08)

- `/公会 信息 [名字]` 现在明确显示「会长（Q 群昵称）」，并给出**完整公会介绍**（不再截断）；不带参数的 `/公会` 名片仍只显示 60 字摘要并提示看全文。
- 网页后台公会详情的会长标签同步改成「会长（Q 群昵称）」，介绍区块不变。
- 验证：`npm run build` 通过，全量 **240/240**（补充信息页完整介绍与昵称标签断言）；Edge 无头实拍浅色面板，标签无重叠。

## 2.25.1 (2026-12-08)

- **修掉公会贡献全是 0**：`index.ts` 以前只给外置插件调用 `setup()`，内置 `guild-activity` 的 15 秒定时落库从未启动，群发言攒在内存里永远没写进 `bot_guild_members`。现在改成对 `bot.plugins` 全部调用 `setup()`，并在插件 `onMessage` 里加懒启动兜底（宿主漏调也能按期落库）。
- 新增 `scripts/backfill-guild-chat-points.cjs`：从 `bot_messages` 按「同一人 60 秒只算一次」回填历史群发言贡献，命令消息不计、非公会成员不计；默认只预览，`--apply` 才写库，`--until` 可截止到指定时间，用 `bot_meta.guild_chat_backfill_v1` 防重复。**建议先回填、再重启修复版机器人**，避免和重启后的新计数重叠。
- 验证：`npm run build` 通过，全量 **240/240**（新增「不调 setup 也能落库」回归测试）；回填脚本在临时 MySQL 库实测：同一人 60 秒内只算 1 次、命令不计，预览不写库、`--apply` 写库后重跑被标记拦住。

## 2.25.0 (2026-12-08)

- **新增公会介绍**：`/公会 介绍 [文本]`（别名 `/公会 简介`、`/公会 desc`、`/公会 description`）——不带参数看全文（谁都能看），带文本由会长 / 副会长设置（最多 500 字），`清空` / `删除` 删掉。介绍是**长期说明**（宗旨、招募要求等），跟「公告是最新动态」分开存。
- 公会名片与 `/公会 信息` 会带一行介绍摘要（超过 60 字截断并提示 `/公会 介绍` 看全文）；网页后台「公会」详情横幅新增蓝色「📖 公会介绍」区块，与橙色公告块并排展示，深浅主题都适配。
- 数据库：`bot_guilds` 加 `description VARCHAR(1000)`，`GuildRow` 与 `updateGuildSettings` 同步；启动自动补列，老库可跑 `deploy/migrations/007-guild-description.sql`，`schema.sql` 与迁移 004 同步；两个公会接口原样带出新字段，无需改接口。
- 验证：`npm run build` 通过，全量 **239/239**（新增介绍命令测试与接口字段断言）；真库把迁移 007 连跑两次成功，列已建好；无头浏览器实拍浅色面板，介绍块与公告块无重叠溢出。

## 2.24.0 (2026-12-08)

- **公会默认改成审批制**：`/公会 创建 <名字>` 建出来的公会 `join_mode = approve`，别人 `/公会 加入` 先进入待审批列表，由会长 / 副会长 `/公会 同意`；想直接进就 `/公会 模式 自由`。建会回执、用法清单和文档都写明了默认口径。
- 实现：真库 `createGuild` 的 INSERT **显式写 `join_mode='approve'`**，所以即使老库默认值还是 `open` 也立即生效；同时把 `db.ts` 建表默认、`deploy/schema.sql` 与迁移 004 的默认值改成 `approve`，并新增迁移 `006-guild-default-approve.sql` 只调整老库默认值、**不改已有公会**。
- 验证：`npm run build` 通过，全量 **238/238**（新增默认审批测试；原有用例用 `createOpenGuild` 辅助函数显式切到自由模式，保持原有语义）。
- 文档：README 命令表、deploy/README 迁移清单同步；菜单图无需变更（命令名与描述未动）。

## 2.23.2 (2026-12-08)

- **公会里的人名统一改成群昵称，不再显示 OpenID**：公会名片上的会长、成员列表、审批列表、拉人/踢人/转让/任免回执、网页后台公会详情的会长名，优先取 `bot_members.group_name`（群名片），其次取进会时记下的名字，再取最近发言名，都没有就写「某位群友」。
- **修掉根因**：`db.getMember()` 默认按空 `scene` 查询，真库里查不到任何群友，导致旧代码回退显示截断的 OpenID。公会相关的查询现在都指定 `scene='group'`；网页 `/api/guilds` 与 `/api/guild/detail` 同步修正。
- 验证：新增 1 条名字展示测试（群名片优先、无名字不暴露 ID、查昵称必须带 group 场景），HTTP 测试补 `ownerName` 群名片优先与 scene 断言；`npm run build` 通过，全量 **237/237**。真库只读复核：24 个群成员里 16 个有群名片，空 scene 查 0 行、group scene 能取到。

## 2.23.1 (2026-12-08)

- **公会排行名次改成纯数字**：`/公会 列表` 与网页后台公会列表的前三名不再用 🥇🥈🥉，统一显示 `1.` / `2.` / `3.` 等。其他榜单（南瓜币榜、在线榜等）的奖牌样式不变。

## 2.23.0 (2026-12-08)

- **新增独立命令 `/公会菜单`**（别名 `/公会帮助`、`/公会用法`、`/guildmenu`）：解决「已经在公会里时 `/公会` 只发名片、看不到用法」的问题；`/公会 菜单`、`/公会 帮助` 也能进。名片末尾补了一行入口提示。
- 用法清单写全：补齐 `/公会 成员 [页码]`、`/公会 公告 清空`、`/公会 同意|拒绝` 的序号与 @ 两种写法、解散要带「确认」、别名 `/guild` / `/clan` / `/工会` / `/帮会`。
- 菜单图重生成：3 页 **87 条 / 87 条真实命令**（新增「公会菜单」）。
- 验证：新增 1 条菜单命令测试（独立命令 + 子命令入口 + 别名、清单关键字齐全，名片带入口提示），公会 **17/17**、全量 **236/236**；`npm run build` 通过。
- 文档：README 命令表与示例同步。

## 2.22.0 (2026-12-08)

- **网页后台新增「公会」标签页**（`public/index.html`）：四张统计卡（公会数 / 成员数 / 累计贡献 / 公告数）+ 左侧可搜索的公会列表（按贡献排序，奖牌名次、会长、人数、公告摘要、待审批角标），点选后右侧一次看全详情。
- 详情页：公会横幅（会长 / 加入方式 / 建立日期 / 人数 / 当前公告）与四格指标；成员表按贡献排序，身份徽章（👑/🎖）、游戏角色、发言与捐献分拆、贡献进度条、加入日期；公告历史时间线标出 `@全员`；待审批列表。全部走现有 CSS 变量，深浅主题都适配，空数据有中文提示。
- 新增两个**只读**管理接口：`GET /api/guilds?sort=&limit=`（列表 + 统计，带会长名 / 待审批数 / 公告数）与 `GET /api/guild/detail?id=`（成员 + 游戏角色、公告历史、待审批）。沿用 `X-Local-Token` 鉴权，不新增写操作，群里命令该怎么用还怎么用。
- 验证：新增两条 HTTP 接口测试（字段、统计、排序参数、401 / 400 / 404），全量 **235/235**；`npm run build` 通过；用假数据无头浏览器实拍深色 / 浅色两张截图，确认贡献条、时间线、标签与表格无重叠、无溢出。
- 文档：README 后台标签页、API 表、数据表清单同步更新（表数改为 30）。

## 2.21.0 (2026-12-08)

- **公会公告可以 @ 全员，也有历史了**：`/公会 公告 @全员 <文本>`（也认 `@all` / `@公会` / QQ 转出来的 `<@all>`）会用官方 Markdown 标签 `<qqbot-at-user id="..." />` **按当前公会成员名单逐个 @**，不是群「@全体成员」，因此不受「机器人必须是管理员 + 每群每天 1 次」的限制；一次最多 @ 100 人，超出的会在消息里说明。Markdown 没权限或接口失败时自动降级为纯文本公告并提示 @ 未生效，公告本身照常发布、留底。
- **历史公告**：新增 `bot_guild_announcements`（发布人、时间、正文、是否 @ 过全员、所属公会），每次发公告都记一条，名片上的 `notice` 仍只是最新一条；`/公会 公告历史 [页码]` 与 `/公会 历史公告` 可分页翻看（最新在前、每页 5 条，普通成员也能看），`/公会 公告 历史` 同样能进。清空名片公告不会删历史，解散公会时随公会一起清掉。
- 数据库：`src/db.ts` 加 `GuildAnnouncementRow` 与 3 个方法（`addGuildAnnouncement` / `listGuildAnnouncements` / `countGuildAnnouncements`），`NullDatabase` 补空实现，`counts()` 纳入统计；启动自动建表，老库可跑 `deploy/migrations/005-guild-announcements.sql`，`deploy/schema.sql` 同步为 30 张表。
- 菜单图重生成：3 页 **86 条 / 86 条真实命令**，`/公会` 描述补上「公告|公告历史」。
- 测试：新增 4 条公告测试（权限、@ 全员标签、历史分页与清空保留、Markdown 失败降级），公会 16/16、全量 **234/234**；`npm run build` 通过，并在真实 MySQL 8 上跑过迁移 005 与公告写入/倒序分页 SQL，确认字段与别名无误。

## 2.20.0 (2026-12-08)

- **新增公会系统**（`/公会`，别名 `guild` / `clan` / `工会` / `帮会`）：创建、加入、审批、拉人、踢人、副会长、转让、公告、捐献、加入方式切换、解散、成员名单、公会排行，全部在 QQ 群里完成。
- 数据落在机器人自己的 MySQL 三张新表：`bot_guilds`（名字唯一、会长、加入方式）、`bot_guild_members`（一个 QQ 只能在一个公会，`contribution = chat_points + donated_points`）、`bot_guild_requests`（待审批）。启动自动建表，老库可跑 `deploy/migrations/004-guilds.sql`。
- **贡献两个来源**：群发言自动累计（`createGuildActivityPlugin`，同一个人 60 秒只计 1 点、命令不计，攒 15 秒整批写库，避免每条消息一次 UPDATE）+ 用签到积分捐献（`/公会 捐献 N` 走 `spendCheckinPoints`，原子扣分，扣不动就回滚不写贡献）。
- **权限三档**：会长（转让、任命副会长、撤职、解散）、副会长（审批、拉人、踢普通成员、公告、加入方式，上限 3 个）、成员（捐献、退出）；会长不能直接退出、只能转让或解散，解散必须带「确认」。
- 加入方式两选一：`open` 直接进、`approve` 进待审列表，会长/副会长用 `/公会 同意 序号` 或 `/公会 同意 @某人` 处理。
- 所有点名的地方复用 `resolveMemberTarget`，`@某人` 和昵称都能用；成员列表会带出已 `/绑定` 的游戏 ID。
- 菜单图重生成：3 页 **86 条 / 86 条真实命令**（新增「公会 · 社交」分组）。
- 测试：新增 `tests/guild.test.ts`（12 条：建会限制、一人一团、自由/审批加入、审批权限、副会长上限、踢人规则、转让、捐献扣分、退出与解散、成员列表、公会排行、发言贡献节流与批量落库），**230/230**；`npm run build` 与 `--dry-run` 通过；用真实 MySQL 8 跑过全链路自检（建会→加入→升副会长→捐献→发言贡献→审批→公告→转让→排行→解散），确认 DDL 与 SQL 无误。
- 说明：游戏内不显示公会（机器人没有 RCON，写不了服务器）；需要游戏内前缀/权限时得另外装服务端插件。

## 2.19.1 (2026-12-08)

- **榜单排版重做**（`src/features/serverinfo.ts`）：从「靠空格对齐的表格」改成「奖牌徽章 + 分隔线」的卡片式排版，QQ 里不再因为中英混排的字体宽度把列挤歪。
  - 名次用徽章：前三名 🥇🥈🥉，4~10 名 4️⃣-🔟，第 10 名之后退回普通序号（`11.`）。
  - 每行固定 `徽章 玩家 · 数值 · 备注`；基岩角色把平台标记挪到名字后面，写成 `名字（基岩）`，不再在行尾挂一截 `·基岩`。
  - 标题行统一 `emoji 榜单名 · 共 N 人`，下面一根 `──────────────────` 分隔线，页脚同样收在分隔线后；**单页且没截断时不再显示「第 1/1 页」这种废话**。
  - 千分位数字不再 `padStart` 硬顶，避免数字变长把后面的字段推歪。
- **档案与概况同步**：`/玩家` 改为 `标签 + padWidth` 对齐的 8 行信息卡；`/服务器` 的 TPS 后面按 18/15 两个阈值加 🟢🟡🔴 状态点；`/在线` 与 `/玩家列表` 用 `01 ·` 两位数序号，`/玩家列表` 的在线人数从标题括号里拆到单独一行。
- 文案统一：`/阵亡榜` 的「（被玩家 56）」改成「· 被玩家杀 56 次」，`/击杀榜` 改成「· 2,345 杀 · 玩家 120」，`/我的南瓜币` 改成 `名字 · 金额 南瓜币（第 N 名）`；`/玩家` 的皮肤提示统一加 🔎 前缀。
- 修掉 `/玩家` 的「最近」行在超过一周时把日期打印两遍（`2026-12-01 · 2026-12-01 12:01`）。
- 测试：更新 `/南瓜币`、`/在线榜`、`/阵亡榜`、`/击杀榜`、`/玩家列表`、`/在线`、`/服务器`、`/玩家`、`/我的南瓜币` 的排版断言，新增徽章与「单页不显示页脚」断言，**218/218**；`npm run build` 通过，并用真实 Plan 库只读跑过五个榜单与档案确认排版。

## 2.19.0 (2026-12-08)

- **`/玩家` 现在会发皮肤图**：先回文字档案，再补一张正视图 PNG（`src/skin.ts`）。
- 皮肤来源：按 UUID 先查 LittleSkin 的 yggdrasil 会话接口（`QQBOT_SKIN_API`，默认 `https://littleskin.cn`），拿 `textures` 属性里的材质地址，取不到再查 Mojang 官方；结果按 UUID 缓存：命中后 30 分钟内不联网（查不到缓存 10 分钟）；过期只做**校验**，带 `If-None-Match` 问一次 profile，304 或「材质地址（内容哈希）+ 模型」没变就沿用旧纹理和已渲染的图，**只有皮肤真的换了才重新下载、重新渲染**。实测首次 2 个请求 583ms，命中 0 请求 0ms，过期校验 1 个请求 267ms 且输出字节完全一致；所有源网络失败时保留旧缓存，不会被一次超时清掉。
- 渲染完全本地：自带 PNG 解码/编码（仅用内置 zlib），按皮肤标准 UV 把头发/脸、身体、双臂（slim 3px / classic 4px）、双腿贴成正面纸片人，第二层（帽子/外套/袖子/裤子）按 alpha 叠加，外层加一圈描边和脚底阴影；64×32 老皮肤的左手左腿自动镜像。不依赖 mc-heads / crafatar 之类第三方渲染服务（实测这些服务在本机被 403/500）。
- **基岩版说明**：Floodgate 的 `00000000-0000-0000-0009-…` 是虚拟 UUID，皮肤只在玩家客户端，服务端拿不到材质；`/玩家` 对基岩角色只发文字并注明，不发假图。
- 新增 `QQBOT_SKIN_ENABLED`（默认 true）与 `QQBOT_SKIN_API`（默认 LittleSkin）两个环境变量；关掉后 `/玩家` 行为和以前一致。
- 实测：Java 玩家抽样 12 人命中 9 套（LittleSkin 7 / Mojang 2），TODAO_owo 渲染出 168×384、约 2.6KB 的 PNG；纯色合成皮肤逐部位核对位置无误。
- 测试：新增 `tests/skin.test.ts`（PNG 往返、各部位坐标、slim/legacy、叠加层、textures 解析、基岩短路、命中与回退）与 `/玩家` 三条发图断言，**213/213**；`npm run build` 通过。

## 2.18.1 (2026-12-08)

- **在线时长口径改为含挂机**：`/在线榜`、`/玩家`、`/玩家列表` 的累计时长不再扣 AFK，按 `session_end - session_start` 全量统计。
- 之前 `plan.ts` 里四处查询都做了 `- SUM(s.afk_time)`，把挂机时间扣掉了；实测 Plan 的 `plan_sessions.afk_time` 确实存在、单位是毫秒，扣减本身没报错，但口径偏「活跃时长」，与「在线时长」的文案不符。
- 文案同步标注「（含挂机）」：`/在线榜` 标题与说明、`/玩家` 档案的累计行、`/玩家列表` 命令说明；`PlanRankKind` 分页计数与玩家列表统计一起改，避免榜单人数和排序不一致。
- 实测带头：TODAO_owo 含挂机 452.4h / 挂机 152.1h，tiebi666 361.6h / 127.9h；改后榜首按 452.4h 计。
- 测试：更新 `/玩家` 与 `/在线榜` 文案断言，**200/200**；`npm run build` 通过，真实 Plan 库只读查询验证新 SQL 可执行。

## 2.18.0 (2026-12-07)

- **本地台词表改为网页可配**：新增「本地台词」页，可新增、编辑、启停、上下调整优先级、删除与一键恢复内置台词；保存后立即生效，不用重启。
- 规则存进 `bot_settings` 的 runtime JSON（`chat.rules`），不新增数据库表或列；老配置没这个字段会自动用内置台词表。
- 每条规则 = 规则名 + 触发正则 + 多行候选回复 + 启用状态；正则以字符串保存、统一不分大小写，按列表顺序匹配，第一条命中的规则随机回一句。
- 校验：名字不重复且不超 40 字，正则必须能编译，回复 1~20 条每条 300 字以内，最多 100 条；清空后只剩通用兜底回复。没配 AI 或 AI 失败时才用这张表。
- 代码：新增 `src/features/chatrules.ts`（默认值 + 编译 + 缓存），`chat.ts` 的 `ruleReply/chatCorpus` 支持传入运行时规则，`settings.ts` 增加补丁校验；内置台词以当前工作区内容为准。
- 测试：新增台词替换/停用/顺序、存库读回与非法正则/空回复断言，**200/200**；`npm run build` 与后台页面脚本语法检查通过。
- 云端部署：只需替换 `dist/` 与 `public/`，无需新增表或跑迁移。

## 2.17.0 (2026-12-07)

- **自动禁言新增触发关键词**：网页「设置」→「自动禁言」里可填最多 50 个关键词（一行一个或逗号隔开，英文不分大小写），
  消息包含任意一个就按同一套全局秒数禁言；留空则只有原来的连续重复规则。
- `RepeatSettings` 增加 `keywords: string[]`，与重复次数/秒数一起存进 `bot_settings` 的 runtime JSON，
  老配置没这个字段会自动补空数组；网页保存立即生效，不用重启。
- 命中关键词同样强制禁言、优先于 `/防刷` 的 warn/silent，写 `bot_mod_violations` 与 `bot_mutes`（原因带「触发关键词」）；
  命令消息和普通聊天不误伤；处罚后清掉频率与重复计数，避免连罚。
- 测试：新增关键词命中/大小写/命令豁免/开关失效与参数解析断言，**198/198**。
- 设置页截图核对：新增的多行输入框和提示无重叠、无溢出。

## 2.16.0 (2026-12-07)

- **自定义命令支持多个别名**：一条命令填多个别名（逗号/空格/换行，最多 12 个），
  发 `/主名` 或任一 `/别名` 都回同一段内容、共用命中计数；网页列表以小标签展示别名，编辑时回填。
- `bot_custom_commands` 新增 `aliases` 列（逗号分隔），启动自动补列；云端增量文件
  `deploy/migrations/003-custom-command-aliases.sql`（幂等），`schema.sql` 同步。
- 校验：别名同样禁止占用内置命令/别名，也不能跟其它自定义命令的主名或别名撞车；
  编辑时跳过自己，主名与别名相同/重复会自动去掉；按别名也能筛选。
- 测试：新增别名命中、共用计数、内置命令优先级与 API 冲突/去重/筛选断言，**197/197**。
- 迁移 SQL 在临时库按「旧 schema + 002 + 003 ×2」和「新 schema」两条路径验证通过；
  临时库已清理，未碰真实库。

## 2.15.0 (2026-12-07)

- **自定义命令**：网页「自定义命令」页填命令名 + 回复内容，群里发 `/命令名` 就回。
  支持全局/仅本群、编辑、启停、删除、按词筛选；名字 2~32 字，不能占用已有命令（含别名）或重复。
- 实现：`src/features/customcommands.ts` 插件排在命令路由**之前**，但只接管 `router.allNames()` 里没有的名字，
  内置命令永远优先；`db.ts` 新增 `bot_custom_commands` 表与 CRUD（`name` 全局唯一）；
  `http.ts` 新增 `/api/custom-commands` 五个接口，改动立即 `invalidateCustomCommands()` 清缓存。
- **云端增量迁移文件**：`deploy/migrations/002-custom-commands.sql`（只建一张新表，`IF NOT EXISTS`，重复执行安全）；
  `deploy/schema.sql` 同步加上，表数 25 → 26。程序启动时也会自动建表，一般不用手工跑。
- 自定义命令不进静态菜单图，`/help` 也只列内置命令（网页提示里已写明）。
- 测试：新增 `tests/customcommands.test.ts`（插件优先级/范围/停用 + API CRUD/占用校验/鉴权），**197/197**。
- 迁移 SQL 在临时库执行两次验证幂等；无头浏览器实际打开新页面核对过 7 列表格无重叠溢出。

## 2.14.0 (2026-12-07)

- **网页后台新增「固定回复」页**：关键词自动回复词条可以全程可视化配置，不用再敲 `/词条加 关键词|回复|匹配方式`。
  - 每条可设：触发词、回复内容（支持多行）、匹配方式（包含 / 完全相同 / 开头 / 正则）、生效范围（全局 / 仅本群，需填群 OpenID）。
  - 支持新增、编辑、启停、删除、按触发词/回复内容筛选、按范围筛选；列表显示命中次数。
- 后端：`db.ts` 新增 `updateKeyword()`（只改传进来的字段）；`http.ts` 新增 `/api/keywords` 五个接口，
  校验触发词/回复非空与长度、匹配方式枚举、正则可编译、本群词条必须有群 OpenID；
  改完调用 `invalidateKeywords()` 立即清机器人侧缓存，不等 10 秒自然过期。
- 测试：新增 `tests/keywords.test.ts`（CRUD + 参数校验 + 筛选 + 401 鉴权），**195/195**。
- 无头浏览器实际打开新页面核对过：表单与 8 列词条表格无重叠、无溢出，示例数据完整显示。

## 2.13.0 (2026-12-07)

- **连续重复刷屏自动禁言**：同一人连发 **5 条完全相同内容**（相邻间隔 30 秒内）→ 禁言 **300 秒（5 分钟）**。
  全局规则，优先于 `/防刷` 里的 `warn` / `silent`；命中后重新计数，不会连罚。写违规记录 + `bot_mutes` 审计。
- **网页「设置」页新增「连续重复刷屏」区块**：开关、重复次数（2~50）、禁言秒数（1~2592000），保存即生效不用重启。
  `settings.ts` 的 `RuntimeSettings` 加 `repeat` 块（默认 5 次 / 300 秒），`applySettingsPatch` 做范围校验，
  存进 `bot_settings` 的同一条 JSON；旧配置没这个块会自动补默认值。
- `moderation.ts` 读 `bot.settings.get().repeat`，bot 没挂 settings（外部插件 / 老测试）时优雅降级为不启用新规则。
- 测试：新增 2 条（网页参数默认值与越界拒绝；连续 5 次触发禁言 300 秒、关掉后不触发），**194/194**。

## 2.12.0 (2026-12-07)

- **新增三个 Plan 排行榜**（每页 10 人、最多前 50 名，和 `/南瓜币` 同一套翻页规则）：
  - `/在线榜`（`/时长榜`、`/在线时长`）—— 累计在线时长，已扣 AFK；在线中的会话按当前时间实时结算，附登录次数。
  - `/阵亡榜`（`/死亡榜`）—— 阵亡次数，括号里是被玩家击杀的次数。
  - `/击杀榜`（`/击杀排行`）—— 玩家击杀 + 怪物击杀的总和，括号里是其中的玩家击杀。
- `src/plan.ts`：`PlanLookup` 新增 `topPlaytime` / `topDeaths` / `topKills` / `rankCount(kind)`，
  统一返回 `PlanRankRow { value, extra }`；`NullPlanReader` 同步空实现。
  SQL 全部聚合 `plan_sessions`，PvP 数字从 `plan_kills` 按 killer/victim 统计。
- `/玩家` 的累计在线时长改成同一口径：`session_end` 为空（正在玩）时按当前时间补，档案和排行榜不再对不上。
- **新增 `/玩家列表`**（`/列表`、`/名单`、`/全部玩家`）—— 服务器玩家名单，按「在服 > 最近上线」倒序，
  每行带最近在线时间与累计时长，每页 15 人、最多前 150 名。`plan.ts` 新增 `listPlayers()` / `playerCount()`，
  用 `LEFT JOIN plan_sessions` 让人只有注册记录、从没进过服的也留在名单里；`online` 判空时加了 `s.user_id IS NOT NULL`，
  否则 LEFT JOIN 出来的空行会被当成「在线」（真实库验出过：323 个玩家全标在线）。
- 菜单第 2 页「服务器数据（Plan）」共 9 条；第 3 页新增「AI · 对话」（`/ai`、`/ai清空`）。
  去掉 `HIDDEN` 白名单后 **85 条上菜单 / 85 条真实命令，零遗漏**，仍 3 页。
- 菜单描述里带**常用别名**（`gen-menu.cjs` 新增 `aliasHint()`）：中文别名优先、英文只挑 ≤6 字母的短的，
  最多 1 中文 + 1 英文，超长就只留一个；如「我的南瓜币余额（/余额）」「玩家档案（/查玩家 /player）」。
  别名用 `.alias` 样式单独上色；描述长度按别名占用动态缩，最长仍 26 字。
- 顺手修了三处别名互相覆盖（router 的别名和后注册命令同 key 时后者赢，先注册的入口就哑了）：
  - `一言` 的 `quote` 抢掉了 `/引用`（`/引用` 还有 name 兜底，但 `/quote` 变成说话）→ 改成 `hitokoto`。
  - `解析` 的 `card` 抢掉了 `/卡片` → 改成 `parse`，`/card` 回到发卡片。
  - `search` 的 `搜索` 与独立命令「搜索」（网页搜索）同名 → 去掉，本地搜索用 `/search`、`/查`，网页搜索用 `/搜索`。
- 测试：`tests/serverinfo.test.ts` 新增 6 条（三个榜的格式与翻页 offset、空榜提示、玩家列表的在线标记与翻页），**192/192**。
- 真实库验证：在线榜首 `.Player60748935` 14.40 天 / 851 次登录；阵亡榜首 `JPZS9527` 737 次；
  击杀榜首 `j4rvx` 391.7 万（几乎都是怪物）。三张榜有数据的玩家分别为 276 / 289 / 228；
  玩家列表 323 人，第 1 页按最近在线排到 `JPZS9527`（12-06 23:52）。

## 2.11.0 (2026-12-04)

- **新增数据库同步导出 `scripts/sync-db.mjs`**（`npm run db:sync`）：把本地库导成幂等 SQL 带到云端，
  不依赖 mysqldump，Windows / Linux 都能直接跑。
  - 默认最近 2 天增量，`--since` / `--days` / `--full` 控制范围，`--tables` / `--exclude` 选表。
  - 每条都是 `INSERT ... ON DUPLICATE KEY UPDATE`，**重复导入不报错、不重复**。
  - 流水表按时间列增量；禁言/定时/订阅/常用目标/`bot_meta` 等会被就地改的小表全量，
    撤回、改设置、迁移标记都能带到云端。
  - `--from` / `--to` 支持 `local`、`cloud`、任意 env 文件，**可切源库也可切目标库**；
    `cloud` 读 `.env.cloud`（优先 `QQBOT_SYNC_DB_*`，也认 `QQBOT_DB_*`）。
  - `--to cloud --apply` 直接写云端，写前比对表/列，缺表缺列直接报错并列出，不会导一半失败。
  - 输出 `deploy/sync/qqbot-sync-<时间>.sql`，头部写明源库、目标库、时间范围、每表条数；
    `deploy/sync/` 已加 `.gitignore`（文件含 openid 与聊天内容）。
- 修 `deploy/schema.sql` 与线上库结构不一致：补 `bot_mutes.auto_renew` / `renew_until`
  （当前不做自动续期，仅保留列），否则新库按 schema 建表后导入同步文件会报 Unknown column。
  `src/db.ts` 建表语句同步补齐。
- 实测：本地库 15 张表 / 2721 行导出 390 KB，导入临时库后逐表行数一致，
  关键表（群友/签到/禁言/AI 日志/设置）逐行内容一致，连续导入两次行数不变。
- **云端部署支持 Caddy**：`deploy.sh --caddy <域名>`（或 `deploy.env` 的 `CADDY_DOMAIN`）
  自动写 `/etc/caddy/qqbot.caddy`、在 `/etc/caddy/Caddyfile` 末尾追加 `import`（幂等、先备份）、
  `caddy validate` 通过后 `systemctl reload caddy`；没装 Caddy 就只打印配置不硬装。
  新增 `deploy/Caddyfile.example`，含 Webhook 走 8080 的分流写法。
- `package-deploy.sh --with-data` 改用 `sync-db` 导业务表（排除流水与含密钥的 `bot_settings`），
  `deploy/data.sql` 变成幂等文件，重复部署不会再因主键冲突报错。

## 2.10.0 (2026-12-04)

- **接入 Plan 只读库，新增服务器玩家数据查询**（不碰服务器进程、不写 Plan 表，只读 `QQBOT_PLAN_DB`）：
  - `/南瓜币 [页码]`（`/富豪榜`、`/金币榜`）—— 南瓜币排行榜，每页 10 人、最多前 50 名，基岩玩家标 `·基岩`。
  - `/我的南瓜币`（`/余额`）—— 先按 `mc_bindings` 找到绑定的游戏 ID，再查余额与全服排名。
  - `/玩家 <游戏ID>`（`/查玩家`、`/玩家信息`）—— 档案：余额+排名、平台/OP/封禁、累计在线（已扣 AFK）、登录次数、最近在线、
    怪物/玩家击杀、阵亡（含被玩家击杀）、近 20 次采样平均延迟、首次加入时间。支持中文昵称与基岩名去点模糊匹配。
  - `/在线`（`/谁在线`）—— 当前在服玩家、已在线时长、实时延迟。
  - `/服务器`（`/服况`、`/tps`）—— TPS / MSPT / CPU / 内存 / 实体 / 区块 / 玩家数 / 今日活跃 / 本周新增。
- `src/plan.ts`：`PlanLookup` 扩到 6 个方法（`topBalances` / `balanceCount` / `profile` / `onlinePlayers` / `summary`），
  新增类型 `PlanBalance` / `PlanProfile` / `PlanOnlinePlayer` / `PlanSummary`；`NullPlanReader` 同步空实现。
  余额统一用 `ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY x DESC)` 取每个玩家最新采样，避免同玩家多条重复。
- 新增 `src/features/serverinfo.ts`：命令实现 + 格式化（千分位、时长 `8 天 1 小时`、相对时间 `3 天前`）。
  Plan 未启用（`NullPlanReader`）时明确提示原因，不再是「查不到」。
- 注册进 `registry.ts`（机器人/网页控制台/CLI 共用），菜单第 2 页新增「服务器数据（Plan）」分组，**79 条上菜单 / 81 条真实命令**。
- 测试：新增 `tests/serverinfo.test.ts` 9 条（格式化、榜单翻页 offset、无数据、档案字段、找不到人、在线空/有数据、
  服务器概况、我的南瓜币未绑定/已绑定、Plan 未启用提示），**186/186**。
- 真实库验证（plan 库 200 玩家 / 1.6 万会话 / 1.9 万条经济采样）：排行榜 96 人有正余额，第一名 `tiebi` 97,290；
  `PumpkinVegetable` 15,869.88 排第 4、累计在线 8 天 1 小时、628 次登录、平均延迟 49ms。

## 2.9.2 (2026-12-04)

- **修：AI 自动回复会接群里的命令**。`bot_ai_logs` 里的实证：`auto | "<@A9CD…> /签到" | ok=1`。
  原因是自动回复只判断 `content.startsWith('/')`，但群里习惯写成 `@机器人 /签到`，原文以 `<@` 开头，
  于是命令由 router 回一次、AI 又跟着回一段。现在两种情况都拦。
- 把 `shouldIgnore()` / `normalizeText()` 从 `features/chat.ts` 抽到 `src/text.ts`，闲聊插件与 AI 自动回复**共用同一套判断**
  （chat 仍 re-export，测试引用不变），顺带修掉另外几类被 AI 接走的噪音：
  - `@机器人 /签到`、`<@机器人>\r\n/list` —— 剥掉 @ 后是命令；
  - 纯 `<@某人>` 无正文 —— 等于空消息；
  - `🖥 某人 进入/退出 南瓜生存服` —— 服务器播报（此前被 AI 当作聊天回）；
  - `[卡片消息] 小程序 …` —— 群友分享的小程序卡片，不再被 AI 解读（要解析请用 `/解析`）。
- 测试：新增 `tests/aiReply.test.ts` 3 条（@+命令不回、普通聊天仍回、关掉自动回复一律不回），`chat.test.ts` 补 4 条忽略用例。**177/177**。

## 2.9.1 (2026-12-04)

- **菜单图重新生成，并清理过期分页**：2.8.2 / 2.9.0 新增的 `撤回列表`、`解析` 之前没进菜单，生成器校验直接报
  「以下命令没进菜单：撤回列表」，现已补进「消息 · 富媒体」组，**共 76 条真实命令 / 3 页**。
- `scripts/gen-menu.cjs`：
  - 生成后自动删除多出来的旧分页（`public/menu-N.png`、`scripts/menu-N.html`），页数变少时不会留下过期菜单。
  - `shortDesc()` 超长描述改为在空格 / 斜杠 / 逗号处断开并加 `…`，不再出现「支持 1s /」这种切一半的说明。
- `src/commands.ts`：`/menu` 的页数不再硬编码 3，新增 `menuPageCount()` 扫描 `public/menu*.png` 取最大页码，
  命令说明里的「共 N 页」与实际图片自动一致，以后加页不用改代码。
- README：命令数同步为 76，补充「生成脚本会清掉过期分页图」的说明。
- **AI 相关命令不再上群菜单图**：`ai`、`ai清空` 收进生成器的 `HIDDEN` 集合，菜单第 3 页标题与分组去掉「AI」字样
  （「群管 · 工具 · AI」→「群管 · 工具」，「工具 · 词库 · AI」→「工具 · 词库」）。命令本身保留，仍可正常使用、`/help` 里仍列出。
  现在 **74 条上菜单 / 76 条真实命令**，生成日志会标明哪些命令没上菜单。

## 2.9.0 (2026-12-04)

- **新增小程序卡片解析 `/解析`**：QQ 官方把群里的小程序分享渲染成一段多行文本塞进 `content`，形如
  `[卡片消息] 小程序 / 摘要: [QQ小程序]… / title: … / preview: … / source: 哔哩哔哩`。
  - 新增 `src/features/cards.ts`：`parseCardContent()` 解析出 `title / summary / preview / source`，
    中文键（摘要、标题、来源、封面）也认；`isBilibiliCard()` 识别 B 站来源。
  - 卡片消息到达时由 `createCardPlugin()` 在内存里留一份（按 `ext.msg_idx` 与 msgId 双索引，最多 30 条），
    引用那条卡片发 `/解析` 就能找回原文；不消费消息、不自动回复，避免群里吵。
  - `searchBilibiliVideo()` 按标题搜 B 站（`search/type`，无需 cookie），清洗 `<em>` 高亮与 HTML 实体，
    `titleScore()` 做标题相似度（完全一致 / 包含 / 二元组重合），不匹配时明确写「没找到完全对得上的」。
  - 输出：卡片标题 + 来源 + 最多 3 条视频（标题 · UP 主 · 播放量 · 时长 + BV 链接）。
  - 官方卡片**不带跳转链接**（`preview` 只是 QQ 转存的封面），所以只能按标题反查，这点在回复里注明。
- 命令注册进 `registry.ts`（机器人/网页控制台/CLI 共用）与菜单脚本，README 命令表同步。
- 测试：新增 `tests/cards.test.ts` 7 条（真实卡片文本解析、非 B 站不误判、相似度与播放量格式化、
  引用解析、非 B 站只回解析、无参数提示、按标题直搜），**172/172** 通过。

## 2.8.3 (2026-12-04)

- **修 `/禁言 36500d` 失败（50105002）**：QQ 官方文档写死「最大禁言时长为 30 天」，2.8.1 把本地上限放到 100 年只是让请求真的发出去、然后被官方拒。
  - `MAX_MUTE_SECONDS` 改回 `30 天`（2592000 秒），`parseMuteDuration('31d')` 以上直接判非法，**本地就拦下**，不再浪费一次接口调用。
  - 文案统一：`/禁言` 越界提示、`/防刷` 秒数区间、网页档案抽屉、网页接口 400 响应都写明「QQ 官方单次最长 30 天」。
  - 新增 `describeMuteError()`：把 `50105002`（超时长/对方是群主或管理员/机器人非管理员）、`11243`、`40062003` 翻成中文原因，不再是裸错误码。
  - `ApiError` 的日志与消息带上官方返回的 `message/msg/error` 原文，方便排查。
- 测试：`31d / 100d / 36500d` 改为断言非法；新增「36500d 在本地被拦、不打接口」；`clampMuteSeconds` 夹到 30 天。**165/165**。
- 实测：库里成功记录最大 600 秒，10m 正常；36500d 请求被官方 50105002 拒，本地已前置拦截。

## 2.8.2 (2026-12-04)

- **`/撤回` 不用再填消息 ID**：官方 `message_id` 不会显示在 QQ 客户端里，原来 `/撤回 <消息ID>` 实际上没法用。
  - 机器人所有发送都走 `sendTo()`，成功后在内存里留底最近 200 条（消息 ID、`ref_idx`、会话、摘要、时间）。
  - `/撤回`（不带参数）= 撤回本会话最近一条；`/撤回 2` = 撤倒数第 2 条；`/撤回 <消息ID>` 仍兼容。
  - **引用**机器人某条消息再发 `/撤回`，按 `ref_idx` 精确撤回被引用的那条。
  - 新增 `/撤回列表`（`/撤回记录`）：列出本会话最近 10 条机器人消息（时间 + 摘要 + 序号）。
  - 撤回成功后从留底里移除，避免重复撤；`GROUP_ADD_ROBOT` 欢迎语也改走 `sendTo()`，同样可撤。
- 留底只在内存，进程重启清空；撤回窗口仍受官方限制（一般 2 分钟），超时原样返回 QQ 的报错。
- 测试：新增 `tests/recall.test.ts` 7 条（留底顺序、无参撤回、序号撤回、越界、引用撤回、列表、按 ID 撤回），**165/165** 通过。
- README 命令表与撤回说明同步。

## 2.8.1 (2026-12-04)

- **禁言时长随便填**：最短 1 秒（`1s`），最长 100 年，不再卡 10 秒下限和 30 天上限。
  - `MIN_MUTE_SECONDS` 10 → 1；`MAX_MUTE_SECONDS` 30 天 → 36500 天（只防手滑填天文数字）。
  - `/禁言 @群友 1s`、`/禁言 昵称 100d` 都能提交，回复里照实显示「1 秒」「100 天」。
  - 防刷屏的 `/防刷 … [禁言秒]` 同步放宽到 1 秒 ~ 100 年（原来 10 秒 ~ 30 天），自动禁言走同一个 `clampMuteSeconds()`。
- **群主 / 管理员也能禁言**：去掉「对方是机器人管理员，不能禁言」的本地拦截，只保留「不能禁言自己」；
  接口失败时把 QQ 的原始报错原样带出来，并注明「能否禁言群主/管理员由 QQ 群权限决定」。
- 网页后台群友档案的禁言时长从固定下拉（10 分钟…30 天）改成输入框，默认 `10m`，
  支持 `1s / 30s / 10m / 2h / 1d / 15d / 30d` 和中文写法 `10分钟 / 2小时 / 7天`；留空默认 10 分钟。
- 测试：时长解析补 `1s / 31d / 100d / 365d / 0s` 用例，新增 `clampMuteSeconds` 夹取用例、
  「1 秒与 100 天都能提交」「管理员可以尝试禁言」用例；**158/158** 通过。
- 验证：`tsc` 0；无头 Edge 实测档案抽屉输入框与提示正常；README 同步（命令表、后台说明）。

## 2.8.0 (2026-12-04)

- **群昵称（群名片）和 QQ 名字不再混成一个**：以前群友表只有一个 `name`，群里取群名片、私聊取 QQ 名字，两个值互相覆盖，
  结果同一个人「群里叫 PumpkinVegetable、私聊叫狂笑南瓜切蔬菜」被记成一次改名。现在两套名字分列存。
  - `bot_members` 新增 `group_name`（群名片）、`c2c_name`（QQ 名字）、`last_group_openid`（最近在哪个群说话），老库启动自动补列。
  - `upsertMember()` 只在**同一场景内**比名字：群名片只跟群名片比、QQ 名字只跟 QQ 名字比；换群时群名片不同也不算改名。
    首次见到某个人只有 QQ 名字时不再凭空生成一条「群名片 → QQ 名字」的假改名。
  - 新增纯函数 `renameInScene()` 负责这套判定，`tests/memberNames.test.ts` 补一条用例覆盖群名片/QQ 名字互切、真改名、换群、首次见面。
  - 一次性迁移（`bot_meta.member_name_split` 幂等）：从 `bot_messages` 和 `bot_checkins` 回填两套名字，并删掉旧逻辑误记的
    「群名片 → QQ 名字 / QQ 名字 → 群名片」记录。实测清掉 1 条误记。
  - 群友档案抽屉新增「名字」区块，分别显示**群名片**（群里显示的名字）和 **QQ 名字**（私聊显示的名字）；
    「改名记录」改为「名称变更」，每条标明是群名片还是 QQ 名字变了。
  - 群友列表按行内场景取名字（群聊行显示群名片），另一个名字作为小标签附在后面；抽屉标题同样按场景取名字。
  - `/禁言` 等按名字找人的命令现在三列都认（群名片、QQ 名字、最近用的名字），命中后优先返回群名片。
  - `GET /api/members`、`GET /api/member/detail` 返回 `groupName` / `c2cName`；CSV 导出表头改为「群昵称, QQ名字, 场景, ...」。
- `tests/memberProfile.test.ts` 的成员对象与 CSV 断言同步更新。
- 验证：`tsc` 0；测试 **156/156**；真实库跑迁移与幂等复跑通过；真实库模拟「私聊→群聊→群名片改名→再私聊→换群」五步，
  只在群名片真改名时留 1 条记录；无头 Edge 实测群友档案抽屉名字区块与名称变更提示正常，无 JS 异常。

## 2.7.0 (2026-12-04)

- **AI 回复也留档了**：每次真正调用大模型都写一条 `bot_ai_logs`，成功失败都记。
  - 字段：场景、群/人、群友昵称、来源（`chat` 闲聊 / `ai` `/ai` 命令 / `auto` 普通消息自动回复）、模型、问题、回复、是否成功、错误理由、耗时。
  - 失败（接口 4xx/5xx、超时、Key 无效）也落库，`answer` 留空、`error` 存接口原文，方便查「为什么没回」；写流水本身失败只 warn，不影响对话。
  - 对话上下文仍存 `bot_ai_sessions`，两者分开：`/ai清空` 只清记忆，不动流水。
- 新增表 `bot_ai_logs`（`deploy/schema.sql` 已同步，共 25 张表，启动自动建）。
- 新增 `db.insertAiLog()` / `queryAiLogs()` / `getAiLogs()` / `clearAiLogs()`；`queryAiLogs` 支持按群友（昵称模糊或 OpenID 精确）、关键词（问题/回复/昵称）、来源、场景、成功与否、时间范围筛选与分页。
- 新增接口 `GET /api/ai/logs`、`POST /api/ai/logs/clear`（可传 `before` 只删某时间之前的）。
- 网页后台新增「AI 对话」页：表格显示时间/群友/来源/模型/耗时/问题/回复，失败行标红；点行展开完整问答，支持关键词、群友、来源、结果、时间筛选与翻页，可一键清空。
- `askWithHistory()` 新增 `meta` 参数（场景/群/昵称/来源），`/ai`、自动回复、闲聊三处分别标注来源。
- 新增 `tests/aiLogs.test.ts`（5 条）：成功落库字段完整、失败落库 ok=0 且不写记忆、流水写库失败不影响回答、`/ai` 来源标记、接口筛选与清空。
- 验证：`tsc` 0；测试 **155/155**；真实库建表 + 写入 + 各维度查询 + 清理通过；无头 Edge 实测页面筛选、点行看详情、清空闭环，无 JS 异常。

## 2.6.0 (2026-12-04)

- **要指定群友的命令不再需要 OpenID**：统一支持 `@他` / 昵称 / OpenID 三种写法，昵称重复会提示改用 @，不会随便挑一个。
  - 新增 `src/target.ts`：`resolveMemberTarget()`（@ / 昵称 / OpenID / 我 / 本群）、`resolveSceneTarget()`（`c2c @某人`、`group 本群`、缺省当前会话）、`displayMember()`（有昵称用昵称，没有才显示短 ID）。
  - `/禁言`、`/解禁` 的解析搬进 `src/target.ts`（`mute.ts` 保留薄包装与旧的导出名），规则与其它命令保持一致。
  - `/审批` 支持 `/审批 @群友 approve|decline`，也认昵称与 OpenID；回复用昵称，不再切 OpenID 前 8 位。
  - `/代绑`、`/强制解绑`、`/名额` 支持昵称；只写 `/名额` 时查自己；`/名额`、`/绑定列表` 的输出改为显示昵称。
  - `/say` 重做：`/say 内容` 发当前会话、`/say @某人 内容` 私聊他、`/say group 本群 内容`、`/say group <群OpenID> 内容`。
  - `/提醒` 重做：`/提醒 @某人 2026-12-04T10:00 内容` 私聊提醒、`/提醒 group 本群 ...`、不写目标即当前会话；时间支持 `T` 或空格分隔，先定位时间再拆目标与内容，避免昵称和时间抢位置。
  - `/入群申请` 只显示「昵称 + 申请ID」，`/群成员` 只列昵称，两者的回复里都不再出现 OpenID。
- 新增 `tests/target.test.ts`（12 条）：@/OpenID/昵称解析、@机器人跳过、重名与找不到的提示、我/本群、`resolveSceneTarget` 各写法，以及 `/审批`、`/say`、`/提醒`、`/禁言` 的端到端。
- 验证：`tsc` 0；测试 **150/150**。

## 2.5.0 (2026-12-04)

- **命令可以在网页后台或 CMD 窗口执行**，不用进 QQ 群。
  - 网页「命令列表」页改为「命令控制台 + 全部命令」：选群聊/私聊、填目标 OpenID（自动带出「发消息」里保存的常用目标），输入 `/命令` 回车或点「执行」，回复直接显示在页面输出框，**不会发到群里**；支持 ↑/↓ 翻历史、一键清空。
  - 新增命令行工具 `src/cli.ts`：`npm run cmd -- "/签到" --to <群OpenID>`，支持 `--scene c2c`、`--as`、`--name`、`--json`；不带命令进交互模式，也能用管道批量执行（`echo /ping | npm run cmd`）。构建后可用 `npm run cmd:prod` 跑 `dist/cli.js`。
- 新增 `src/registry.ts` 的 `registerAllCommands()`：机器人、网页控制台、CLI 共用一份命令注册，避免三处不一致。
- 新增 `src/console.ts`：`runConsoleCommand()` 用原型链复制一个 bot，只把「被动回复」截流到本地（文本/Markdown 都能还原），`sendTo` 保持真实，所以 `/say`、`/发图` 仍会真的发出去；本地执行一律按管理员处理（网页有 Token、CMD 有本机权限），执行者记为 `console`。
- 新增接口 `POST /api/command`（body `input` / `scene` / `targetOpenid`），返回 `{ok,handled,output,error,hint}`；不给目标时自动取该场景的常用目标。
- 新增 `tests/console.test.ts`（6 条）：回复截流、管理员命令、按钮/Markdown 降级为文字、主动发送仍真发、非命令/空命令/未知命令提示、群聊必须给目标。
- 验证：`tsc` 0；测试 **138/138**；CLI 实测 `/ping` → `pong`、未知命令退出码 1、管道批量执行正常；无头 Edge 实测控制台：目标自动填充、`/help` 输出完整命令表、回车执行 `/ping` → pong、无 JS 异常。
- 注意：Git Bash 会把 `/ping` 当路径改写，需 `MSYS_NO_PATHCONV=1`；CMD 无此问题（README 已注明）。

## 2.4.0 (2026-12-04)

- **禁言功能重做**：原来的 `/禁言 <成员OpenID> [秒数]` 要手填 OpenID，而界面刻意不显示 OpenID，等于没法用。
  - `/禁言 @群友 10m 刷屏`：支持 @ 提及、昵称、OpenID 三种目标；昵称重名时会要求改用 @。
  - 时长支持 `30s` / `10m` / `2h` / `1d`（也认 `30秒`/`10分钟`/`2小时`/`1天`），不写默认 10 分钟，范围 10 秒 ~ 30 天。
  - `/解禁 @群友`、`/解禁 全部`、`/禁言列表`（含剩余时间/原因）、`/禁言记录`（最近 20 条审计）。
  - 不允许禁言自己、机器人管理员；接口失败时提示「机器人需是群管理员，且不能禁言群主/其他管理员」。
- 新增表 `bot_mutes`：群、成员、时长、原因、操作人、到期时间、是否已撤销；禁言/解禁都落审计记录，`deploy/schema.sql` 同步。
- **网页后台也能禁言**：「群友档案」页底部新增「当前禁言」卡片（显示剩余时间/原因，可直接解禁）；点开任意群友的详情抽屉可选时长（10 分钟 ~ 30 天）、填原因后禁言或解禁。
- 新增接口 `GET /api/mutes`、`POST /api/mutes/mute`、`POST /api/mutes/unmute`；`/api/member/detail` 额外返回 `mute` 与 `groupOpenid`，前端据此展示禁言状态。
- 防刷屏自动禁言也会写入 `bot_mutes`（操作人记为「防刷屏」），`/禁言列表` 与网页后台不会漏掉系统禁言。
- 新增 `tests/mute.test.ts`（12 条）：时长解析/格式化、@ 跳过机器人、目标解析（文本 @/OpenID/昵称/重名）、禁言写库与接口参数、自己/管理员保护、时长越界、单个/全部解禁、列表与记录、私聊禁用。
- 验证：`tsc` 0；测试 **132/132**；真实库建表 + 写入/查询/过期过滤/撤销/历史/清理；无头 Edge 实测：当前禁言为空 → 抽屉禁言 1 小时 → 卡片出现「阿鱼 · 剩余 59 分钟 · 刷屏」→ 列表解禁 → 卡片回到空，无 JS 异常。

## 2.3.5 (2026-12-04)

- **网页后台「设置」页可以直接改玩法参数**，保存即生效、不用重启，也不用编辑 `.env`：
  - 群聊闲聊：接话开关、机器人名字、随机接话概率（%）、同群冷却（秒）、同人冷却（秒）、是否用大模型、人设提示词。
  - 小游戏：抽卡消耗积分、每人每天抽卡次数、每人每天钓鱼次数。
- 新增 `src/settings.ts`：`SettingsStore` 启动时用 `bot_settings.runtime`（JSON）覆盖 `.env` / 代码默认值，运行中读写同一份内存值，所以插件下一次处理消息就用新参数。
  - 只会读取已知字段；非法值（概率 >1、次数越界、名字为空等）**整批拒绝**并返回 400 + 逐条中文提示，不会写一半。
  - 库里是坏 JSON 或脏数据时退回 `.env` 默认值并 warn，不会带着脏参数跑；「恢复 .env 默认」按钮可一键还原。
  - 数据库未启用（`QQBOT_DB_ENABLED=false`）时页面明确提示「只在本次运行生效」。
- `games.ts` 改为按运行时参数判断：`gachaRemaining` / `fishRemaining` 增加可选 `limit` 参数（默认仍是代码常量），`/钓鱼`、`/抽卡`、`/我的战绩` 的提示文案同步用当前值，改完次数上限立刻反映在回复里。
- `chat.ts` 不再在注册时快照 `config.chat`，改为每条消息读 `bot.settings.get().chat`；`/config chat off` 的群级开关逻辑不变。
- **大模型接入也能在网页「设置」页改**：启用开关、自动回复、接口地址（OpenAI 兼容）、模型、上下文轮数、超时、系统提示词，保存即生效。
  - `RuntimeSettings` 增加 `ai` 段，`chatCompletion()` / `askWithHistory()` 改成吃 `{ ai }`（Config 结构兼容），`/ai`、AI 自动回复、闲聊的 AI 分支全部读 `bot.settings.get().ai`，不再在启动时快照 `config.ai`。
  - **API Key 只写不改**：`GET/POST /api/settings` 一律不回明文，只回 `apiKeySet` + `apiKeyHint`（如 `sk-****3456`）；留空表示保持原值，清空必须 `clearApiKey: true`；后端内存里仍是真 Key。
  - 校验：地址必须 http(s)、超时 1~120s、上下文 0~50 轮、模型名非空；**启用 AI 但没 Key 直接拒绝保存**，避免开了开关却所有回复失败。
  - 新增 `POST /api/settings/ai/test`：用当前已保存的配置发一条最小请求，页面「测试连接」按钮先保存再调用，成功回显模型原话、失败回显接口错误。
  - `/ai` 未启用/未配 Key 的提示改为指向网页「设置」页；闲聊的「用大模型回复」与 AI 总开关仍互相独立。
- 新增表 `bot_settings`（`k` / `v` / `updated_at`），启动自动建表；`deploy/schema.sql` 同步。
- 新增接口 `GET /api/settings`、`POST /api/settings`、`POST /api/settings/reset`。
- 新增 `tests/settings.test.ts`（11 条）：默认值来源、部分更新、非法值整批拒绝、落库后重启读回、坏 JSON 降级、恢复默认、改完参数抽卡立刻按新成本/次数走、接口读写与 400、AI 密钥只写不改与 `clearApiKey`、AI 非法配置整批拒绝、Key 掩码。
- 验证：`tsc` 0；测试 120/120；真实库验证 `bot_settings` 自动建表、写入/读回/恢复默认；无头 Edge 实测「设置」页：初始显示 `.env` 默认值 → 改为阿鱼/12.5%/25 分/4 次/6 次 → 服务端读回一致；再接本地假模型服务点「测试连接」，成功回显「在的」，接口响应不含明文 Key，无 JS 异常。

## 2.3.4 (2026-12-04)

- **新增群聊闲聊**：机器人不再只回命令，普通聊天也能接话。触发优先级：被 @ > 叫名字（`QQBOT_CHAT_NICKNAME`，默认「大肥鱼」，另认「本鱼」「鱼鱼」）> 按概率随机接话（`QQBOT_CHAT_RATE`，默认 0.08）。
  - 频率控制：同一群两次随机接话至少隔 `QQBOT_CHAT_COOLDOWN`（默认 60 秒），同一人两次被回至少隔 `QQBOT_CHAT_USER_COOLDOWN`（默认 180 秒）；被 @ 和叫名字不受群级冷却限制。
  - 不接的消息：命令（前缀开头，含「@机器人 /抽卡」这种剥掉 @ 后仍是命令的）、`.list` 控制台指令、`🖥 …进入/退出…服` 系统播报、纯附件（无文字）、超过 300 字长文。
  - **只认官方 `mentions[].is_you` 与「@机器人专用事件」判断 @**：全量群消息里 @ 别人也是 `<@群友openid>` 文本，按文本判断会到处乱插嘴（真实库里就有 `<@C76…>` 这种），踩过这个坑。
  - 回复两层：配了 AI 就走大模型（`QQBOT_CHAT_USE_AI`，人设提示词见 `QQBOT_CHAT_PROMPT`，失败自动退回台词）；没配密钥用内置台词表（招呼/笑/身份/吃/被骂/求安慰/被夸/告别 8 类意图 + 5 句兜底），**不配密钥也能说话**。
  - 群级开关：新增 `bot_group_config.chat_enabled`（`NULL` 表示跟随全局），管理员 `/config chat on|off`，`/config` 里显示当前状态；老库启动时用 `information_schema` 幂等补列。
  - 插件顺序：闲聊插件排在 AI 自动回复之前，先判断要不要接话，避免同一句回两遍。
- `askWithHistory()` 增加可选 `systemPrompt` 覆盖，闲聊用独立人设提示词，不影响 `/ai`。
- 新增 `tests/chat.test.ts`（12 条）：忽略规则、@ 判定（只认 `is_you`，@别人不算）、@ 标记清理、叫名字不误触发、触发优先级、台词命中与兜底、台词长度/敏感词自检、插件层面的命令不抢、个人冷却、群开关、全局关闭、缺密钥降级。
- 菜单图重新生成（`/config` 描述加上 `chat on|off`）。
- 验证：`tsc` 0；测试 109/109；真实库验证 `chat_enabled` 自动补列、`setGroupConfig({chatEnabled})` 写入/读取、改欢迎语不会覆盖闲聊开关；`.env` / `.env.example` / `deploy/schema.sql` 同步。

## 2.3.3 (2026-12-04)

- **钓鱼积分只按 20% 计入等级经验**：`bot_checkins` 新增 `fish_points` 记录钓鱼来源，经验公式拆成「签到积分 ×2 + 钓鱼积分 ×20% ×2 + 发言 ×1 + 命令 ×3」，钓鱼攒分快但不会把等级冲飞。老库启动时用 `information_schema` 判断自动补列，历史 `game_stats.coins` 合并时也按钓鱼来源标记。
- **钓鱼加每日上限**：每人每天最多 **5 次**（`FISH_DAILY_LIMIT`），按东八区自然日重置，状态存 `game_stats` 的 `fishDay` / `fishCount`；用尽后回复「今天的 5 次钓鱼机会已经用完了」，不加分也不消耗次数。钓鱼回复多一行 `今日 N/5 次`，`/我的战绩` 增加今日钓鱼剩余。
- **列表与档案经验口径统一**：`memberSelectSql` 带出 `spent_points` / `fish_points`，`normalizeMemberRow()` 调 `memberExp()` 算好 `exp` 返回，前端列表不再自己拿 `points × 2` 估算，避免钓得多的人列表等级比档案高。
- 菜单图重新生成（`/钓鱼` 描述改为「钓一条鱼攒积分，每天最多 5 次」）。
- **端口被占用不再裸崩**：`LocalHttpServer.start()` 现在监听 `server` 的 `error` 事件，`EADDRINUSE` 时输出
  `本地 HTTP 端口已被占用，机器人退出 {"url":...,"hint":"可能已有另一个实例在跑…改 QQBOT_HTTP_PORT 换端口"}`
  并以退出码 1 结束；其他监听错误同样给出提示而不是未捕获异常堆栈。仍保持「起不来就别跑」，避免两个实例同时在线重复回复消息。
- 验证：`tsc` 0；测试 97/97（新增 `tests/memberExp.test.ts` 覆盖 20% 折算与取整边界，`tests/gacha.test.ts` 增加钓鱼限次/跨天重置/按人独立计数）；真实库验证 `fish_points` 自动补列、来源记分（钓鱼 30+70、签到 50 → 积分 150 / 钓鱼 100 / 经验 140）；接口 `/api/members` 已返回后端算好的 `exp`。

## 2.3.2 (2026-12-04)

- **抽卡加成本与限次**：`/抽卡` 每次消耗 **10 积分**，每人每天最多 **3 次**，按东八区自然日重置。
  - **积分统一成一份**：签到和钓鱼都加在 `bot_checkins.points` 里，`/我的积分`、`/积分榜`、群友档案、抽卡消费全部看这一个余额。`/钓鱼` 直接把分数加进账户，不再单独存 `game_stats.coins`。
  - 老数据自动合并：启动时把历史 `game_stats.coins` 一次性并入积分账户（群聊行优先，没有就新建），`bot_meta.points_unified` 标记幂等，重复启动不会叠加。
  - 积分不足直接拒绝并提示去 `/签到`、`/钓鱼` 攒分；次数用尽提示明天再来，两种情况都不扣分、不写流水。
  - 抽卡回复多一行 `-10 积分，剩余 20 分 · 今日 N/3 次`；`/我的战绩` 显示统一积分与今日抽卡剩余。
  - `GACHA_COST`、`GACHA_DAILY_LIMIT`、`gachaRemaining()` 全部导出，限次状态存在 `game_stats` 的 `gachaDay` / `gachaCount` 字段。
  - 新增 `Database.spendCheckinPoints()`（`WHERE points >= ?` 原子扣分，并发不会扣成负数）与 `addCheckinPoints()`（钓鱼加分，首次自动建账户）；`bot_checkins` 新增 `spent_points` 列，等级/经验按 `points + spent_points` 计算，**花积分抽卡不会掉级**；老库启动时用 `information_schema` 判断自动补列。
- **SSR 概率下调到 0.5%**：`RARITY_WEIGHTS`（20 格数组）换成千分比权重表 `RARITY_RATES`（N 500 / R 300 / SR 195 / SSR 5），新增 `rollRarity(rand)` 支持注入随机数做边界测试。
- **图鉴支持按群友检索**：图鉴标题下新增输入框 + 原生下拉（`<datalist>`，自动从 `/api/members` 去重填充），输入昵称或从下拉选人即可只看该群友的收集情况；右侧同步显示「累计 X 抽 · SSR Y 张 · 已收集 Z/20」，「看全部」一键还原。
  - 新增 `Database.getGachaMemberStats()`，`GET /api/gacha/cards?user=` 额外返回该群友的 `total/byRarity/byCard`（支持 openid 精确或昵称模糊）。
  - 选中群友时抽卡流水的筛选框会自动同步，表格只留该群友的记录。
- 菜单图重新生成（`/抽卡` 描述改为「抽一张角色卡，消耗 10 积分，每天最多 3 次」），三页 72 条命令与真实注册表一致。
- 验证：`tsc` 0；测试 91/91（`tests/gacha.test.ts` 覆盖扣分/积分不足/钓鱼并入同一账户/每日上限/跨天重置/概率边界）；真实库验证 `spent_points` 自动补列、原子扣分与余额不足拒绝，并用假用户实测「钓鱼 50 分 → 积分账户 50 分、coins 清零、重复 init 不叠加」；`?user=.fish9445` 得到 13 抽 / SSR 1 / 11 张卡；无头 Edge 实点图鉴页——下拉 18 人、筛选后灰显 9 张、流水 13 行仅此人，「看全部」还原，页面 OpenID 零泄漏。

## 2.3.1 (2026-12-04)

- **界面不再显示群友 OpenID**：OpenID 只留在数据库，后台一律展示昵称。
  - 群友档案：列表去掉 OpenID 列，抽屉副标题只显示「群聊 / 私聊」，昵称为空时显示「未知群友」。
  - 消息记录、事件记录：各去掉「用户 OpenID」列（发送者/摘要已经能定位到人）。
  - 命令统计：原来的 OpenID 列换成「群友」昵称（`getCommandUsage` 联表 `bot_members`）。
  - 抽卡流水：昵称下的 OpenID 小字去掉，筛选项改成按昵称模糊匹配（`user` 参数兼容 OpenID 精确匹配）。
  - MC 绑定 / 名额：`getMcBindings`、`getMcQuotas` 联表带出 `memberName`，表格显示昵称；绑定页筛选改为前端按昵称/角色名过滤。
  - 常用目标标签不再显示 OpenID 片段，无备注时显示「目标 #id」；设置页「管理员 OpenID」改为人数。
- **导出 CSV 去掉 OpenID 列**（`/api/member/export.csv`），避免导出文件绕过后台限制；`tests/memberProfile.test.ts` 增加「CSV 不含 OpenID」断言。
- 验证：`tsc` 0；测试 81/81；真实库验证三处联表（命令记录/绑定/名额）与昵称筛选；无头 Edge 逐页比对接口返回的全部 OpenID，页面文本零命中，表格列数与表头一致。

## 2.3.0 (2026-12-04)

- **修复消息记录一直为空**：`insertMessage` 字段未做类型/长度归一化，个别消息（内容缺失或超长 ID）会让整条 INSERT 抛错，而调用处用 `.catch(() => {})` 静默吞掉。现在所有字段先转字符串再截断，失败会写 warn 日志并把原始事件转存 `bot_events`（`MESSAGE_STORE_FAILED`），不再丢消息。
- **消息/事件/日志全部可检索**：新增 `queryMessages` / `queryEvents` / `queryLogs`，支持关键词（消息内容、昵称、OpenID、摘要、日志字段）、时间范围、分页，并返回总数。
- 网页后台「消息记录」「事件记录」「运行日志」三页重做：关键词搜索、起止时间（`datetime-local`）、场景/类型/级别筛选、每页条数、上一页/下一页、总数提示。
- `/api/messages`、`/api/events`、`/api/logs` 新增 `keyword`/`from`/`to`/`offset`，返回 `total`；`/api/events` 支持 `type`。
- **运行日志双存档**：除了 MySQL，新增按天切分的文件存档 `logs/qqbot-YYYY-MM-DD.log`（`QQBOT_LOG_FILE` 可改目录或填 `false` 关闭）。
- **日志时间改为本地时区**：此前按 UTC 写库，与消息/事件差 8 小时；现在统一本地时间，旧日志在启动时一次性对齐（`bot_meta` 记标记，幂等）。
- 未识别的调度事件不再被丢弃，按事件入库。
- 新增第 21 张表 `bot_meta`（内部迁移标记）。
- 验证：`tsc` 0；测试 81/81（新增 `tests/records.test.ts` 5 条）；临时库实测检索/分页/时区迁移与幂等；线上库确认消息已正常入库。

## 2.2.1 (2026-12-03)

- 抽卡记录入库：新增第 20 张表 `bot_gacha_logs`，每次 `/抽卡` 写入用户、卡牌、稀有度、场景与时间（发图失败也记录）。
- 新增网页后台「抽卡图鉴」：5 张统计卡（累计/人数/SSR/实际概率/收集进度）、20 张卡面图鉴（未拥有灰显、已拥有显示数量）、带缩略图的抽卡流水，支持稀有度与 OpenID 筛选。
- 新增 API：`GET /api/gacha/cards`、`/api/gacha/stats`、`/api/gacha/logs`；新增免鉴权的 `/cards/<id>.png` 静态缩略图路由（严格白名单文件名，防路径穿越）。
- 验证：tsc 0；测试 76/76（新增 tests/gachaLogs.test.ts 2 条）；临时库实跑 20 表 DDL + 统计聚合/筛选/写入查询，已清理。

## 2.2.0 (2026-12-03)

- 抽卡重做：`/抽卡` 现在发一张精美卡面 PNG + 文字说明，发图失败自动回退纯文本。
- 卡池从 6 张扩到 20 张：N×7 / R×6 / SR×5 / SSR×2，全部是 Minecraft 服主题（南瓜、大肥鱼、方块猫、空岛、红石、末影龙、南瓜派、鲸鱼娘…）。
- 新增 `scripts/gen-cards.cjs`：从 `GACHA_CARDS` 读唯一数据源，20 个手绘 SVG 图标 + 四套稀有度配色，Edge headless 批量生成 `public/cards/*.png`；图标缺失或卡池数量不符直接报错。
- 概率调整为 N 50% / R 30% / SR 15% / SSR 5%，SR/SSR 附带庆祝文案；`/我的战绩` 自动兼容新卡池。
- 验证：tsc 0；测试 74/74（新增 tests/gacha.test.ts 4 条）；20 张卡面逐张生成并抽查无裁切；重打包含 20 张图。

## 2.1.1 (2026-12-03)

- 菜单图重做：删掉旧版 26 条里未落地的画饼功能（render / pixel / midi / room / import 等），改为从 `router.list()` 直接生成，全部是可调用的真实命令。
- 新增 `scripts/gen-menu.cjs`：从真实注册表读取 72 条命令，按「基础·消息 / 积分·MC·娱乐 / 群管·工具·AI」分 3 页自动写 HTML 并用 Edge 截图；分类中出现不存在命令或真实命令漏进菜单都会报错。
- `/menu` 支持页码：`/menu`、`/menu 2`、`/menu 3`；生成 `public/menu.png`、`menu-2.png`、`menu-3.png`。
- 菜单描述只显示简短用途（去括号补充与参数用法），完整用法仍看 `/help`。
- 验证：生成过程校验 72 条命令零遗漏、零虚构；逐张看图确认无裁切、页脚完整；tsc 0；测试 70/70。

## 2.1.0 (2026-12-03)

**群友档案完善**

- 新增 `bot_member_profiles` 表：给任意群友写备注、打标签（最多 12 个）、标记收藏；本地导出脚本同步包含该表。
- `getMembers()` 联表补齐签到积分/连续天数、MC 绑定数、命令数、违规数、备注与标签，支持按发言/积分/最近活跃/命令四种排序。
- 新增 `getMemberDetail()` 聚合档案：等级与经验进度、近 14 天活跃柱状数据、近 7/30 天发言、签到排名、MC 角色、常用命令 Top 10、最近发言、违规与事件、游戏战绩。
- 后台「群友档案」重做：5 张统计卡、搜索（昵称/OpenID/备注/标签）、场景/收藏/绑定筛选、头像与等级、收藏星标、点击行打开详情抽屉、CSV 导出（带 BOM，Excel 不乱码）。
- 新增接口：`GET /api/member/detail`、`POST /api/member/profile`、`GET /api/member/export.csv`；`GET /api/members` 新增 `sort` 参数。
- 修复两处 MySQL 8 兼容问题：活跃统计的 `only_full_group_by` 报错、MC 绑定时间字段名应为 `bound_at`。
- 验证：tsc 0；测试 70/70（新增 `tests/memberProfile.test.ts` 2 条）；临时库实跑 19 表 DDL + 聚合查询 + 备注写入（标签去重）通过。

## 2.0.0 (2026-12-03)

**官方能力补齐**

- 新增 Webhook 接入：`src/webhook.ts` 实现 Ed25519 验签、`op=13` 地址校验、独立回调服务（默认 `0.0.0.0:8080`），与 WebSocket 二选一；`/health`、`/status` 在线判断同步适配。
- `INTENT_FLAGS` 新增 `GROUP_MEMBER (1<<24)`；补全成员进出、入群申请、按钮交互、消息审核、表态、频道/音频/论坛事件的分发与审计落库（`bot_events`）。
- 新增 `onInteraction` 按钮回调注册与插件 `onEvent` 钩子。
- 富媒体扩展到官方全类型：图片 1 / 视频 2 / 语音 3 / 文件 4；`/发语音`、`/发文件`，`media_type` 支持 `audio`/`file`。
- 新增引用回复 `/引用`、撤回 `/撤回`、内联按钮 `/按钮`、图文卡片 `/卡片`（`msg_type=8`）；收到消息的 `ext.msg_idx`/`ref_msg_idx` 写入上下文。
- 群管接口：群资料/机器人状态/成员列表/禁言解禁/入群申请拉取与审批，命令 `/群信息`、`/群成员`、`/禁言`、`/解禁`、`/入群申请`、`/审批`。

**社区玩法**

- 关键词词库 `bot_keywords`：`/词条加`、`/词条群加`、`/词条删`、`/词条列表`，支持精确/包含/前缀/正则，10 秒缓存，命令消息不拦截。
- AI 对话 `bot_ai_sessions`：OpenAI 兼容接口，`/ai`、`/ai清空`，可选自动回复；密钥只走请求头。
- 防刷屏 `bot_mod_settings`/`bot_mod_violations`：频率、重复、黑名单，`/防刷`、`/黑名单`、`/违规记录`，动作 `warn`/`silent`/`mute`（官方不允许撤回他人消息）。
- 定时任务 `bot_schedules`：`/提醒`、`/每天`、`/每分`、`/任务列表`、`/任务删`，30 秒扫描；RSS `bot_feeds`：`/订阅` 系列，10 分钟拉新。
- 工具与统计：`/天气`、`/翻译`、`/搜索`（接口 URL 可配置）、`/群报`、`/词云`。
- 娱乐：`/钓鱼`、`/抽卡`、`/成语`、`/真心话`、`/我的战绩`，数据存 `bot_game_stats`。

**其他**

- 多账号：`QQBOT_ACCOUNTS` JSON 数组，独立凭证/白名单/管理员，共享 DB 与插件；只有第一个账号开后台。
- 数据库从 10 张表扩到 18 张，`deploy/schema.sql` 与导出脚本同步；后台新增「事件记录」页。
- 验证：`tsc` 0 错，测试 68/68，前端脚本语法检查通过。

## 1.10.0 (2026-12-03)

- 新增云端一键部署（`deploy/`）：
  - `deploy/deploy.sh`：自动装 Node ≥18（npmmirror 二进制）与 MySQL，建库建账号、导入表结构、同步到 `/opt/qqbot`、`npm ci --omit=dev`、生成 `.env`、systemd 开机自启、健康检查；可重复执行，已有 `.env` 不覆盖。
  - `deploy/schema.sql`：10 张 `bot_` 表的完整 DDL，不启动程序也能建库。
  - `deploy/deploy.env.example`：AppID/Secret、库名账号、端口、Token 等部署参数；密码/Token 留空自动生成。
  - `deploy/export-local-data.sh` + `--with-data`：把本机签到/倒计时/绑定/配额/群配置/常用目标/群友导成 `data.sql` 一起带走（`--all` 连日志消息一起导）。
  - `deploy/qqbot.service`、`deploy/README.md`（Caddy 反代、SSH 隧道、排错）。
- 新增 `scripts/package-deploy.sh`：本地编译 + 打包成 `dist-deploy/qqbot-deploy-*.tar.gz`，自动剔除含密钥的 `deploy.env`。
- README 新增「七、云端部署」；原「常见问题/安全提醒」顺延为八、九。

## 1.9.1 (2026-12-02)

- 网页后台「发消息」支持点「选择文件」从本机挑图片/GIF/视频：
  - 浏览器 `FileReader` 转 base64 走 `media_base64`，不用再手填路径或图床 URL。
  - 自动判断 `media_type`（MIME 优先，扩展名兜底），选中后显示文件名与大小，可一键清除。
  - 超过 5MB 直传上限时当场拦下并提示改用公网 URL，不让请求白跑。
  - 选了文件就不要求填「媒体来源」输入框；切换消息类型时状态自动同步。
- 修正 AVIF/HEIC 的 `ftyp` 容器被误判成 mp4 视频（现在按图片发）。
- 测试增至 50 条。

## 1.9.0 (2026-12-02)

- 富媒体从「只能发 png/jpg」扩展到全类型：
  - 图片：png / jpg / jpeg / gif / webp / bmp / avif / tiff（GIF 客户端会动）。
  - 视频：mp4 / mov / m4v / webm / mkv / avi / flv / wmv / mpeg / 3gp，自动按 `file_type=2` 上传。
- 类型识别：本地文件看扩展名，base64 看魔数（`ftyp` / EBML / RIFF），URL 看扩展名；支持 `media_type` 显式指定。
- 新增命令 `/发视频`（`/video`）与通用入口 `/发媒体`（`/media`）；`/发图` 现在也能发 GIF/WebP 与视频，另加别名 `/发gif`。
- `/send` 新增 `media_url` / `media_path` / `media_base64` / `media_type`，保留 `image_*` 兼容；请求体上限从 1MB 提到 12MB，base64 媒体才发得出去。
- 网页后台「发消息」的图片类型改为「图片 / GIF / 视频」，自动带 `media_type`。
- 更新 README；测试从 44 条增至 49 条（GIF/WebP/BMP 接受、视频识别、base64 魔数、data:video URI）。

## 1.8.1 (2026-12-02)

- 命令可直接发 Markdown：`Command` 新增 `markdown?: boolean`，字符串结果改走 `replyMarkdown`；发送失败（未开通权限/接口报错）自动降级为纯文本并记 warn，命令不会整个失败。
- 新增 `markdownMessage(content)` helper，任意命令可 `return` 该对象直接发 Markdown。
- 现有命令接入 Markdown 卡片：`/签到`（积分/连续/累计）、`/积分榜`（前 10 + 奖牌）、`/我的积分`、`/运势`。
- `/md`、`/md模板` 也加了失败降级，避免 markdown 权限没开时命令直接报错。
- README 新增「让命令直接发 Markdown」示例；新增 `tests/routerMarkdown.test.ts`（总计 44 条通过）。

## 1.8.0 (2026-12-02)

- 新增 Markdown 模板库（`src/features/markdown.ts`），8 套可直接发的排版：
  - `show` 效果展示：标题/加粗/斜体/删除线/链接/列表/引用/分割线/代码块一次过完。
  - `checkin` 签到卡、`rank` 积分榜：读 `bot_checkins` 真实数据，没数据时给引导。
  - `luck` 今日运势：按「昵称 + 日期」稳定哈希，同一天刷新结果不变。
  - `notice` 维护公告、`status` 服务器状态、`meme` 今日鱼言、`error` 报错卡。
- 新增命令 `/md模板 [名字]`（别名 `/mdtpl`），不带参数发模板目录。
- `/md` 不带内容时改为发效果展示卡（原本只回用法提示）。
- 更新 README 命令表；新增 `tests/markdown.test.ts`（7 条用例，总计 41 条通过）。

## 1.7.0 (2026-12-02)

- 网页后台「发消息」支持保存常用 OpenID：
  - 新增 `bot_send_targets` 表（`scene` + `openid` 唯一），记录备注名、使用次数、最近使用时间。
  - 表单改为「OpenID + 可选备注名 + 保存」，下方以标签（chip）形式列出已保存目标，点击即切换，× 删除。
  - 群聊与私聊各自独立一组，切换场景自动加载对应目标；进入页面时若输入框为空，自动填入该场景最常用的目标。
  - 发送成功后自动累加使用次数并重排；未保存过的临时 OpenID 不会被自动收录。
- 新增管理 API：`GET /api/send/targets`、`POST /api/send/target/add`、`POST /api/send/target/delete`。
- 更新 README、CHANGELOG；新增 `tests/sendTarget.test.ts`。

## 1.6.0 (2026-12-02)

- 新增 5 条群聊基础命令（对应菜单 1-5、26）：
  - `/menu` 发菜单图：Edge 无头把 `scripts/menu.html` 预渲染成 `public/menu.png`，命令直接发本地图，缺失时回退文本。
  - `/fix` 指令纠错：编辑距离模糊匹配，输错命令自动提示最接近的正确指令。
  - `/id <关键词>` 查玩家游戏 ID ↔ 中文昵称 ↔ UUID：新增 `src/plan.ts` 只读接入 Plan 库 `plan_users` / `plan_nicknames`，自动识别基岩 `.` 前缀；支持 `QQBOT_PLAN_ENABLED` / `QQBOT_PLAN_DB` 配置。
  - `/search <关键词>` 本地搜索：玩家库 + 入库群消息（`db.searchMessages`）。
  - `/config` 群设置（管理员）：本群欢迎语开关与文本，写入新表 `bot_group_config`，入群欢迎优先读群级覆盖。
- 新增 `bot_group_config` 表；counts 增加统计。
- 更新 README、.env.example、.env；新增纠错与 Plan 查询测试用例。

## 1.5.0 (2026-12-02)

- 新增发图片能力：官方 `msg_type=7` 富媒体消息，上传拿 `file_info` 后发送，两步合一。
- 图片来源支持公网 URL、本地路径（png/jpg/jpeg，≤5MB base64 直传）、纯 base64；群聊/私聊上传接口隔离。
- 新增 QQ 命令 `/发图 <URL|本地路径>`（别名 `/image`、`/img`）；本地路径仅管理员可用，防普通成员读取本机文件。
- `POST /send` 新增 `image_url` / `image_path` / `image_base64` 字段，给定即自动上传发送；保留 `file_info` 直传。
- 网页后台「发消息」新增「图片」类型与来源输入框。
- 新增 `src/image.ts`（来源识别、本地校验、消息构造）与 8 条测试用例；README 补充发图用法与要点。

## 1.4.0 (2026-12-02)

- 新增 MC 角色绑定：一个 QQ 默认可绑 1 个 Java + 1 个基岩角色，同一角色只能被一个 QQ 占用。
- 新增两张表 `bot_mc_bindings` / `bot_mc_quota`；配额按 QQ 单独配置，未配置时用 `QQBOT_MC_DEFAULT_JAVA` / `QQBOT_MC_DEFAULT_BEDROCK`（默认 1/1）。
- 新增命令：`/绑定`、`/解绑`、`/我的绑定`、`/绑定列表`、`/名额`、`/代绑`、`/强制解绑`；管理员可通过 `我` / `@某人` / OpenID 给自己或任意 QQ 改名额、代绑和强制解绑。
- 网页后台新增「MC 绑定」标签页与 5 个管理 API，支持筛选、添加、解绑、配置名额。
- 更新 `README.md`、`.env.example`、`.env`；新增绑定与配额测试用例。

## 1.3.0 (2026-12-01)

- 全部运行时信息改存 MySQL：新增 `src/db.ts`，自动建库并创建 6 张表（签到/倒计时/日志/消息/群友/命令统计），旧 `data/store.json` 首次启动时幂等迁移。
- Logger 新增持久化 sink，所有日志异步落库；bot 记录每条消息与群友发言；router 记录命令调用。
- 签到/倒计时命令改为异步数据库读写；管理 API 全部改从数据库读取，新增「消息记录 / 群友档案 / 命令统计」三个后台标签页。
- 新增 `QQBOT_DB_*` 配置项；`QQBOT_DB_ENABLED=false` 可退回旧 JSON 模式。
- 更新 `README.md`、`.env.example`；测试保持 19/19 通过。

## 1.2.2 (2026-12-01)

- 修复群聊 `@机器人` 发命令无反应的问题：官方 @事件会把 `<@openid>` 留在 content 开头，导致命令不以 `/` 开头而被静默忽略；`parseCommand` 现在先剥离开头的一个或多个 @ 标记再解析。
- 新增对应单元测试，明确无 `/` 的纯文本仍不触发命令。

## 1.2.1 (2026-12-01)

- 网页管理后台改为科技感配色：深色霓虹青蓝为默认主题，网格背景、发光边框与状态灯、终端风格日志区；保留冷白科技风浅色主题切换。功能与接口无改动。

## 1.2.0 (2026-12-01)

- 新增网页管理后台（`public/index.html`）：概览、发消息、命令列表、数据管理、运行日志、设置六个标签页，纯本地单文件、零外部依赖。
- 新增管理 API：`/api/overview`、`/api/commands`、`/api/logs`、`/api/data`、`/api/data/countdown/delete`、`/api/data/reset`；页面与 `/health` 免鉴权，其余接口沿用 `X-Local-Token`。
- Logger 新增共享环形日志缓冲（默认 300 条），支持子 logger 共享与字段脱敏；网页可实时查看、过滤、清空。
- QQBot 注入 `store` / `logger` 引用，供管理后台读写本地数据。
- 更新 `README.md`、`.env.example`，新增网页管理与日志缓冲测试。

## 1.1.0 (2026-12-01)

- 新增热门小功能：签到积分、积分榜、我的积分、倒计时、骰子、猜拳、硬币、抽签、每日运势、随机数、一言。
- 新增本地 JSON 数据存储（防抖写入 + 原子替换），路径可用 `QQBOT_DATA_FILE` 配置。
- 新增入群欢迎消息，可用 `QQBOT_WELCOME_ENABLED` / `QQBOT_WELCOME_TEXT` 配置。
- 补充 `README.md` 命令说明与 FAQ；新增 4 项功能单元测试。

## 1.0.0 (2026-12-01)

- 新建本地 QQ 机器人桥接程序，对接官方 QQ 开放平台 v2 API。
- 实现 WebSocket 网关：AccessToken 鉴权、心跳、Resume、断线指数退避重连。
- 支持群聊 `@机器人` 消息、私聊消息收发，含被动回复与过期后主动消息兜底。
- 实现命令路由：前缀命令、别名、管理员权限、冷却、内置 `help/ping/id/echo/md/status/say`。
- 实现本地 HTTP 接口：`/health`、`/status`、`/send`，供其他本地程序推送消息。
- 支持插件机制、群白名单、管理员 OpenID、事件去重、频率控制与结构化日志。
- 新增 `.env.example`、`README.md`、启动脚本与基础测试。
