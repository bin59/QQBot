# 本地程序对接官方 QQ 机器人

在 `H:/MyProject/QQBot` 从零实现的本地机器人桥接程序：Node.js 22 + TypeScript + 官方 OpenAPI v2 + WebSocket 长连接。个人单机无需公网域名、无需小号、无需 NapCat 之类的非官方协议端。

> 技术选型说明：官方 `qq-guild-bot` SDK 最后发布于 4 年前，只覆盖旧频道 API，不支持现在的 `/v2/groups/{group_openid}/messages` 群消息和 AppAccessToken 鉴权。本项目直接按最新官方文档实现，依赖只有 `ws` 和 `dotenv`。

## 能力

| 能力 | 说明 |
| --- | --- |
| 接入方式 | WebSocket 长连接（心跳/恢复/重连）或 Webhook 回调（Ed25519 验签 + op=13 地址校验） |
| 消息场景 | 群聊 `@机器人`/全量消息、私聊；文本 / Markdown / 图片 / GIF / 视频 / 语音 / 文件 / 图文卡片 |
| 交互能力 | 引用回复、内联按钮与快捷菜单事件、事件审计（成员进出/入群申请/审核/表态） |
| 群管理 | 查群资料、机器人状态、成员列表、**按 @/昵称/时长禁言**、解禁、禁言列表与记录、入群申请审批（需机器人是群管理员） |
| 社区玩法 | 关键词词库、AI 对话（OpenAI 兼容接口）、群聊闲聊接话、防刷屏与黑名单、定时推送、RSS 订阅、群报/词云、钓鱼/抽卡/成语接龙；抽卡带 20 张程序生成的精致卡面图 |
| 多账号 | `QQBOT_ACCOUNTS` 同时跑多个机器人，独立凭证/白名单，共享数据库 |
| 回复机制 | 被动回复带 `msg_id`，过期后自动降级为主动消息；Markdown 失败自动降级纯文本 |
| 命令系统 | 前缀命令、别名、管理员权限、冷却、纠错提示、内置命令 |
| 公会玩法 | 建会 / 审批 / 捐献 / 公告 @全员 / 贡献排行；赛季制**公会战**：三路据点、战旗、军令、MVP、段位 |
| 数据存储 | MySQL 全量持久化：38 张 `bot_` 表，程序启动自动建表 |
| 网页后台 | 浏览器打开 `http://127.0.0.1:8788/`，看状态/日志/消息/事件、抽卡图鉴、发消息、管数据 |
| 本地接口 | `127.0.0.1:8788` 提供 `/health`、`/status`、`/send` 及管理 API |
| 扩展 | 支持 CommonJS 插件、`onMessage` 与 `onEvent` 钩子、按钮回调注册 |
| 安全 | 群白名单、管理员 OpenID、本地接口 Token、日志脱敏 |

## 一、开放平台准备

