# 生产方案：MCQQBotBridge × qq-mc-web

> 状态：**方案定稿，代码尚未按本方案改造**。本文自包含，可直接作为新会话的执行依据。
> 基线：QQBot `2.85.16`、MCQQBotBridge 插件 `1.0.2`；两个仓库均未 commit；生产库现有 279 名玩家 / 264 条绑定。
> 本方案**替代**此前讨论过的「5 服务微服务拆分」设想，最终只保留 **2 个项目**。

---

## 1. 目标与核心原则

1. **只做两个项目**
   - `MCQQBotBridge`（游戏服）：Java 插件 + 配套桥接进程 + 本地独立数据库，游戏服完全自治。
   - `qq-mc-web`（数据服）：Vue3 单网站 + QQ 官方网关 + MySQL，合并原 `qq-web`、`qqbot-core`、`mc-portal`、`data-sync`。
2. **进服不依赖数据服**：进服强制绑定、绑定码、踢出提示、游戏内命令全部在游戏服本地闭环；数据服离线时玩家照常进服游玩。
3. **单一写权威**：MC 绑定数据写权威在游戏服本地 SQLite，数据服 MySQL 的 `bot_mc_*` 为异步镜像，杜绝双主冲突。
4. **一个网站多个入口**：`/` 管理后台、`/portal` 玩家公开只读、`/me` 玩家个人中心；动态菜单、UUID 唯一用户、RBAC、可配置单据。
5. **前后端渐进迁移**：前端上 Vue 3 + Vite + TypeScript，保留现有 `admin.css` 柔和视觉，按页签逐步迁移，不推倒重写。

---

## 2. 部署拓扑与机器边界

```
┌─ 游戏服（MCQQBotBridge，自治）──────────┐      ┌─ 数据服（qq-mc-web）──────────────────┐
│  Leaf ×4 + MCQQBotBridge 插件（Java）   │      │  Vue3 单网站（/ /portal /me）          │
│         │ ws://127.0.0.1:8788/bridge    │      │  QQ 官方网关 · 群消息 · 权限/菜单/单据 │
│  桥接进程：WS 服务端 + 本地 SQLite + WAL │─IPC─>│  IPC 服务端 · MySQL 唯一写入口         │
│  进服判定 / 绑定码 / 在线态全本地        │ 主动外连│  bot_* + sys_* 主库；Plan/postracker 只读│
└─────────────────────────────────────────┘      └────────────────────────────────────────┘
```

| 边界 | 规则 |
|---|---|
| 数据库 | MySQL 只监听数据服本机/内网；**游戏服不持有 DB 账号密码** |
| 插件地址 | 插件 `bridge.url = ws://127.0.0.1:8788/bridge` **保持不变**（桥接进程就在游戏服本机） |
| IPC 方向 | **游戏服主动外连**数据服（如 `wss://<数据服>/bridge-ipc`）；数据服无需向游戏服开入站 |
| 公网暴露 | 只暴露数据服网站（反代 + HTTPS + 限流）；游戏服不开放网页端口 |
| IPC 安全 | 固定 token 鉴权 + IP 白名单 + 可选 TLS；所有消息带 `eventId` 幂等去重 |

---

## 3. 项目一：MCQQBotBridge（游戏服）

### 3.1 组成

| 部分 | 内容 | 现状 |
|---|---|---|
| Java 插件 | 4 个 Leaf 服各自安装 | `MCQQBotBridge-1.0.2.jar`，7 个 Java 源文件，`api-version: '26.3'`，class major 65 |
| 桥接进程 | WS `:8788/bridge` 服务端 + IPC 客户端 + 本地 SQLite | 由现 `src/mcbridgehub.ts` 剥离改造 |
| 本地库 | SQLite（或 `data/` 下 JSONL WAL + 原子快照） | 新建；推荐 SQLite 便于备份对账 |

### 3.2 本地数据表（与数据服对齐）

```sql
CREATE TABLE IF NOT EXISTS mc_bindings (
  platform    TEXT NOT NULL,
  player_name TEXT NOT NULL,
  uuid        TEXT NOT NULL DEFAULT '',
  qq_openid   TEXT NOT NULL DEFAULT '',
  bound_by    TEXT NOT NULL DEFAULT '',
  bound_at    INTEGER NOT NULL,
  PRIMARY KEY (platform, player_name)
);
CREATE TABLE IF NOT EXISTS mc_players (
  platform    TEXT NOT NULL,
  player_name TEXT NOT NULL,
  uuid        TEXT NOT NULL DEFAULT '',
  last_ip     TEXT NOT NULL DEFAULT '',
  last_server TEXT NOT NULL DEFAULT '',
  qq_openid   TEXT NOT NULL DEFAULT '',
  login_count INTEGER NOT NULL DEFAULT 0,
  first_seen  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  PRIMARY KEY (platform, player_name)
);
CREATE TABLE IF NOT EXISTS mc_wal (
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id  TEXT NOT NULL UNIQUE,
  op        TEXT NOT NULL,
  payload   TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  sent_at   INTEGER
);
```