1. 打开 [QQ 开放平台](https://q.qq.com/)，完成主体认证，创建机器人。
2. 在机器人管理页拿到 **AppID** 和 **ClientSecret**（旧 Token 已废弃，本程序不用）。
3. 「开发基础设置 → 事件订阅与回调地址」选择 **WebSocket**。
4. 添加机器人进群：未认证主体只能添加自己是群主/管理员的群；群聊需要 `@机器人` 才会触发消息事件。
5. 建议配置服务器 IP 白名单（本地宽带出口 IP）。
6. 默认只订阅 `GROUP_AND_C2C_EVENT`（群/单聊事件）。如需 `INTERACTION` 等事件，要先在平台申请权限，否则订阅无权限事件会导致 WebSocket 被服务端关闭。

## 二、本地启动

```bash
# 1. 复制配置
cp .env.example .env
# 编辑 .env，填入 QQBOT_APP_ID / QQBOT_CLIENT_SECRET

# 2. 安装依赖（本机建议用系统 node 直调 npm-cli）
"C:/Program Files/nodejs/node.exe" "C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js" install --registry=https://registry.npmmirror.com --no-audit --no-fund

# 3. 校验配置（不联网、不需要凭证也能跑）
npm run dry-run

# 4. 类型检查 + 构建 + 测试
npm run check
npm test
npm run build

# 5. 正式启动
npm start
```

Windows 也可以双击 `start.bat`（需先构建）。开发模式：`npm run dev`。

### 在 CMD / 终端里执行命令

不想开 QQ 也能跑命令（适合临时禁言、查积分、调接口）：

```bat
npm run cmd -- "/签到" --to <群OpenID>
npm run cmd -- "/禁言 阿鱼 10m 刷屏" --to <群OpenID>
npm run cmd -- "/我的积分" --scene c2c --to <用户OpenID>

REM 不带命令进入交互模式，exit 退出
npm run cmd -- --to <群OpenID>

REM 也可以把命令用管道喂进去（一行一条）
echo /ping | npm run cmd -- --to <群OpenID>
```

- 回复直接打印在窗口里，**不会发到群里**；`/say`、`/发图` 这类「主动发送」命令仍然会真的发出去。
- 本地执行一律按管理员处理（能跑 `/禁言` 等 adminOnly 命令），执行者记为 `console`，可用 `--as` / `--name` 改。
- 群聊命令必须带 `--to <群OpenID>`；私聊用 `--scene c2c`，省略 `--to` 时以 `--as` 的身份执行。
- 加了 `--json` 输出结构化结果，方便脚本：`npm run cmd -- "/ping" --json --to <群OpenID>`。
- **Git Bash 用户注意**：Git Bash 会把 `/ping` 当路径改写，需加 `MSYS_NO_PATHCONV=1`：
  `MSYS_NO_PATHCONV=1 npm run cmd -- "/ping" --to G1`。CMD 没有这个问题。
- 构建后用 `npm run cmd:prod -- "/签到" --to G1` 直接跑 `dist/cli.js`，不需要 tsx。

### Webhook 与多账号

后台「事件订阅与回调地址」选择 Webhook 后，平台不再推网关事件，`.env` 要同步改：

```ini
QQBOT_WEBHOOK_ENABLED=true
QQBOT_WEBHOOK_HOST=0.0.0.0
QQBOT_WEBHOOK_PORT=8080        # 官方只收 80/443/8080/8443
QQBOT_WEBHOOK_PATH=/webhook
```

程序会验证 `X-Signature-Ed25519` 与 `X-Signature-Timestamp`，并处理 `op=13` 地址校验；签名不对直接 401。生产环境用 Caddy/Nginx 反代 HTTPS。

多账号用 `QQBOT_ACCOUNTS`（JSON 数组），第一项占用管理后台，其余账号关掉 HTTP 只跑机器人：

```ini
QQBOT_ACCOUNTS=[{"label":"主号","appId":"111","clientSecret":"xxx"},{"label":"小号","appId":"222","clientSecret":"yyy"}]
```

所有账号共用 MySQL、Plan 只读库和插件，白名单/管理员可按账号单独配。

> 菜单图 `public/menu.png`、`menu-2.png`、`menu-3.png` 是预生成的静态资源，`/menu [页码]` 直接发对应页，运行时无需图片库。
> 菜单由 `scripts/gen-menu.cjs` 从**真实命令注册表**自动生成（不是手写的画饼列表）；命令有增减时重新生成，生成器会校验「菜单里的命令必须真实存在、真实命令必须全部进菜单」（例外：写进脚本 `HIDDEN` 集合的命令不上海报，目前是 `ai`、`ai清空`，命令本身仍可用、`/help` 里也能看到）：
> `npm run build && node scripts/gen-menu.cjs`
> 生成脚本会顺手删掉多出来的旧分页图（页数变少时，`public/menu-N.png` 和 `scripts/menu-N.html` 会被清理），不会留下过期菜单。

## 三、网页管理后台

机器人启动后，浏览器打开 **http://127.0.0.1:8788/** 即可管理，不需要装任何前端依赖。页面是单文件、纯本地，断网也能打开。

| 标签页 | 能做什么 |
| --- | --- |
| 概览 | WebSocket 在线状态、运行时长、事件数、命令数、签到人数、倒计时数量，10 秒自动刷新 |
| 发消息 | 选群聊/私聊，从「常用目标」点标签直接切换 OpenID（可保存并加备注），发文本、Markdown 或图片/GIF/视频；媒体可点「选择文件」从本机选，也可填 URL/本地路径 |
| 命令列表 | **命令控制台**：选场景/目标、输入 `/命令` 回车执行，回复显示在页面里（不发到群里）；下方列出全部命令的别名、说明、权限和冷却 |
| 数据管理 | 查看积分榜和倒计时、删除倒计时、清空全部数据（需二次确认） |
| MC 绑定 | 查看/添加/解绑 Java 与基岩角色，按群友/角色名筛选，给任意 QQ 配置名额 |
| 公会 | 公会总览与详情：统计卡 + 列表搜索，点开看会长/加入方式/公告、成员贡献排行（发言 + 捐献分拆、进度条、游戏角色）、公告历史时间线（@全员标记）与待审批；**资料可直接改**（名字、介绍、公告、加入方式，公告可同时记进历史），成员可设/撤副会长、转让会长、移出，申请可一键同意/拒绝，公会可解散（要输全名确认）；**拉人进会**带一个可模糊搜索的群友下拉（群昵称 / 游戏角色 / OpenID 都认），能一键把官方群成员名单同步进本地库；详情下方是**公会战面板**（战况 / 阵容 / 战报 / 赛季排行 / 历史 五个子页，可开战、约战、换路、补分、提前结算，深链 `?tab=guild&wtab=roster`） |
| 消息记录 | 每条群聊/私聊消息永久入库，可按关键词（内容/昵称）、场景、起止时间检索并翻页 |
| AI 对话 | 每次调用大模型都留档：问题、回复、来源（闲聊/`/ai`/自动回复）、模型、耗时、成功或失败原因；可按群友、关键词、来源、结果、时间检索，点行看完整问答，可一键清空 |
| 事件记录 | 成员进出、入群申请、按钮交互、审核、未识别调度事件全部入库，可按类型/关键词/时间检索并翻页 |
| 群友档案 | 搜索/筛选/排序群友；**可按群聊 / 私聊分类**（下拉列出机器人见过的每个群，看谁在哪个群、各说了多少），列表直接显示「所在群」标签；**进群/退群会自动更新**（退群只标记不删档，群里仍显示「已退群」），没订阅事件也能点「同步群成员」按官方名单对账；点开看签到排名、等级、14 天活跃、常用命令、MC 绑定、最近发言与违规；可写备注/标签/收藏，一键导出 CSV（含 QQ 号、所在群与在群/退群状态，不含 OpenID）；**「从 Q群 导入」**把 qun.qq.com 的名单并进档案（补 QQ 号 / 群名片 / 入群时间 / 群内最后发言 / 群身份） |
| 抽卡图鉴 | 20 张卡面收集进度（未拥有灰显）、累计抽卡/SSR 出货/实际概率统计；**可按群友检索**（输入昵称或下拉选人）只看他一个人的收集情况；抽卡流水支持稀有度/群友筛选（带缩略图） |
| 命令统计 | 每条命令的调用记录 |
| 运行日志 | MySQL + 按天文件双存档；按级别、关键词、起止时间检索并翻页；敏感字段已脱敏 |
| 设置 | **直接改玩法参数**（闲聊开关/名字/接话概率/冷却/人设提示词、**大模型地址/Key/模型/上下文/超时/提示词**、抽卡消耗与每日次数、每日钓鱼次数），保存即生效、不用重启，还能一键「测试连接」；另可查看脱敏后的运行配置、设置/清除浏览器里的访问 Token |

如果设置了 `QQBOT_HTTP_TOKEN`，首次打开会弹出 Token 输入框；输入一次后保存在当前浏览器，也可用 `http://127.0.0.1:8788/?token=你的Token` 直接带入。页面右上角可切换浅色/深色主题。

> **隐私**：群友 OpenID 只写进数据库（`bot_members` / `bot_messages` / `bot_command_usage` / `bot_gacha_logs` / `bot_mc_bindings` 等），网页后台一律显示群友昵称，不展示 OpenID；导出的 CSV 同样不含 OpenID。命令里凡是要指定群友的地方（禁言、审批、代绑、名额、私聊提醒、`/say`）都能直接 `@他` 或写昵称，不用去查 OpenID；只有命令行工具（`npm run cmd`）和网页的「发消息目标」这类脱离消息上下文的地方才需要填 OpenID。

管理 API（都需带 `X-Local-Token`）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/overview` | 状态与脱敏配置 |
| GET | `/api/guilds?sort=&limit=` | 公会列表与总数/成员数/贡献/公告数统计，`sort=contribution\|members` |
| GET | `/api/guild/detail?id=` | 单个公会详情：成员（含游戏角色）、公告历史、待审批 |
| POST | `/api/guild/update` | 改公会资料：`{"id":7,"name":"新名字","description":"…","notice":"…","joinMode":"open\|approve","publishNotice":true,"atAll":false}`；`publishNotice` 为真时公告额外记一条历史 |
| POST | `/api/guild/member/role` | 成员身份：`{"id":7,"openid":"…","role":"vice\|member"}`，副会长最多 3 个，会长不能直接改 |
| POST | `/api/guild/member/remove` | 移出成员：`{"id":7,"openid":"…"}`，会长要先转让或解散 |
| POST | `/api/guild/member/transfer` | 转让会长：`{"id":7,"openid":"…"}`，原会长降为普通成员 |
| POST | `/api/guild/request/handle` | 审批：`{"id":7,"openid":"…","approve":true}`，同意的同时入会 |
| POST | `/api/guild/member/add` | 网页拉人进会：`{"id":7,"openid":"…"}`，已在别的公会的会被拒绝，和群里 `/公会 拉 @某人` 等价 |
| POST | `/api/guild/delete` | 解散公会：`{"id":7,"confirm":"公会全名"}`，名字不完全一致不给删 |
| GET | `/api/guild/war?guildId=` | 公会战面板一次取齐：赛季 / 段位进度 / 当前战事 / 三路比分与旗 / 出战名单 / 战报 / 历史 / 赛季排行 / 今日军令 |
| POST | `/api/guild/war/open` | 开战 `{"guildId":7,"hours":24}`；只允许会长 / 副会长 |
| POST | `/api/guild/war/reject` | 拒绝对方的约战 `{"guildId":7}` |
| POST | `/api/guild/war/signup` | 报名 `{"guildId":7,"openid":"…","lane":"center"}`，满员自动进替补 |
| POST | `/api/guild/war/cancel` | 取消某人报名 `{"guildId":7,"openid":"…"}` |
| POST | `/api/guild/war/lane` | 换路 `{"guildId":7,"openid":"…","lane":"throne"}` |
| POST | `/api/guild/war/mission` | 查 / 领军令 `{"guildId":7,"openid":"…","code":"chat20"}`，不带 `code` 只查 |
| POST | `/api/guild/war/score` | 补分 `{"guildId":7,"openid":"…","points":120,"note":"线下战绩"}`，夺旗会自动结算 |
| POST | `/api/guild/war/match` | 立即截止报名并匹配对手 `{"guildId":7}` |
| POST | `/api/guild/war/settle` | 提前结算 `{"guildId":7}` |
| POST | `/api/guild/war/season` | 开启新赛季 `{"name":"第 2 赛季"}`，当前赛季结束 |
| GET | `/api/settings` | 当前生效的玩法参数（闲聊 / 小游戏 / 自动禁言：重复刷屏 + 触发关键词）、`.env` 默认值、是否已自定义、最后修改时间 |
| POST | `/api/settings` | body `{"chat":{...},"games":{...}}` 部分更新，非法值整批拒绝（400 + `errors`），成功立即生效并写 `bot_settings` |
| POST | `/api/settings/reset` | 恢复 `.env` / 代码里的默认值 |
| POST | `/api/settings/ai/test` | 用当前保存的 AI 配置发一次最小请求，返回模型回复或错误（不落库、不改设置） |
| GET | `/api/keywords?keyword=&scope=` | 固定回复词条列表，可按触发词/回复内容和范围筛选 |
| POST | `/api/keywords` | 新增词条：`{"keyword":"群规","reply":"…","matchType":"contains","scope":"all","groupOpenid":""}` |
| POST | `/api/keywords/update` | 编辑词条：同上再加 `{"id":1}` |
| POST | `/api/keywords/toggle` | 启停词条：`{"id":1,"enabled":false}` |
| POST | `/api/keywords/delete` | 删除词条：`{"id":1}` |
| GET | `/api/custom-commands?keyword=&scope=` | 自定义命令列表（含别名，按命令名/别名/回复筛选），另返回 `takenNames`（已被内置命令占用的名字） |
| POST | `/api/custom-commands` | 新增命令：`{"name":"群规","reply":"…","scope":"all","groupOpenid":""}` |
| POST | `/api/custom-commands/update` | 编辑命令：同上再加 `{"id":1}` |
| POST | `/api/custom-commands/toggle` | 启停命令：`{"id":1,"enabled":false}` |
| POST | `/api/custom-commands/delete` | 删除命令：`{"id":1}` |
| GET | `/api/mutes?group=&limit=` | 当前禁言列表（含剩余到期时间）与最近 50 条禁言/解禁记录 |
| GET | `/api/ai/logs?user=&keyword=&source=&scene=&ok=&from=&to=&limit=&offset=` | AI 问答流水，`user` 支持昵称模糊或 OpenID 精确 |
| POST | `/api/ai/logs/clear` | 清空 AI 流水，可传 `{"before":"2026-12-01 00:00:00"}` 只删该时间之前的 |
| POST | `/api/mutes/mute` | body `{"memberOpenid":"…","seconds":600,"reason":"刷屏"}`，不传 `groupOpenid` 时自动按该成员最近发言定位群 |
| POST | `/api/mutes/unmute` | body `{"memberOpenid":"…"}`，解除禁言并撤销本地记录 |
| GET | `/api/commands` | 命令列表 |
| POST | `/api/command` | body `{"input":"/签到","scene":"group","targetOpenid":"…"}`，本地执行一条命令并返回 `{ok,handled,output}`（与网页控制台、CLI 同一套逻辑） |
| GET | `/api/logs?level=&keyword=&from=&to=&limit=&offset=` | 运行日志检索，`from`/`to` 支持 `YYYY-MM-DD` 或 `YYYY-MM-DDTHH:mm` |
| DELETE | `/api/logs` | 清空数据库中的日志（文件存档不受影响） |
| GET | `/api/messages?keyword=&scene=&user=&from=&to=&limit=&offset=` | 消息检索，返回 `total` 与当前页 |
| GET | `/api/events?type=&keyword=&from=&to=&limit=&offset=` | 事件检索，返回 `total` 与当前页 |
| GET | `/api/data` | 积分榜与倒计时 |
| POST | `/api/data/countdown/delete` | body `{"id":"..."}` 删除倒计时 |
| POST | `/api/data/reset` | body `{"confirm":"RESET"}` 清空全部数据 |
| GET | `/api/members?limit=&sort=&scene=&group=&status=` | 群友列表，`sort` 为 `messages` / `points` / `recent` / `commands`；`scene=c2c` 只看私聊过的，`group=<群 OpenID>` 只看那个群的人，`status=active\|left` 只看在群 / 已退群，都不传就是全部。每条带 `groupCount` / `groupList`（`+群名` 在群、`-群名` 已退群）/ `activeGroups` / `leftGroups` |
| GET | `/api/members/stats` | 全库群友状态（不受筛选影响）：`total` / `active`（至少还在一个群）/ `left` / `c2cOnly` |
| GET | `/api/groups` | 群目录：机器人见过的群 + 群名 + 本地建档人数，筛选下拉用（没名字的额外给 `displayName`，用 OpenID 尾号兜底） |
| POST | `/api/groups/refresh` | 逐群调官方 `GET /v2/groups/{group_openid}/info` 把群名刷进本地（最多 20 个群），返回 `updated` / `failed` |
| GET | `/api/members/search?q=&limit=&offset=&group=&scene=&status=` | 公共选人组件的数据源（就是群友档案）：群昵称 / QQ 名字 / 游戏角色 / 群名 / OpenID 都认，返回带公会归属与所在群的精简成员 + `total` / `hasMore`（`offset` 翻页）；`status` 默认 `active`（不含已退群），`all` 全要，`left` 只看已退群 |
| POST | `/api/members/sync` | 按官方 `GET /v2/groups/{group_openid}/members` 名单**对账**：新人补档、官方没有的人标成已退群。传 `{"groupOpenid":"…"}` 同步单个群，传 `{"allGroups":true}` 对齐全部群（最多 20 个），都不传默认取最近有消息的群；返回 `fetched` / `added` / `left` |
| POST | `/api/members/qun/probe` | **检查登录态**：`{"groupOpenid":"…","groupCode":"1105621074","cookie":"uin=o…; skey=@…"}`，只拉 1 页 10 人，返回 `uin` / `groupCode` / `total` / `sample`，不写库 |
| POST | `/api/members/qun/pull` | **直连 Q 群管家拉名单**：`{"groupOpenid":"…","groupCode":"1105621074","cookie":"uin=o…; skey=@…","dryRun":true,"markLeft":false,"bkn":1564303409,"curl":"curl 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members' …"}`（`bkn` 可省略；给了 `curl` 就照浏览器原样重放，Cookie 可以不填）；服务端按 qun.qq.com 网页同样的 **`st=0&end=40` 一页 41 个**（两端都算，闭区间）循环拉全员，默认最多 5000 人（`bkn` 自动由 skey 算，手填则优先用），再并进档案，返回 `pulled` / `members` / `complete` / `debug` / `result{added,updated,claimed,rejoined,left}`；`dryRun` 只算差异不写库 |
| POST | `/api/members/qun/import` | **粘贴名单导入**（不需要 Cookie）：`{"groupOpenid":"…","text":"QQ号,群名片,昵称,身份,入群时间,最后发言\n10001,南瓜,…","dryRun":true}`；`text` 可以是 JSON 数组 / `{members:[…]}` / CSV / TSV，首行有表头会自动认列 |
| GET | `/api/member/detail?openid=&scene=&group=` | 单人完整档案（签到/活跃/命令/绑定/发言/所在群等）；`group` 指定从哪个群点进来的，禁言就针对那个群 |
| POST | `/api/member/profile` | body `{"openid","scene","note","tags":[],"favorite"}` 保存备注/标签/收藏 |
| GET | `/api/member/export.csv` | 导出全部群友档案（UTF-8 BOM，Excel 可直接打开） |
| GET | `/api/gacha/cards?user=` | 完整卡池（20 张，含 id/名称/稀有度）；带 `user` 时额外返回该群友的 `stats`（累计/稀有度分布/每张卡张数） |
| GET | `/api/gacha/stats` | 抽卡总数、人数、稀有度分布、收集情况、欧皇榜 |
| GET | `/api/gacha/logs?user=&rarity=&limit=&offset=` | 抽卡流水，`user` 支持昵称模糊或 OpenID 精确匹配，另可按稀有度筛选 |
| GET | `/cards/<id>.png` | 卡面缩略图（仅白名单文件名，免 Token） |
| GET | `/api/mc/bindings?qq=` | 绑定列表，可按 QQ OpenID 筛选 |
| GET | `/api/mc/quota?qq=` | 配额列表或单个 QQ 的配额 |
| POST | `/api/mc/binding/add` | body `{"qqOpenid","platform","playerName","uuid"}` 添加绑定 |
| POST | `/api/mc/binding/delete` | body `{"id"}` 或 `{"qqOpenid","platform","playerName"}` 解绑 |
| POST | `/api/mc/quota/set` | body `{"qqOpenid","javaLimit","bedrockLimit","note"}` 设置名额 |
| GET | `/api/send/targets?scene=` | 常用发送目标，`scene` 为 `group` 或 `c2c` |
| POST | `/api/send/target/add` | body `{"scene","openid","label"}` 保存目标（同场景同 OpenID 幂等） |
| POST | `/api/send/target/delete` | body `{"id"}` 删除目标 |

「常用目标」保存在 MySQL 表 `bot_send_targets`，群聊与私聊分开存放，按使用次数与最近使用排序；在后台发送成功后次数自动 +1，未保存过的临时 OpenID 不会被自动收录。

### 从 Q 群管家补档案（QQ 号 / 入群时间 / 最后发言）

机器人拿到的只有 OpenID，官方消息与成员接口都不给 QQ 号、入群时间、群内最后发言——这些只在 [qun.qq.com 成员管理页](https://qun.qq.com/member.html) 里。后台「群友档案 → 从 Q群 导入」有两种补法：

1. **贴 Cookie 直连**（推荐）：面板里点「打开 Q群管家」（按群号直接跳 `member.html#gid=…`）→ 登录后 F12 → Network → 点任意一条 `qun.qq.com` 请求 → 复制 Request Headers 里的 `Cookie` **整行**（含 `uin` 与 `skey`）→ 粘进去（或点「直接读剪贴板」）。粘贴框下面就显示识别结果（`已识别 QQ 123456 · skey @AbC…`），缺 `uin` / 缺 `skey` 会标红并说清缺哪个。先点「检查登录」（只拉 1 页 41 人，不写库）确认登录态与群号，再「拉取并导入」。服务端按 qun.qq.com 网页**同样的 `st=0&end=40` 一页 41 个**（两端都算）循环拉到**空页**为止（接口给的 `count` 有时只是当前页条数，不当总数用；跨度再大接口会直接回空列表），默认最多 5000 人；`bkn` 默认由 `skey` 自动算（带不带 `@`、是否 URL 转义共 4 种写法都试），网页请求里那个 `bkn=` 数字也能在面板「bkn（可选）」里手填覆盖。如果一直报「no login」，用面板里「一直拉 0？改贴 cURL」：F12 → 右键 `search_group_members` → Copy as cURL (bash) 整段贴进去，服务端照浏览器原样重放（只换每页 `st/end`），Cookie 框就可以空着。Cookie 只在这一次请求里用，不落库、不进日志；勾「记住 Cookie」只存在本机浏览器 `localStorage`。
2. **粘贴名单**：把成员列表复制/导出后整段贴进「② 粘贴成员列表」，认 JSON 数组、`CSV`、`TSV`，首行有表头会自动认列。适合不想给 Cookie，或者只想补几个人。

合并规则（`importQunMembers`）：

| 情况 | 处理 |
| --- | --- |
| 本地已经记过这个 QQ 号 | 直接更新昵称 / 群名片 / 入群时间 / 最后发言 / 身份 |
| 本群有同名**群名片**、且还没绑 QQ 号 | 认领这条老档案（`claimed`），把 OpenID 和 QQ 号对上 |
| 群名片对不上、但 QQ 昵称唯一匹配 | 同样认领 |
| 都没有 | 新建 `qun:<QQ号>` 档案（发言 0，等他说话后按名字合并） |

- 只补空字段，**不覆盖**已有发言数、签到积分、备注、标签；`bot_member_groups` 里的 `in_group=1` 会把「已退群」改回在群（`rejoined`）。
- 勾「名单里没有的标成已退群」才会对账删人；直连模式下只有真拉到完整名单（`complete`）才生效，半截名单不会误标。
- 默认勾「只预览不写库」，先看新增 / 认领 / 更新各多少，确认了再取消勾选跑一次。

### 给本地程序发消息（HTTP）

默认只监听 `127.0.0.1:8788`。如果设置了 `QQBOT_HTTP_TOKEN`，所有请求都要带 `X-Local-Token`。

```bash
# 健康检查
curl http://127.0.0.1:8788/health

# 发主动群消息
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"group","openid":"群OpenID","content":"服务器状态正常"}'

# 被动回复某条消息（msg_id 有效期 60 分钟）
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"group","openid":"群OpenID","msg_id":"事件里的d.id","msg_seq":1,"content":"收到"}'

# Markdown 消息
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"c2c","openid":"用户OpenID","msg_type":2,"markdown":"## 标题\n正文"}'

# 发图片 / GIF：直接给本地路径或公网 URL（自动上传，无需图床）
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"group","openid":"群OpenID","media_path":"D:/pics/cat.gif"}'
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"group","openid":"群OpenID","media_url":"https://example.com/a.webp"}'

# 发视频：扩展名自动识别为 file_type=2，也可显式指定 media_type
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"group","openid":"群OpenID","media_url":"https://example.com/clip.mp4"}'
```

`/send` 字段：

| 字段 | 说明 |
| --- | --- |
| `scene` | `group` 或 `c2c` |
| `openid` | 群 OpenID 或用户 OpenID（与 AppID 绑定，不能跨机器人复用） |
| `content` | 文本，`msg_type=0`（默认） |
| `markdown` | Markdown 内容，`msg_type=2` |
| `file_info` | 富媒体文件信息，`msg_type=7`；给定后直接用，不再上传 |
| `media_path` / `media_url` / `media_base64` | 媒体来源，自动识别图片/视频后上传，三选一 |
| `image_path` / `image_url` / `image_base64` | 兼容旧字段，等价于 `media_*` |
| `video_url` / `video_path` / `video_base64` | 兼容字段，等价于 `media_*`（显式 `media_type` 更稳） |
| `media_type` | `image` / `video` / `audio` / `file`；不填则按扩展名/魔数猜 |
| `msg_id` / `event_id` | 被动回复用 |
| `msg_seq` | 同一 `msg_id` 多次回复时递增，避免去重失败 |

**发媒体要点**（`msg_type=7` 富媒体）：
- 图片和视频都是先上传拿到 `file_info`（有有效期 `ttl`，过期需重传），再用它发消息。本程序把两步合成一步。
- 图片支持 png/jpg/jpeg/gif/webp/bmp/avif/tiff（GIF 在客户端会动），视频支持 mp4/mov/m4v/webm/mkv/avi/flv/wmv/mpeg/3gp。
- 类型自动识别：本地文件看扩展名，base64 看魔数（`ftyp`/EBML/RIFF），公网 URL 看扩展名；猜不到按图片处理，可用 `media_type` 强制指定。
- 来源支持三种：公网 URL、本地路径（≤5MB，走 base64 直传）、纯 base64（不带 `data:` 前缀也可以）。
- 单聊和群聊上传接口不互通：给群发就用 `scene:"group"` 上传，别混用。
- base64 直传上限 5MB；更大的图片/视频请用公网 URL 上传（本地大文件没有公网地址时发不出去）。

## 四、群内命令

**榜单都是 markdown + 网页式按钮**：积分榜、南瓜币、在线榜、阵亡榜、击杀榜、玩家列表、公会排行、公会战战报 / 排行榜统一用 markdown 排版（标题 / 引用统计 / 加粗名字 / 等宽数值 / 分割线），下面挂两行指令按钮——`«首页 / ‹上页 / 页码 / 下页› / 末页»` 翻页，`🎃南瓜 / ⏱在线 / 💀阵亡 / ⚔击杀 / 👥玩家 / 🏆积分 / 🏰公会 / 🔥战报` 一键跳到别的榜。点按钮等于发一条 `/命令 页码`，像网页按钮一样直接翻，不用手打。

**按钮标签为什么这么短**：QQ 客户端会用省略号截断「图标 + 3 个中文字」以上的标签，所以全部压到「图标 + 2 字」；构造消息时还会按显示宽度（emoji / 中文算两格）自动兜底截断到 8 格。

**图片**：按钮里不能放图片（官方按钮只有文字标签），但 **markdown 正文可以内嵌公网图片**，语法 `![晨光 #600px #240px](https://…)`，QQ 平台会下载转存；也可用 `qqbot-media://` 引用已上传素材。早安配图就是这么做的，见下方 `/早安图`。
**按钮权限说明**：这里用的是**内嵌指令按钮**（actionType=2），不用去后台申请「消息按钮模板」。发送走三级降级——① Markdown + 按钮（最漂亮）→ ② Markdown 没权限就用**纯文本 + 按钮**（按钮照样能点、能翻页）→ ③ 连按钮都发不出去才退回纯文本。发 `/按钮自检` 可在群里实测到哪一级，并按提示处理。要想 Markdown 卡片样式，去 q.qq.com 后台申请 Markdown 能力（每月 15-20 号审核）。

| 命令 | 说明 |
| --- | --- |
| `/help` | 命令列表 |
| `/menu`（`/菜单`） | 发指令菜单图，`/menu 2`、`/menu 3` 翻页（共 3 页 89 条，**全部注册命令都在图上**，描述里带常用别名如 `（/余额）`，发图失败回退文本） |
| `/fix <输错的指令>`（`/纠错`） | 指令纠错；输错命令时也会自动提示最接近的正确指令 |
| `/ping` | 测试在线 |
| `/id` | 查看当前群/用户 OpenID（用于填白名单） |
| `/id <关键词>` | 查玩家库：游戏 ID ↔ 中文昵称 ↔ UUID（含基岩 `.` 前缀） |
| `/search <关键词>`（`/搜索`） | 本地搜索：玩家库 + 入库的群消息记录 |
| `/config`（`/群设置`，管理员） | 查看/设置本群：欢迎语开关与文本 |
| `/config welcome on\|off` | 开关本群入群欢迎 |
| `/config text 欢迎语` | 设置本群欢迎语（最多 200 字） |
| `/echo 内容` | 复读 |
| `/md [内容]` | Markdown 回复；不带内容时发效果展示卡 |
| `/md模板 [名字]`（`/mdtpl`） | Markdown 模板：`show` `checkin` `rank` `luck` `notice` `status` `meme` `error`；不带名字看目录 |
| `/发图 <图片URL\|本地路径>`（`/image`、`/发gif`） | 发图片 / GIF / WebP；本地路径仅管理员可用 |
| `/发视频 <URL\|本地路径>`（`/video`） | 发视频（mp4/mov/webm 等），本地 ≤5MB |
| `/发媒体 <URL\|本地路径>`（`/media`） | 通用入口，按扩展名自动识别图片或视频 |
| `/发语音 <URL\|本地路径>`（`/voice`） | 发 silk/mp3/wav/ogg 语音条（`file_type=3`） |
| `/发文件 <URL\|本地路径>`（`/file`） | 发任意格式文件卡片（`file_type=4`） |
| `/引用 <消息ID> <内容>`（`/quote`） | 引用回复，ID 来自消息事件的 `ext.msg_idx` |
| `/撤回 [序号]`（`/recall`） | 撤回机器人自己发的消息：**不带参数撤最近一条**，`/撤回 2` 撤倒数第 2 条；也可以直接引用那条消息发 `/撤回`（不用记 ID） |
| `/撤回列表`（`/撤回记录`） | 看本会话最近 10 条机器人消息（时间 + 摘要），照序号撤回 |
| `/按钮 <文本>\|标签=命令,…`（`/keyboard`） | 发带指令按钮的消息，点击自动填入命令 |
| `/按钮自检`（`/keyboardtest`、`/键测`） | 诊断按钮：逐一测简单/榜单同款按钮 × Markdown/纯文本 4 种组合，把每种的 `✅` 或 `❌ code=<官方错误码>` 回群里，一次定位卡在哪 |
| `/卡片 标题\|描述\|https链接\|https封面`（`/tuwen`） | 发 `msg_type=8` 图文卡片 |
| `/解析`（`/card`、`/b站`） | 解析群里的**小程序卡片**：引用那张卡片发 `/解析`，按标题反查 B 站视频并给出 BV 链接；也可以 `/解析 <标题>` 直接搜 |
| `/status` | 运行状态（管理员） |
| `/say [@群友\|昵称] <内容>` | 主动发消息（管理员）：不带目标发到当前会话；`/say @阿鱼 内容` 私聊他；`/say group 本群 内容` 发本群；`/say group <群OpenID> 内容` 发指定群 |
| `/签到`（`/qd`） | 每日签到，连续签到有额外积分 |
| `/积分榜 [页码]`（`/rank`） | 积分排行，每页 10 名、有多少人列多少页，带跨榜跳转按钮 |
| `/我的积分` | 查看自己的积分 |
| `/倒计时 名称 YYYY-MM-DD` | 创建倒计时；`/倒计时` 查看，`/倒计时 删除 名称` 删除 |
| `/骰子 3d6` | 掷骰子，支持 `次数d面数`，直接 `/骰子` 掷 1d6 |
| `/猜拳 石头\|剪刀\|布` | 猜拳 |
| `/硬币` | 抛硬币 |
| `/抽签` | 随机抽签 |
| `/运势` | 每日运势，同一用户当天固定 |
| `/随机数 [最小值] [最大值]` | 随机整数，默认 1-100 |
| `/一言` | 随机来一句话 |
| `/绑定 java\|bedrock 角色名 [UUID]` | 绑定 MC 角色，各平台默认 1 个名额 |
| `/解绑 java\|bedrock 角色名` | 解绑自己的角色 |
| `/我的绑定` | 查看自己的绑定与名额 |
| `/绑定列表 [@某人]` | 查看全部绑定（管理员） |
| `/名额 [我\|@某人\|昵称\|OpenID] java 数量 [bedrock 数量]` | 查看/设置任意群友的名额（管理员），只写 `/名额` 查自己 |
| `/代绑 [我\|@某人\|昵称\|OpenID] java\|bedrock 角色名 [UUID]` | 给指定群友绑定（管理员） |
| `/强制解绑 [我\|@某人\|昵称\|OpenID] java\|bedrock 角色名` | 解绑指定群友的角色（管理员） |
| `/南瓜币 [页码]`（`/富豪榜`） | 南瓜币排行榜，每页 10 人、**有多少列多少页**（不再截断 50 名），基岩玩家标 `·基岩`；markdown + 翻页 / 跳转按钮 |
| `/我的南瓜币`（`/余额`） | 查自己绑定角色的余额与排名（先 `/绑定`） |
| `/在线榜 [页码]`（`/时长榜`） | 累计在线时长排行（含挂机，在线中的这次按当前时间算），附登录次数 |
| `/阵亡榜 [页码]`（`/死亡榜`） | 阵亡次数排行，括号里是被玩家击杀的次数 |
| `/击杀榜 [页码]`（`/击杀排行`） | 击杀排行 = 玩家击杀 + 怪物击杀，括号里是其中的玩家击杀 |
| `/玩家 <游戏ID>`（`/查玩家`） | 玩家档案：余额与排名、累计在线时长、登录次数、怪物/玩家击杀、阵亡、平均延迟、首次加入；Java 角色会再补一张渲染好的皮肤图；也认中文昵称，基岩角色可不带前导点 |
| `/玩家列表 [页码]`（`/列表`、`/名单`） | 服务器玩家名单，按最近在线排序、在服的排最前；每页 15 人、**有多少列多少页**，带最近在线时间与累计时长 |
| `/在线`（`/谁在线`） | 当前在服玩家、已在线时长、实时延迟 |
| `/服务器`（`/服况`、`/tps`） | Plan 采集的服务器状况：TPS、MSPT、CPU、内存、实体、区块、玩家数与今日活跃 |
| `/公会`（`/guild`、`/clan`、`/工会`、`/帮会`） | 公会系统总入口：不带参数时在公会里发名片、没公会就发用法；子命令见下 |
| `/公会菜单`（`/公会帮助`、`/公会用法`、`/guildmenu`） | 固定入口，随时看完整用法清单；`/公会 菜单`、`/公会 帮助` 同样有效 |
| `/公会 创建 <名字>` | 建公会（2~16 字、名字唯一），创建者直接是会长；**默认需审批**，一人只能在一个公会 |
| `/公会 加入 <名字>`（`/申请`） | 自由加入的公会直接进；审批制的转为待审申请 |
| `/公会 信息 [名字]`（`/名片`） | 公会名片：会长与副会长（Q 群昵称）、人数、总贡献、加入方式、建立日期、**完整介绍**、公告、待审批数；不带参数直接 `/公会` 时介绍只显示摘要；没写介绍会提示怎么添加 |
| `/公会 介绍 [文本]`（`/公会 简介`、`/公会 desc`） | 不带参数看全文；带文本由会长 / 副会长设置公会介绍（最多 500 字），`清空` 删掉。介绍是长期说明，公告是最新动态，两者分开存 |
| `/公会 成员 [名字]` | 成员名单：会长 / 副会长 / 成员，带游戏 ID（若已 `/绑定`）与贡献 |
| `/公会 列表 [页码]`（`/排行`） | 公会排行榜，按人数再按总贡献，每页 10 个 |
| `/公会 捐献 <积分>` | 把自己签到的积分捐给公会，贡献同步增加 |
| `/公会 审批` | 待审批申请列表（会长 / 副会长） |
| `/公会 同意 [序号\|@某人]`（`/通过`） | 通过申请，默认处理第一个（会长 / 副会长） |
| `/公会 拒绝 [序号\|@某人]` | 拒绝申请（会长 / 副会长） |
| `/公会 拉 @某人`（`/邀请`） | 直接把人拉进公会，跳过审批（会长 / 副会长） |
| `/公会 踢 @某人` | 踢人：动不了会长，副会长只有会长能动（会长 / 副会长） |
| `/公会 副会长 @某人`（`/任职`） | 任命副会长，最多 3 个（会长） |
| `/公会 撤职 @某人`（`/撤副会长`） | 副会长降为普通成员（会长） |
| `/公会 转让 @某人` | 把会长转给公会里的成员，自己降为普通成员（会长） |
| `/公会 公告 <文本>` | 设置公会公告；前面加 `@全员` 会逐个 @ 公会所有成员（如 `/公会 公告 @全员 集合`），`/公会 公告 清空` 清掉（会长 / 副会长） |
| `/公会 公告历史 [页码]`（`/公会 历史公告`） | 历次公告，最新在前、每页 5 条，谁都能看 |
| `/公会 模式 自由\|审批` | 切换加入方式（新公会默认审批，可改成直接进；会长 / 副会长） |
| `/公会 退出` | 退出公会；会长要先转让或解散 |
| `/公会 解散 确认` | 解散公会，清空成员与贡献（会长，必须带「确认」） |
| `/公会战`（`/guildwar`、`/gwar`、`/会战`） | 公会战总览：本会段位、赛季积分、当前比分与三路战况；没有战事时给开战入口 |
| `/公会战菜单`（`/公会战帮助`、`/gwarhelp`） | 公会战完整用法清单（规则、战功来源、奖励、段位线） |
| `/公会战 报名 [前哨\|主阵\|王座]`（`/出战`、`/应战`） | 报名出战并选路，最多 8 人首发，满了自动进替补；报名截止前可改 |
| `/公会战 取消报名`（`/退赛`） | 退出本场报名（开打后不能退） |
| `/公会战 阵容`（`/名单`、`/lineup`） | 三路名单：谁在哪一路、各多少战功，替补单列 |
| `/公会战 换路 前哨\|主阵\|王座`（`/换线`、`/lane`） | 换到另一路，只影响之后的战功 |
| `/公会战 开战 [小时]`（`/宣战`、`/start`） | 开一场报名 N 小时（默认 24、最长 168）的战事，截止自动匹配（会长 / 副会长） |
| `/公会战 约战 <公会名>`（`/挑战`、`/challenge`） | 指定对手约战；对方 `/公会战 拒绝` 就不打（会长 / 副会长） |
| `/公会战 军令`（`/任务`、`/mission`） | 今日三条军令与进度；`/公会战 军令 1` 按序号领战功（只算首发） |
| `/公会战 战报 [页码]`（`/记录`、`/log`） | 战功流水：报名、夺旗、MVP、结算逐条列 |
| `/公会战 结算`（`/结束`） | 按当前比分提前结算（会长 / 副会长） |
| `/公会战 赛季` | 赛季剩余时间、段位、胜平负、连胜、赛季战旗 |
| `/公会战 排行 [页码]`（`/榜`） | 本赛季公会积分榜 |

> 这几个命令的数据全部来自 **Plan 插件的只读库**（`QQBOT_PLAN_DB`，默认 `plan`），机器人不连服务器进程、不需要 RCON，也不写 Plan 的任何表。
> 南瓜币余额取 `plan_extension_graph_economyvault_playerbalanceovertime` 里**每个玩家最新一条采样**（Plan 按自己的间隔记录，通常几分钟一次），所以和刚在游戏里花掉的钱可能差几分钟；
> 从没被采样过的玩家会显示「还没有南瓜币采样数据」。`/在线` 用 `plan_sessions.session_end` 为空/0 判断，服务器崩溃没闭合的会话可能短暂多算，Plan 下次采样后自愈。
> `/玩家列表` 按「在服 > 最近上线」排序，有多少人列多少页；玩家改过名或换过 UUID 会各占一行（Plan 按 UUID 记人），找具体的人用 `/玩家 <名字>`。
> 三个排行榜都从 `plan_sessions` 聚合：在线时长 = `SUM(session_end - session_start)`（**含挂机**），阵亡 = `SUM(deaths)`，
> 击杀 = `SUM(mob_kills) + plan_kills 里该玩家作为 killer 的次数`；只列有数据的玩家，同样每页 10 人、有多少列多少页。
> 中文昵称走 `plan_nicknames`，基岩角色在库里带前导点（`.Player123`），输入时不带点也能匹配到。
> `/玩家` 的皮肤按 UUID 依次查 LittleSkin（`QQBOT_SKIN_API`，默认 `https://littleskin.cn`）和 Mojang，取到 64×64 材质后在本地渲染成正视图 PNG 再发送，结果缓存 30 分钟；缓存过期只做一次校验，材质地址（内容哈希）和模型都没变就沿用旧纹理与旧图，不重新下载、不重新渲染；
> 用 `QQBOT_SKIN_ENABLED=false` 可关掉。**基岩版皮肤只存在玩家客户端**，Floodgate 的虚拟 UUID 在服务端拿不到材质，所以 `/玩家` 对基岩角色只发文字并说明。

签到与倒计时数据保存在 MySQL（见「六、数据库存储」），旧 JSON 会在首次启动时自动迁移。机器人被拉进群时会自动发欢迎语，可用 `QQBOT_WELCOME_ENABLED=false` 关闭，或用 `QQBOT_WELCOME_TEXT` 自定义。

群主/群管理员自动拥有管理员权限；也可以在 `QQBOT_ADMIN_USERS` 里配置用户 OpenID。

### 指定群友的三种写法

凡是要点名某个人的命令（`/禁言`、`/解禁`、`/审批`、`/代绑`、`/强制解绑`、`/名额`、`/提醒`、`/say`），都支持这三种写法，不用先去查 OpenID：

| 写法 | 例子 | 说明 |
| --- | --- | --- |
| @他 | `/禁言 @阿鱼 10m 刷屏` | 最准，重名也不会搞错；推荐 |
| 昵称 | `/禁言 阿鱼 10m 刷屏` | 回库查 `bot_members`，先精确匹配再模糊匹配 |
| OpenID | `/禁言 C76CA16F… 10m` | 32 位 OpenID 原样识别，脚本/命令行里用 |

- 昵称重名时会直接告诉你「有 2 位群友都叫 XX，请改用 @他」，不会随便挑一个。
- 找不到昵称会提示「先用 /群成员 看看」，`/群成员` 现在只列昵称，不再甩一串 OpenID。
- `我` / `自己` 表示发命令的人；`本群`（`/say`、`/提醒` 里）表示当前群。

### 社区功能与工具

| 命令 | 说明 |
| --- | --- |
| `/词条加 关键词\|回复\|[匹配方式]`（管理员） | 添加全局词条；匹配方式 `exact/contains/prefix/regex`，默认 `contains` |
| `/词条群加 …`（管理员） | 只在当前群生效的词条 |
| `/词条删 <id>` / `/词条列表` | 删除词条 / 查看全部词条；**触发词、回复、匹配方式、全局/本群范围、启停和增删改都能在网页「固定回复」页配置**，改完立即生效 |
| `/ai <问题>` / `/ai清空` | AI 对话（先在网页「设置」页填接口地址/Key/模型并启用，或配 `QQBOT_AI_*`），带个人会话历史；这两条**不上群菜单图**，只在 `/help` 里出现 |
| `/config chat on\|off`（管理员） | 开关本群闲聊接话；`/config` 里能看到当前是「跟随全局」还是单独开关 |
| `/防刷 开\|关 [频率] [重复] [warn\|silent\|mute] [禁言秒]`（管理员） | 防刷屏：每分钟条数、重复告警阈值、黑名单、处置动作；**连续重复与触发关键词自动禁言在网页「设置」页配** |
| `/黑名单 加\|删\|列表 [词]`（管理员） | 群级关键词黑名单 |
| `/违规记录`（管理员） | 查看本群防刷屏命中记录 |
| `/禁言 @群友 [时长] [原因]`（管理员） | 按 @ 或昵称禁言，时长支持 `1s` / `30s` / `10m` / `2h` / `1d` / `30d`（默认 10 分钟，最短 1 秒；**QQ 官方单次上限 30 天**，填更多会被本地拦下），会记原因；也可直接填 OpenID。群主/管理员也能提交，能否成功由 QQ 群权限决定 |
| `/解禁 @群友` / `/解禁 全部`（管理员） | 解除单人禁言或清空本群所有禁言 |
| `/禁言列表` / `/禁言记录`（管理员） | 查看当前禁言（含剩余时间、原因）与最近 20 条禁言/解禁记录 |
| `/群信息`（管理员） | 查群资料与机器人群内状态 |
| `/入群申请`（管理员） | 拉取待审批申请（只显示昵称与申请ID）；`/审批 @群友 approve\|decline [申请ID]`，也认昵称或 OpenID |
| `/群成员 [数量]`（管理员） | 拉取群成员列表（只显示昵称，方便直接 @ 或写名字） |
| `/提醒 [@群友\|昵称\|group 本群] 2026-12-04T10:00 内容` | 一次性定时提醒；不填目标即当前会话，写 `@某人` / 昵称则私聊提醒他 |
| `/早安` | 立刻发一条早安（44 条内置文案随机，元气/治愈/搞怪/生存服梗/天气/文艺六类） |
| `/早安开 [08:00]`（管理员） | 开启本群每日早安，默认早上 8 点，每天随机一条、不重样 |
| `/早安关`（管理员） | 关闭本群每日早安 |
| `/早安图 https://…`（管理员） | 给早安内嵌配图，多个 HTTPS 链接用逗号隔开会每天随机选一张；`/早安图 off` 取消 |
| `/每天 HH:MM 内容` / `/每分 N 内容` | 每日/周期任务 |
| `/任务列表` / `/任务删 <id>` | 查看/删除定时任务 |
| `/订阅 <RSS_URL> [关键词]` / `/订阅列表` / `/订阅删 <id>` | RSS/Atom 订阅，每 10 分钟拉新条目发到当前会话 |
| `/天气 [城市]` | 查天气，接口可用 `QQBOT_TOOL_WEATHER_URL` 自定义（`{city}` 占位） |
| `/翻译 <目标语言> <文本>` | 翻译，默认 MyMemory，可用 `QQBOT_TOOL_TRANSLATE_URL` 自定义 |
| `/搜索 <关键词>` | 需配置 `QQBOT_TOOL_SEARCH_URL`（支持 `{q}` 占位） |
| `/群报` / `/词云` | 群聊日报与热词 Top 20（文字柱状图） |
| `/钓鱼` / `/抽卡` / `/成语 <四字>` / `/真心话` / `/我的战绩` | 小游戏，数据入库；钓鱼与签到共用同一份积分；默认钓鱼每天 5 次、抽卡每天 3 次（网页后台「设置」页可改） |
| `/抽卡` | 20 张卡池（N×7 / R×6 / SR×5 / SSR×2），发卡面 PNG + 说明；**默认每次 10 积分、每天最多 3 次**（东八区 0 点重置，可在网页后台调整）；概率 N 50% / R 30% / SR 19.5% / **SSR 0.5%**，SSR 额外庆祝文案 |

**抽卡卡面**：20 张图在 `public/cards/`，由 `scripts/gen-cards.cjs` 用 HTML/SVG + Edge headless 批量生成，四种稀有度各有配色与独立图标。卡池唯一数据源是 `src/features/games.ts` 的 `GACHA_CARDS`，改卡池后执行：

```bash
npm run build && node scripts/gen-cards.cjs
```

卡面作为静态资源随部署包走，云端无需 Edge；发图失败自动回退纯文本。

**抽卡记录**：每次 `/抽卡` 写入 `bot_gacha_logs`（含群友、卡牌、稀有度、时间），可在网页后台「抽卡图鉴」看收集进度、实际出货率与流水；发图失败也照常记录，卡牌不会丢。

**积分只有一份**：签到与钓鱼都加在 `bot_checkins.points`，`/我的积分`、`/积分榜`、群友档案、抽卡消费全看这个余额；每日钓鱼/抽卡次数存在 `bot_game_stats` 的 `fishDay` / `fishCount`、`gachaDay` / `gachaCount`，跨天自动归零。老库启动时会把历史 `game_stats.coins`（旧钓鱼积分）一次性并入积分账户（`bot_meta.points_unified` 幂等）。花掉的积分累加到 `spent_points`，等级按「当前 + 已花」计算，不会因为抽卡掉级。

**等级经验**：发言 ×1 + 签到积分 ×2 + 命令 ×3，**钓鱼积分只按 20% 折算**（`fish_points` 单独记来源），所以钓鱼攒分快但不会把等级冲太高；等级按经验平方根增长。

> **自动禁言**：同一人连发 5 条完全相同的内容（相邻间隔 30 秒内），或消息里包含网页配置的任意一个触发关键词，直接禁言 **300 秒（5 分钟）**。
> 这是全局规则，优先于 `/防刷` 里的 `warn` / `silent` 动作；重复次数、关键词列表和秒数都在网页「设置」页 →「自动禁言（重复刷屏 / 触发关键词）」改（2~50 次 / 最多 50 个关键词 / 1~2592000 秒），关掉开关就只留原防刷逻辑。关键词留空表示不启用；英文不分大小写，命令不会被误伤。
> 命中后写 `bot_mod_violations` 和 `bot_mutes`（操作人记「防刷屏」），所以 `/禁言列表` 与网页后台能看到系统禁言，并重新计数，不会连着几条都罚。
>
> 禁言在网页后台也能操作：群友档案里点开任意群友，填时长（`1s` / `10m` / `2h` / `1d` / `30d`，留空默认 10 分钟，单次最长 30 天）+ 可选原因即可禁言或解禁，页面底部「当前禁言」列出全部在场禁言。禁言记录存在 `bot_mutes`，同时作为审计日志。群主和管理员也能选中，接口拒绝时会翻译成中文原因（如 50105002 表示超时长上限/对方是管理员）。
>
> 官方不允许机器人撤回他人消息，所以防刷屏的动作只有 `warn`（提醒）、`silent`（静默记录）、`mute`（禁言）。禁言与入群审批要求机器人是群管理员，否则官方返回 40062003 / 11243。部分成员管理接口需要官方内邀白名单。
>
> 官方 `message_id` 不会显示在 QQ 客户端里，所以 `/撤回` 默认撤**本会话最近一条**机器人消息；机器人自己留了最近 200 条（仅内存，重启清空）。撤回窗口以官方限制为准（一般 2 分钟内），超时会原样返回 QQ 的报错。

### 群聊闲聊（接普通聊天）

以前机器人只认命令，现在普通聊天也能接话。触发规则（按优先级）：

| 情况 | 行为 |
| --- | --- |
| 被 @（只认官方的 `is_you`，@ 别人不会被误判） | 一定回 |
| 消息里叫到 `QQBOT_CHAT_NICKNAME`（默认「大肥鱼」）/「本鱼」/「鱼鱼」 | 一定回 |
| 其他普通聊天 | 按 `QQBOT_CHAT_RATE`（默认 0.08）概率接一句，且同一群两次随机接话至少隔 `QQBOT_CHAT_COOLDOWN`（默认 60 秒） |
| 同一个人 | 两次被回至少隔 `QQBOT_CHAT_USER_COOLDOWN`（默认 180 秒），防止被追着刷 |

不接的消息：命令（`/` 开头）、`.list` 这类控制台指令、`🖥 …进入/退出…服` 系统播报、纯图片/语音（没文字）、超过 300 字的长文。

回复来源分两层：配好大模型（网页「设置」页或 `QQBOT_AI_*`）就走大模型（失败自动退回台词），没配就用内置台词表（打招呼、被夸、被骂、求安慰、问身份、说饿、告别等意图各有一组短句），所以**不配密钥也能说话**。

**这些参数都能在网页后台「设置」页改**（接话开关、机器人名字、随机接话概率、群/个人冷却、是否用大模型、人设提示词，以及下面「自动禁言」的重复次数/触发关键词/禁言秒数），保存即生效、不用重启；值存 `bot_settings`，重启后仍按网页里的值跑，`.env` 只在没改过时作默认值。

**固定回复（关键词自动回复）在网页「固定回复」页配**：每条可设触发词、回复内容（支持多行）、匹配方式（包含 / 完全相同 / 开头 / 正则）、全局或仅本群（本群要填群 OpenID），并能编辑、启停、删除、按词筛选。机器人侧的 10 秒词条缓存会在网页改动后立刻清空，不用重启；命令 `/词条加` 那套照常可用。

**自定义命令在网页「自定义命令」页配**：填命令名（不用带 `/`）和回复内容，群里发 `/命令名` 就回。可填多个别名（逗号/空格/换行隔开，最多 12 个），`/主名` 和每个 `/别名` 都回同一段内容、共用命中计数。名字和别名都是 2~32 字，**不能占用已有命令**（含别名，如 `/签到`、`/help`），也不能跟别的自定义命令或其别名撞车；可设全局或仅本群，支持编辑、启停、删除、按名字/别名/回复筛选。它只接管没被注册过的名字，已有命令永远优先；改完立即生效。自定义命令不进群菜单图（菜单是静态生成的），`/help` 也只列内置命令。

### 大模型接入（网页可配）

「设置」页的「大模型接入」区块能改：启用 AI、自动回复普通消息、接口地址（OpenAI 兼容，如 `https://api.deepseek.com/v1`）、模型、上下文轮数、超时（秒）、系统提示词（`/ai` 用；闲聊另有自己的人设）。

- **Key 只写不改**：接口永远不回明文，只回 `apiKeySet` 与掩码（如 `sk-****3456`）；输入框留空 = 保持原值，要清空得点「清除已保存的 Key」再保存。
- 填好可点「测试连接」：先按当前表单保存，再用新配置发一次最小请求，成功会回显模型的原话，失败直接把接口报错显示出来，不用等群里试。
- 启用 AI 但没配 Key 会被拒绝保存，避免开了开关却所有回复都失败；`/ai` 也会提示去网页里配。
- **命令不会触发自动回复**：`/签到`、`@机器人 /签到`（这一条原文不以 `/` 开头，最容易漏）、`.list` 这类控制台指令、`🖥 …进入/退出…服` 播报、群里分享的小程序卡片，AI 都不接，只由 router 回命令结果，避免一次命令回两条。
  实现上 `shouldIgnore()` 在 `src/text.ts`，闲聊插件和 AI 自动回复共用同一套判断，不会两处规则跑偏。
- 闲聊用不用 AI 是另一层开关（「群聊闲聊 → 用大模型回复」），关掉就只用内置台词，不受这里影响。

**每次调用都会留档**：成功和失败都写进 `bot_ai_logs`（问题、回复、来源、模型、耗时；失败时存接口报错原文），后台「AI 对话」页可以按群友、关键词、来源、结果、时间检索，点开看完整问答。`/ai清空` 只清该群友的对话上下文，不删这份流水。

群级开关：管理员发 `/config chat off` 关掉本群闲聊，`/config chat on` 打开，`/config` 能看到当前是「跟随全局」还是单独开关。全局 `QQBOT_CHAT_ENABLED=false` 则所有群都不接话。相关变量见 `.env.example`：`QQBOT_CHAT_ENABLED` / `QQBOT_CHAT_NICKNAME` / `QQBOT_CHAT_RATE` / `QQBOT_CHAT_COOLDOWN` / `QQBOT_CHAT_USER_COOLDOWN` / `QQBOT_CHAT_USE_AI` / `QQBOT_CHAT_PROMPT`。

### MC 角色绑定

一个 QQ 默认可绑 **1 个 Java 角色 + 1 个基岩角色**；同一个角色只能被一个 QQ 占用。管理员可以给任何人（包括自己）单独改名额，填 `我` 代表自己，也可以直接在群里 `@对方` 填目标。

```text
@机器人 /绑定 java Steve              # 自己绑定 Java 角色
@机器人 /绑定 bedrock 小石头           # 自己绑定基岩角色
@机器人 /我的绑定                     # 看名额和已绑角色
@机器人 /名额 @某人 java 3 bedrock 2   # 管理员给对方改名额
@机器人 /名额 我 java 2                # 管理员给自己改名额
@机器人 /代绑 @某人 java Alex          # 管理员代绑
@机器人 /强制解绑 @某人 java Alex      # 管理员强制解绑
```

UUID 可留空；Java 可填标准 UUID，基岩可填 XUID 或 Floodgate UUID。名额上限 `0` 表示禁止该平台绑定。全局默认名额由 `QQBOT_MC_DEFAULT_JAVA` / `QQBOT_MC_DEFAULT_BEDROCK` 控制，单独配置的 QQ 不受默认值影响。网页后台「MC 绑定」页可同样操作。

> 绑定关系存在 `qqbot` 库，MC 插件若需要读取，直接连同一个 MySQL 查 `bot_mc_bindings` 表即可（字段：`qq_openid`、`platform`、`player_name`、`uuid`）。

### 公会系统

公会完全跑在机器人自己的 MySQL（`bot_guilds` / `bot_guild_members` / `bot_guild_requests` / `bot_guild_announcements`），**不写 Plan、也不进游戏**：游戏里看不到公会前缀，它管的是 QQ 群里的组织关系、审批和贡献排行。

```text
@机器人 /公会 创建 南瓜派        # 建会，自己当会长
@机器人 /公会 加入 南瓜派        # 别人加入（审批制会进待审列表）
@机器人 /公会 模式 审批          # 会长切换加入方式
@机器人 /公会 审批               # 看谁在申请
@机器人 /公会 同意 1             # 通过第一个申请
@机器人 /公会 捐献 50            # 用签到积分给公会加贡献
@机器人 /公会 成员               # 成员与贡献排行
@机器人 /公会 介绍 休闲公会，晚上八点团本，欢迎养老玩家  # 写长期介绍（会长 / 副会长）
@机器人 /公会 介绍               # 看介绍全文，谁都能看
@机器人 /公会菜单                # 随时翻全部子命令
@机器人 /公会 公告 @全员 今晚八点团本  # 发公告并 @ 公会所有成员
@机器人 /公会 公告历史           # 翻以前发过的公告
```

**公告与 @**：`/公会 公告 <文本>` 更新名片上的公告；前面加 `@全员`（也认 `@all` / `@公会`）会用官方 Markdown 的 `<qqbot-at-user>` 标签**按当前公会成员名单逐个 @**，不是群「@全体成员」，所以不受「每群每天一次」的限制。最多 @ 100 人；Markdown 权限没开时会自动降级成纯文本并提示 @ 没生效，公告本身照常发布。每条公告（含发布时间、发布人、是否 @ 过全员）都留进 `bot_guild_announcements`，`/公会 公告历史` 可翻，解散公会时随公会一起清掉。

**名字显示**：公会名片、成员表、审批列表、公告历史和网页后台里的人名，一律取**群名片**（`bot_members.group_name`，其次是进会时记下的名字），查不到就写「某位群友」，不会露出 OpenID。

**网页也能管**：后台「🏰 公会」页点右上角「编辑资料」可直接改**名字（2~16 字，不能重名）、长期介绍、公告、加入方式**，勾「同时记进公告历史」会补一条带「网页后台」署名的历史记录（勾「历史里标 @全员」只是给记录打个标记，不会真的去群里 @ 人）。成员表右侧能**设/撤副会长（最多 3 个）、转让会长、移出成员**，待审批列表能直接**同意 / 拒绝**；「解散」需要手动输入公会全名才执行。群里命令和网页改的是同一套表，改完群名片立刻跟着变，不需要重启。

**拉人进会**（`➕ 拉人进会`）会展开一个可模糊搜索的群友下拉：输入群昵称、游戏角色或 OpenID 都能匹配，`↑↓` 选、回车加入；已经在别的公会的人会打橙色标签并拒绝加入。下拉默认搜的是**本地成员表**（机器人见过的人），所以刚建库时人可能不全——点旁边的「同步官方群成员」会调官方 `GET /v2/groups/{group_openid}/members` 分页拉最多 1000 人补进本地库，**只插新人和补空昵称，不动消息数与活跃时间**，可以反复点。

> 这个搜索接口（`/api/members/search`）会在 JSON 里返回 `openid` 供提交使用，但页面**不渲染**；和整个后台一样，界面上只出现群昵称。

**贡献 = 群发言 + 捐献积分**：群里有公会的人发言自动 +1（同一个人 60 秒内只算一次，防刷），攒 15 秒整批写库；捐献走 `bot_checkins.points`，扣分和加贡献是同一步。

> 如果历史贡献全是 0：旧版的发言定时器没启动，部署修复版后新发言会正常计数。要补旧账，在云端先跑 `node scripts/backfill-guild-chat-points.cjs` 预览，确认后加 `--apply` 写库（可用 `--until=时间` 截止），**再重启机器人**。脚本有 `bot_meta.guild_chat_backfill_v1` 标记防重复。

**权限分三档**：会长（转让、任命副会长、解散）、副会长（审批、拉人、踢普通成员、改公告与加入方式，最多 3 个）、成员（捐献、退出）。所有「@某人」的地方也支持写昵称，规则和 `/禁言` 一致。

> 公会数据只在 QQ 侧：想让游戏内也显示公会名/权限，需要额外的服务端插件（如 LuckPerms 的 track 或自定义插件），机器人目前没有 RCON，写不了服务器。

### 公会战

赛季制，全部数据也只在机器人自己的库里（`bot_guild_seasons` / `bot_guild_wars` / `bot_guild_war_players` / `bot_guild_war_flags` / `bot_guild_war_events` / `bot_guild_war_stats`），**不碰游戏**：想算真实战绩就用「补分」把线下打出来的战功补进来。

一赛季 **4 周**、每周一轮；一轮里两个公会各出 **8 人首发**（+替补），分三路抢据点；单路先到 **1000 战功**夺旗，三面旗定胜负；到时没打完按战旗→战功判。

```text
@机器人 /公会战                    # 本会战况：段位、比分、三路、军令入口
@机器人 /公会战 阵容               # 三路名单（谁在哪路、各多少战功）
@机器人 /公会战 报名 前哨          # 报名出战并选路（会长 / 副会长也能替人报）
@机器人 /公会战 换路 王座          # 换到另一路（只影响之后的战功）
@机器人 /公会战 开战 24            # 会长 / 副会长：开一场报名 24 小时的战事
@机器人 /公会战 约战 鱼塘          # 指定对手约战（对方会长 /公会战 拒绝 就不打）
@机器人 /公会战 军令               # 今日三条军令，/公会战 军令 1 领战功
@机器人 /公会战 战报               # 战功流水（报名、夺旗、MVP、结算都在这）
@机器人 /公会战 结算               # 会长 / 副会长提前结束并按当前比分结算
@机器人 /公会战 排行               # 本赛季公会积分榜
@机器人 /公会战 赛季               # 赛季剩余时间、段位、战绩
```

**战功怎么来**：出战成员在群里发言每分钟 +1（走公会已有的 60 秒节流）、捐献积分 1 分 = 2 战功（单场上限 1000）、军令任务额外给、线下成绩用网页「补分」录。所有加分都写进 `bot_guild_war_events`，战报里能逐条对。

**奖励**：胜 120 / 平 80 / 负 50 签到积分，MVP 再 +100；赛季积分胜 30（连胜有加成）、平 15、负 10，段位从青铜到王者，网页里能看到「距下一段还差多少分」。

**时间线**：开战 → 报名（默认 24 小时，可 `开战 6` 改短）→ 自动锁定名单按战力匹配 → 开打（默认 48 小时）→ 三旗到手自动提前结算，或到时结算。匹配不到对手判轮空（算胜、给旗），状态机是 `signup / ready / live / settled / canceled / merged`。

**网页也能管**：后台「🏰 公会」页的公会战面板分五个子页——战况（段位、双方战旗战功、三路进度）、阵容（三路名单，可换路 / 补分）、战报（战功流水）、赛季排行、历史（往轮战绩）。顶部能开战、约战、刷新；「提前结算」会二次确认。深链 `?tab=guild&wtab=roster` 可以直接打开某个子页。

> 报名 / 军令人人可做；开战、约战、结算只有会长 / 副会长。替补不上场不计战功，但可以随时换路 / 补上首发。

## 五、插件

在 `.env` 中写 `QQBOT_PLUGINS=./dist/my-plugin.js`（多个用逗号分隔）。插件示例见 `examples/hello.plugin.ts`，编译后放到 `dist/` 即可。

```ts
export default {
  name: 'hello',
  setup(bot) {
    bot.router.register({
      name: 'hi',
      description: '打招呼',
      handler: ({ ctx }) => `你好，${ctx.authorName}`,
    });
  },
};
```

`onMessage(ctx, bot)` 返回 `true` 表示消息已被插件消费，不再走命令路由。

### 让命令直接发 Markdown

给命令加 `markdown: true`，返回的字符串就会以 Markdown 消息（`msg_type=2`）发出；发送失败（后台没开权限）会自动降级成纯文本：

```ts
bot.router.register({
  name: '卡片',
  description: '发一张卡片',
  markdown: true,
  handler: ({ ctx }) => `# 你好\n\n**${ctx.authorName}** 今天也很努力`,
});
```

也可以返回 `markdownMessage()` 包好的消息对象，或直接 `await bot.replyMarkdown(ctx, content)`。

## 六、数据库存储

所有运行时信息都持久化到本机 MySQL。`qqbot` 库和 38 张表在首次启动时自动创建：

| 表（默认前缀 `bot_`） | 内容 |
| --- | --- |
| `bot_checkins` | 唯一积分账户：签到/钓鱼加分、抽卡扣分，另存连续天数、签到次数（`spent_points` 记已花积分、`fish_points` 记钓鱼来源，消费不掉等级） |
| `bot_countdowns` | 倒计时 |
| `bot_logs` | 全部运行日志（敏感字段已脱敏） |
| `bot_messages` | 收到的每条群聊/私聊消息 |
| `bot_members` | 群友档案与发言统计（一人一行，跨群合并）；`qq_uin` 是 Q 群管家导入的 QQ 号 |
| `bot_member_groups` | 群友归属：一个人 × 一个群一行，各群分别记发言数与首末活跃，网页按群筛选靠它；另有 `qq_uin` / `join_at`（入群时间）/ `last_speak_at`（群内最后发言）/ `qun_role`（0 成员 1 管理员 2 群主） |
| `bot_groups` | 群目录：机器人见过的群、群名与群号 `group_code`（名字靠官方接口刷新，拿不到就显示尾号） |
| `bot_member_profiles` | 群友备注、标签、收藏标记 |
| `bot_command_usage` | 命令调用记录 |
| `bot_mc_bindings` | QQ 与 Java/基岩角色的绑定关系 |
| `bot_mc_quota` | 每个 QQ 的绑定名额（不写则用全局默认） |
| `bot_group_config` | 群级设置（欢迎语开关与文本） |
| `bot_send_targets` | 网页后台「发消息」保存的常用 OpenID（按场景分开） |
| `bot_gacha_logs` | 每次抽卡的流水（谁、抽到哪张、稀有度、时间） |
| `bot_settings` | 网页后台改的运行参数（JSON，`runtime` = 闲聊 + 小游戏 + 大模型 + 自动禁言的重复次数/触发关键词/秒数），启动时覆盖 `.env` 默认值 |
| `bot_custom_commands` | 网页后台配的自定义命令：命令名（全局唯一）、别名（`aliases`，逗号分隔）、回复、范围、启用状态、命中次数 |
| `bot_guilds` | 公会：名字唯一、会长、公告、长期介绍、加入方式（open/approve） |
| `bot_guild_members` | 公会成员：一人一团，身份（会长/副会长/成员）、贡献 = 发言 + 捐献 |
| `bot_guild_requests` | 待审批的入会申请 |
| `bot_guild_announcements` | 公告历史：发布人、时间、正文、是否 @ 过全员 |
| `bot_guild_seasons` | 公会战赛季：序号、名字、起止时间、状态 |
| `bot_guild_wars` | 公会战战事：一轮一条，双方公会、比分、战旗数、战力、起止时间、胜方、MVP |
| `bot_guild_war_players` | 出战名单：谁在哪一路、战力、战功、是否首发 |
| `bot_guild_war_flags` | 路旗：哪一路被哪个公会先到战功线夺走 |
| `bot_guild_war_events` | 战功流水：发言 / 捐献 / 军令 / 补分 / 夺旗 / 结算，战报来源 |
| `bot_guild_war_stats` | 赛季战绩：胜平负、积分、连胜、战旗、战功、MVP 次数 |
| `bot_mutes` | 禁言/解禁审计记录：群、成员、时长、原因、操作人、到期时间、是否已撤销 |
| `bot_ai_logs` | AI 问答流水：群/人、来源、模型、问题、回复、成功与否、错误理由、耗时 |
| `bot_meta` | 内部迁移标记（如日志时区是否已对齐） |

表数量会随功能增加（当前 38 张），启动时自动建表、老库自动补列，不需要手工执行 SQL。老库若没自动建出新表或新列，可手动执行 `deploy/migrations/` 下的增量脚本：002（自定义命令表）、003（补 `aliases` 列）、004（公会三张表）、005（公告历史表）、006（公会默认审批）、007（公会介绍列）、008（群友归属与群目录）、009（群友进退群状态）、010（公会战六张表）、011（群友 QQ 号与群号列）——都幂等，重复执行安全。

配置见 `.env.example` 的 `QQBOT_DB_*` 段：

```ini
QQBOT_DB_ENABLED=true
QQBOT_DB_HOST=127.0.0.1
QQBOT_DB_PORT=3306
QQBOT_DB_USER=root
QQBOT_DB_PASSWORD=你的MySQL密码
QQBOT_DB_NAME=qqbot
QQBOT_DB_PREFIX=bot_
```

旧版 `data/store.json` 会在首次启动时自动迁移进 MySQL（幂等，重复执行不会重复插入），之后不再使用，可留作备份。账号需要 `CREATE DATABASE` 权限（仅首次建库）和对应库的读写权限。

### 记录与日志存档

三类记录默认只增不删，全部可按时间 + 关键词检索：

| 记录 | 写入时机 | 表 |
| --- | --- | --- |
| 消息 | 收到群聊/私聊消息即写；入库失败会转存到事件表并在日志里告警 | `bot_messages` |
| 事件 | 成员进出、入群申请、按钮交互、消息审核、未识别的调度事件 | `bot_events` |
| 运行日志 | 每一条 info/warn/error/debug（敏感字段自动脱敏） | `bot_logs` |

运行日志同时写两处：

- MySQL `bot_logs`：网页后台可检索、可清空
- `logs/qqbot-YYYY-MM-DD.log`：按天切分追加写，可直接 grep / 打包带走

```ini
# 文件存档目录，默认 logs；填 false 关闭文件存档（数据库存档不受影响）
QQBOT_LOG_FILE=logs
```

时间统一按**服务器本地时区**写库。旧版本日志按 UTC 写入，首次启动会自动 +8 小时对齐并用 `bot_meta` 记录标记，重复启动不会二次偏移。


没有 MySQL 时可设 `QQBOT_DB_ENABLED=false` 退回旧模式：签到/倒计时仍走 JSON，日志只在内存缓冲。

### 数据同步到云端（增量，可切库）

`scripts/sync-db.mjs` 把本地库导成**幂等 SQL**，带到云端导入即可；只依赖 `mysql2`，不用装 mysqldump。

```bash
node scripts/sync-db.mjs                       # 最近 2 天增量 → deploy/sync/*.sql
npm run db:sync -- --days 3                    # 最近 3 天
node scripts/sync-db.mjs --since 2026-12-02    # 从指定时间起
node scripts/sync-db.mjs --full                # 全量
node scripts/sync-db.mjs --from cloud          # 反向：从云端导（读 .env.cloud）
node scripts/sync-db.mjs --to cloud --apply    # 直接写进云端库
node scripts/sync-db.mjs --tables members,mutes --exclude settings
```

- 生成的每条都是 `INSERT ... ON DUPLICATE KEY UPDATE`，**重复导入不会报错也不会重复**。
- 流水表按时间列增量（`bot_logs.time`、`bot_messages.received_at`、`bot_ai_logs.created_at`…）；
  会被就地修改的小表（禁言、定时、订阅、常用目标、`bot_meta`）一律全量，保证撤回/改设置也能同步。
- 切换数据库：`--from` / `--to` 支持 `local`、`cloud`、任意 env 文件路径。
  `cloud` 读 `.env.cloud`，优先 `QQBOT_SYNC_DB_*`，也认 `QQBOT_DB_*`（直接复制 `.env` 改 Host 即可）。
- `--to cloud --apply` 会先检查目标库的表和列：缺表/缺列直接报错并列出缺什么，
  提示先在云端启动一次新版程序（自动建表补列），不会导到一半失败。
- 文件里有 openid 与聊天内容，别提交仓库（`deploy/sync/` 已在 `.gitignore`）。

云端导入：

```bash
mysql -h <云端IP> -u qqbot -p qqbot < qqbot-sync-20261204-2000.sql
systemctl restart qqbot
```

## 七、云端部署（一键脚本）

云端不需要装编译环境：本地 `npm run build` 后打包，服务器只跑 Node 运行时。

```bash
# 本地：生成部署包（--with-data 会连签到/绑定等数据一起带走）
bash scripts/package-deploy.sh --with-data