- 基岩玩家沿用 Floodgate `getJavaUniqueId()` / `getJavaUsername()`，与旧 EasyBot 入库口径一致。
- `mc_wal` 持久化所有待同步事件与绑定变更；IPC 断线不丢，重连按 `seq` 顺序补发，数据服按 `event_id` 幂等去重。

### 3.3 写权威与故障行为

**写权威 = 游戏服本地 SQLite**；数据服 MySQL `bot_mc_bindings` / `bot_mc_players` / `bot_mc_quota` 为镜像。

| 操作 | 执行方 | 同步方式 |
|---|---|---|
| 进服强绑定、绑定码生成与 TTL | 游戏服本地 | 零网络，毫秒级 |
| 群「绑定 #码」 | 数据服转发给游戏服校验 | 游戏服写本地 + 回执 → 数据服更镜像 |
| 网页手动加/删绑定、名额配置 | IPC 下发游戏服执行 | 成功后数据服才更镜像 |
| 进退/死亡/聊天/命令输出 | 游戏服落本地 WAL | 重连补发，幂等去重 |

| 功能 | 数据服正常 | 数据服离线 |
|---|---|---|
| 进服强制绑定、踢出提示与绑定码 | 本地判定 | ✅ 完全照常 |
| 进退/死亡本地提示、游戏内命令、在线名单 | 本地 | ✅ 完全照常 |
| 群聊转发、进退播报 | 实时 | ⏸ WAL 排队，恢复后补发 |
| 群「绑定 #码」、`!指令` | 实时 | ❌ 暂停（QQ 网关在数据服） |
| 网页后台 / 玩家站 | 实时 | ❌ 暂停，不影响游玩 |

### 3.4 备份与恢复

- 本地每 5 分钟 + 关服时快照，保留 7 天。
- 数据服可从游戏服本地快照**反向重建** `bot_mc_bindings` / `bot_mc_players`，游戏服也是数据服的备份源。

---

## 4. 项目二：qq-mc-web（数据服）

### 4.1 合并范围与代码归位

| 原模块 | 归入 | 现有主要文件 |
|---|---|---|
| `qqbot-core` | `qq-mc-web` 后端 | `src/bot.ts`、`gateway.ts`、`db.ts`、`settings.ts`、`http.ts`、`features/*`（命令/台词/AI/活动/公会/消息记录） |
| `mc-portal` | `qq-mc-web` 后端模块 | `src/features/bjplayers.ts`、`skin.ts`、`playerDetails.ts`、`src/http/bj.ts`（Plan + `postracker` 只读） |
| `data-sync` | `qq-mc-web` 后端模块 | `src/features/membersync.ts`、`qun.ts`、绑定/成员导入导出与对账 |
| `qq-web` | `qq-mc-web` 前端 | `public/index.html`（4282 行）、`public/js/*.js`（12 个）、`public/admin.css`（1122 行） |
| 桥接端 | **移出**到 `MCQQBotBridge` | `src/mcbridgehub.ts` |
| 群消息适配 | `qq-mc-web` 新增 IPC 入口 | `src/features/mcbridge.ts` 的群消息解析/转发部分；绑定码逻辑归桥接进程 |

### 4.2 前端：Vue 3 + Vite + TypeScript

- 新建 `web/` 前端工程，构建产物落 `public/`，现有静态服务与增量包结构不变。
- 单站三入口：`/` 管理后台、`/portal` 玩家公开只读、`/me` 玩家个人中心；共用柔和视觉与 `admin.css` 主题变量。
- 公共组件：`DataTable.vue`（收纳 `core.js` 分页/排序 300 行）、`Modal.vue`、`FormRenderer.vue`、`useApi.ts`（统一 token 与错误提示）、`useTabs.ts`（保留 `localStorage['qqbot.openTabs']` 页签状态）。
- 按页签拆 `views/*.vue`，优先迁移最杂的 `server.js`（1262 行）、`records.js`（2028 行）、`gallery.js`、`guild.js`；迁移期间 Vite 产物与原 `public/js/*.js` 共存，随时可停。
- 不引入 UI 组件库（避免推翻现有视觉），不上 React/Next/Nuxt。

### 4.3 动态菜单、UUID 用户、RBAC、单据引擎

**UUID 唯一用户**：现 `bot_members` 主键是 QQ `openid`、`bot_mc_players` 主键是 `(platform, player_name)`，需新增以 UUID 为主键的身份主体，不迁移现有 279 条绑定：

```sql
CREATE TABLE IF NOT EXISTS sys_users (
  uuid         VARCHAR(64) PRIMARY KEY,
  display_name VARCHAR(255) NOT NULL DEFAULT '',
  status       VARCHAR(16) NOT NULL DEFAULT 'active',
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_login_at DATETIME(3) DEFAULT NULL
);
CREATE TABLE IF NOT EXISTS sys_user_identities (
  uuid  VARCHAR(64) NOT NULL,
  type  VARCHAR(24) NOT NULL,  -- qq_openid / mc_player / xuid
  value VARCHAR(255) NOT NULL,
  PRIMARY KEY (type, value),
  KEY idx_uuid (uuid)
);
CREATE TABLE IF NOT EXISTS sys_roles (id BIGINT PRIMARY KEY AUTO_INCREMENT, code VARCHAR(64) UNIQUE, name VARCHAR(64));
CREATE TABLE IF NOT EXISTS sys_user_roles (uuid VARCHAR(64), role_id BIGINT, PRIMARY KEY (uuid, role_id));
CREATE TABLE IF NOT EXISTS sys_permissions (code VARCHAR(64) PRIMARY KEY, scope VARCHAR(24), description VARCHAR(255));
CREATE TABLE IF NOT EXISTS sys_role_permissions (role_id BIGINT, perm_code VARCHAR(64), PRIMARY KEY (role_id, perm_code));
```

- 内置角色：`super_admin / admin / moderator / 审批员 / 玩家 / 游客`；数据范围 `all / group / self`，玩家恒为 `self`。
- 登录：管理端沿用 `X-Local-Token`；玩家端一期免登录只读，二期用游戏内一次性验证码或 QQ 绑定换短期会话，只查本人。

**动态菜单**（替换 `index.html` 硬编码导航与 `TITLES`）：

```sql
CREATE TABLE IF NOT EXISTS sys_menus (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  scope VARCHAR(16) NOT NULL,      -- admin / portal / user
  parent_id BIGINT NOT NULL DEFAULT 0,
  code VARCHAR(64) NOT NULL,
  title VARCHAR(64) NOT NULL,
  icon VARCHAR(64) NOT NULL DEFAULT '',
  path VARCHAR(128) NOT NULL DEFAULT '',
  component VARCHAR(128) NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0,
  visible TINYINT(1) NOT NULL DEFAULT 1,
  permission_code VARCHAR(64) NOT NULL DEFAULT ''
);
```

- 后台可视化分组、排序、显隐、改图标、绑定视图；`qq-mc-web` 启动拉 `/api/admin/menus` 动态生成侧栏与顶部页签。

**可配置单据**（新增单据只配表单不写代码）：

```sql
CREATE TABLE IF NOT EXISTS sys_form_types (
  code VARCHAR(64) PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  fields_json TEXT NOT NULL,        -- 字段类型/必填/校验/可见条件
  submit_role VARCHAR(64) NOT NULL DEFAULT '',
  approve_flow_json TEXT NOT NULL,  -- 审批节点与角色
  enabled TINYINT(1) NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS sys_form_instances (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  type_code VARCHAR(64) NOT NULL,
  submitter_uuid VARCHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL,
  form_data_json TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE IF NOT EXISTS sys_form_records (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  instance_id BIGINT NOT NULL,
  actor_uuid VARCHAR(64) NOT NULL,
  action VARCHAR(24) NOT NULL,
  comment VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
```

- 内置样例：补签申请、白名单/改名申请、活动报名、违规申诉；审批通过经 IPC 下发 MC 命令或写名额，并由 QQ 侧通知本人/群。

### 4.4 玩家公开只读与脱敏

| 可公开 ✅ | 必须屏蔽 ❌ |
|---|---|
| 服务器在线人数/昵称、活动公告、倒计时 | 登录 IP、`uuid ↔ qq_openid` 绑定关系 |
| 公会榜、积分榜、成就墙、运势榜、抽卡图鉴 | 群聊/私聊正文与图片、消息记录、AI 对话 |
| 玩家档案公开项（按 `uuid` 查：皮肤/时长/成就） | 运行日志、堆栈、设置/token/API Key、成员名册与备注、违规禁言 |