# 服务器：解压 -> 填配置 -> 一键装（Caddy 直接给域名）
tar -xzf qqbot-deploy-*.tar.gz && cd qqbot-deploy-*
cp deploy/deploy.env.example deploy/deploy.env && vi deploy/deploy.env
sudo bash deploy/deploy.sh --caddy bot.example.com
```

脚本自动完成：装 Node ≥18 与 MySQL、建库建账号、导入 `deploy/schema.sql`（26 张 `bot_` 表）、
同步到 `/opt/qqbot`、`npm ci --omit=dev`、生成 `.env`、配 systemd 开机自启、健康检查；
给了 `--caddy` 就顺手写 `/etc/caddy/qqbot.caddy`、在 `Caddyfile` 里加 `import` 并 reload。

部署后记得把服务器出口 IP 加进 QQ 开放平台 IP 白名单（否则报 40023002）。
Caddy 配置、数据迁移、升级与排错见 [`deploy/README.md`](deploy/README.md)。

## 八、常见问题

| 现象 | 原因与处理 |
| --- | --- |
| WebSocket 连上就断 | 订阅了没有权限的 intent，或 AppID/ClientSecret 错误；先把 `QQBOT_INTENTS` 保持默认 |
| 群友档案里进群 / 退群没更新 | 默认只订阅 `GROUP_AND_C2C_EVENT`，收不到成员的进出事件；在 `.env` 的 `QQBOT_INTENTS` 追加 `GROUP_MEMBER` 后重启（启动日志会提示）。没权限时改用后台「同步群成员」，按官方名单对账 |
| 档案里没有 QQ 号 / 入群时间 / 最后发言 | 官方接口不给这三样，用后台「群友档案 → 从 Q群 导入」：贴 qun.qq.com 的 Cookie 直连拉，或把成员列表粘进来；导入按 QQ 号 → 群名片 → QQ 昵称的顺序认人，只补空字段不覆盖发言与积分 |
| 「检查登录」能用，但「拉取并导入」全是 0 | 先看面板上的「接口原话」：`count=0` 说明群号不对或当前 QQ 不是这个群的管理员（普通成员看不到名单）；`count>0 成员=0` 说明这一页被接口拒了，程序会自动降到 20 / 10 条一页重试。都拿不到就走兜底：F12 → Network → 找 `search_group_members` → 右键 Response → **Copy response** → 整段贴进「② 粘贴成员列表」，`{ec,count,members:[…]}` 原样认 |
| 导入提示 Cookie 无效（ec=1000） | 换一次 qun.qq.com 的 Cookie 重贴（`uin` + `skey` 缺一不可，`p_skey` 有更稳）；群号填错会报 ec=1001，核对地址里 `#gid=` 后面那串 |
| 群里说话没反应 | 群消息需要 `@机器人`，且命令必须带 `/`（例如 `@机器人 /签到`）；确认群 OpenID 在白名单内 |
| `@机器人 /命令` 仍无反应 | 已修复：官方 @事件会在 content 开头留 `<@openid>`，程序自动剥离；若仍无反应请重启机器人确认加载的是 v1.2.2+ |
| 回复报 `msg_id` 过期 | 超过 60 分钟，程序会自动降级为主动消息；主动消息受频控限制 |
| 主动消息发不出去 | 用户在 QQ 里关闭了「允许主动发送」，或触发频控（未认证 30/qpm，每群每天 1000 条） |
| 获取 token 报 100016 | AppID / ClientSecret 不匹配 |
| OpenAPI 报 40023002 | 本机出口 IP 不在白名单；在开放平台「服务器 IP 白名单」添加当前公网 IPv4（白名单只支持 IPv4，不支持 IPv6 或网段） |
| 网关地址不是 api.bot.qq.com | 正常：`/gateway` 返回的地址通常是 `api.sgroup.qq.com`，程序按返回值连接，无需手填 |
| 启动报数据库连接失败 | 检查 `QQBOT_DB_*` 配置；账号需有 `CREATE DATABASE` 权限（仅首次建库） |
| 本地接口 401 | `X-Local-Token` 与 `QQBOT_HTTP_TOKEN` 不一致；网页右上角「Token」按钮可重新输入 |
| 网页打开是 JSON 404 | 确认 `public/index.html` 存在，且从项目根目录启动；页面不在 `dist/` 里 |

## 九、安全提醒

- `.env` 已在 `.gitignore` 中，不要提交或发给别人。
- 本地 HTTP 默认只绑 `127.0.0.1`，不要改成 `0.0.0.0` 暴露到公网；网页后台没有独立账号体系，靠 Token 保护。
- 建议设置 `QQBOT_HTTP_TOKEN`，否则任何本机进程都能调用管理接口。
- 日志自动脱敏 `token/secret/password/authorization/cookie` 字段，网页日志缓冲同样脱敏。

## 参考

- [QQ 机器人开放平台文档](https://bot.q.qq.com/wiki/)
- [获取 access_token](https://bot.q.qq.com/wiki/develop/api-v2/dev-prepare/access-token.html)
- [WebSocket 接入](https://bot.q.qq.com/wiki/develop/api-v2/dev-prepare/interface-framework/reference.html)
- [发送群聊消息](https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_groups_group_openid_messages.post.html)