- 接口分 `/api/admin/*`（强制 token）与 `/api/public/*`（白名单 GET + **后端白名单 DTO 脱敏**）；前端隐藏字段不算数。
- 公开接口带 10–30 秒缓存，使用只读 DB 账号。

---

## 5. 跨服 IPC 协议

- 传输：游戏服主动外连的数据服 WS 长连，路径 `/bridge-ipc`，握手带 `X-Bridge-Token`。
- 帧格式：`{ "id": "<requestId>", "eventId": "<uuid>", "type": "<op>", "payload": {...} }`，响应 `{ "id": "<requestId>", "ok": true, "data": {...} }`。
- 游戏服 → 数据服：`BIND_SYNC`（绑定/解绑变更）、`PLAYER_LOGIN`（登录档案）、`GAME_EVENT`（进退/死亡/聊天/命令输出，供发群）、`ONLINE_SYNC`（在线快照）、`HELLO`（重连后按 WAL `seq` 补发）。
- 数据服 → 游戏服：`BIND_COMMAND`（群「绑定 #码」校验执行）、`RUN_COMMAND`（群 `!指令`）、`CONFIG_PUSH`（文案/屏蔽词/开关配置）、`BIND_MANAGE`（网页手动增删改绑定）。
- 可靠性：`eventId` 幂等；断线期间游戏服 WAL 持久化，重连按序补发；心跳 15 秒；**进服判定永不走 IPC**，因此无超时绕过风险。

---

## 6. 数据同步与导入迁移

1. **三键归一**：所有导入导出统一到 `uuid ↔ qq_openid ↔ player_name`，沿用 `bot_mc_bindings` / `bot_mc_players` 现有列。
2. **一次性种子**：从数据服导出当前 279 条绑定（JSON/CSV）导入游戏服本地 SQLite，之后以游戏服为写权威。
3. **数据同步模块**（`data-sync`）：EasyBot 旧库、Q 群名册、CSV 导入，绑定/成员对账报告，快照导出。
4. **反向恢复**：数据服库损坏时从游戏服本地快照重建 `bot_mc_bindings` / `bot_mc_players`，QQ/玩法数据仍以数据服备份为准。

---

## 7. 安全红线

1. `QQBOT_HTTP_TOKEN` **必须非空**：现 `src/http.ts` 中 token 为空时所有 `auth: 'token'` 路由直接放行，公网开放前必须修复。
2. 公网仅经反代 + HTTPS + 限流，只暴露 `/portal`、`/me`、`/api/public/*`；管理接口留在内网或加 IP 白名单。
3. 所有权限与脱敏判定在后端；写操作全部审计进 `bot_logs`。
4. IPC token 与 DB 凭据只走环境变量，不写入仓库、不写入文档与日志。

---

## 8. 分期实施与验收

| 期 | 内容 | 验收标准 |
|---|---|---|
| 一 | 数据服加 `/bridge-ipc`；游戏服桥接进程剥离 `mcbridgehub.ts`、内置本地 SQLite + WAL，导入 279 条种子 | 本地 mock 联调通过；**停机演练**：停数据服后进服强绑定、绑定码、踢出提示、游戏内命令全部正常；恢复后 WAL 补发无重复 |
| 二 | `qq-mc-web` Vue3 门户壳 + `DataTable.vue` + 迁移 `server`/`records` 页签；`sys_users` + RBAC + 动态菜单 | 旧导航硬编码清零；菜单/角色在后台可配并即时生效 |
| 三 | 单据引擎 + 2~3 内置单据 + MC IPC 联动 | 新增单据不改代码；审批通过可下发 MC 命令并留痕 |
| 四 | `/portal` 公开只读 + `/me` 个人中心 + `data-sync` 导入中心 + 并入 `bj-portal` | 公开接口无绑定关系/IP/消息正文；导入对账一致；单网站三入口共用一套视觉 |

每期可独立上线、随时停止；生产启服与 reload 由用户决定，不在方案执行中自动进行。

---

## 9. 交付约定（每次改动都要）

1. **提交信息**：`type: 中文摘要（版本号）` + 若干 `-` 要点；不放「测试 X/X」「check/build 通过」等验证流水。
2. **增量更新包**：`npm run build` 后 tar `./dist ./public ./data/join-times.json ./CHANGELOG.md ./README.md ./deploy/schema.sql`，**排除** `public/cards`、`public/greetings`、`public/msg-media`；输出 `dist-deploy/qqbot-patch-YYYYMMDD-HHMM-update.tar.gz`，只保留最新一个。
3. **同步更新 `README.md` 功能说明**（不只是 `CHANGELOG.md`），以及插件侧 `使用说明.md` / `自研/README.md`。
