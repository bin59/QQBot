# 本地程序对接官方 QQ 机器人

从零实现的本地机器人桥接程序（当前项目目录 `C:/Users/admin/.mic/QQBot`）：Node.js ≥20（推荐 22）+ TypeScript + 官方 OpenAPI v2 + WebSocket 长连接。个人单机无需公网域名、无需小号、无需 NapCat 之类的非官方协议端。

> 技术选型说明：官方 `qq-guild-bot` SDK 最后发布于 4 年前，只覆盖旧频道 API，不支持现在的 `/v2/groups/{group_openid}/messages` 群消息和 AppAccessToken 鉴权。本项目直接按最新官方文档实现，依赖只有 `ws` 和 `dotenv`。

## 能力

| 能力 | 说明 |
| --- | --- |
| 接入方式 | WebSocket 长连接（心跳/恢复/重连）或 Webhook 回调（Ed25519 验签 + op=13 地址校验） |
| 消息场景 | 群聊 `@机器人`/全量消息、私聊；文本 / Markdown / 图片 / GIF / 视频 / 语音 / 文件 / 图文卡片 |
| 交互能力 | 引用回复、内联按钮与快捷菜单事件、**自动建议 suggest_prompt / 互动召回 is_wakeup（单聊）**、事件审计（成员进出/入群申请/审核/表态/机器人权限与接收范围变更） |
| 群管理 | 查群资料（含群主 openid、统一标识、管理员权限快照）、机器人状态、成员列表、**按 @/昵称/时长禁言**、解禁、禁言列表与记录、入群申请审批、**群公告与入群须知**、用户基本信息（需机器人是群管理员；部分接口需官方白名单） |
| 社区玩法 | 关键词词库、AI 对话（OpenAI 兼容接口）、群聊闲聊接话、防刷屏与黑名单、定时推送、RSS 订阅、群报/词云、钓鱼/抽卡/成语接龙、**好感度**（群友↔机器人 / 群友互送 / AI 按好感调语气）、**每日运势**（约 2.55 万条开源语料：灵签/黄历宜忌/金句）、**趣味玩法全套**（群周报 / 成就徽章 / 赛马押注 / 幸运转盘 / 数字炸弹 / 群投票 / 群宠物 / 结缘 / 每日塔罗）、**@机器人欢迎卡**（🎃猫娘机器人：介绍 + 配图 + 分类按钮，标题/介绍可网页改）、**新人入群欢迎**（新人进群发 Markdown 欢迎卡：标题 + @新人 + 配图 + 入群时间 + 按钮，可网页配置）、**每日玩法播报**（每天定时发到勾选的群，可网页配置）、**海龟汤**（约 1.8 万条开源题库：汤面 / 汤底 / 提示，AI 裁判回 是 / 不是 / 无关，猜中拿积分）、**恋爱模拟「心动物语」**（6 位可攻略角色 × 3 章分支剧情 × 多结局，好感/信任/心动三数值驱动，进度存档，支持自由对话；`/心动物语` 开始，别名 `/恋爱` `/love`）；抽卡带 20 张程序生成的精致卡面图 |
| 多账号 | `QQBOT_ACCOUNTS` 同时跑多个机器人，独立凭证/白名单，共享数据库 |
| 回复机制 | 被动回复带 `msg_id`，过期后自动降级为主动消息；Markdown 失败自动降级纯文本 |
| 命令系统 | 前缀命令、别名、管理员权限、冷却、纠错提示、内置命令 |
| 公会玩法 | 建会 / 审批 / 捐献 / 公告 @全员 / 贡献排行；赛季制**公会战**：三路据点、战旗、军令、MVP、段位 |
| 数据存储 | MySQL 全量持久化：55 张 `bot_` 表，程序启动自动建表 |
| 网页后台 | 浏览器打开 `http://127.0.0.1:8788/`，看状态/日志/消息/事件、抽卡图鉴、群友档案、图库（各种媒体）、发消息、管数据；消息记录按会话分卡片并可卡片内回复，右下角常驻消息气泡 |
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

> 菜单图 `public/menu.png`、`menu-2.png`、`menu-3.png`、`menu-4.png` 是预生成的静态资源，`/menu [页码]` 直接发对应页，运行时无需图片库。
>
> **@机器人 欢迎卡**：群里只 `@机器人`（不带别的文字）时，机器人回一张 Markdown 卡片——介绍 + 配图 + 8 个功能分类按钮（**一排两个**：🎮娱乐 / 💗互动 / 🐾养成 / 🏆排行 / 🎉活动 / 🖥服务器 / 🔧工具 / 📖全部），点按钮就发 `/玩法 <分类>`。配图是 `public/bot-card.png`（`node scripts/gen-botcard.cjs` 生成，1200×600），通过 `媒体基址 + /bot-card.png` 引用（和早安图同一个 `media_base` 设置，本机 HTTP 免鉴权提供）；没配媒体基址时不带图、按钮照常。插件在闲聊 / AI 之前拦截：带文字或带命令的 @ 不会被抢答。
> 菜单由 `scripts/gen-menu.cjs` 从**真实命令注册表**自动生成（不是手写的画饼列表）；命令有增减时重新生成，生成器会校验「菜单里的命令必须真实存在、真实命令必须全部进菜单」（例外：写进脚本 `HIDDEN` 集合的命令不上海报，目前是 `ai`、`ai清空`，命令本身仍可用、`/help` 里也能看到）：
> `npm run build && node scripts/gen-menu.cjs`
> 生成脚本会顺手删掉多出来的旧分页图（页数变少时，`public/menu-N.png` 和 `scripts/menu-N.html` 会被清理），不会留下过期菜单。

## 三、网页管理后台

机器人启动后，浏览器打开 **http://127.0.0.1:8788/** 即可管理，不需要装任何前端依赖。页面是单文件、纯本地，断网也能打开。

> **删除都要确认**：后台所有删除 / 移除 / 清理类操作（删除活动 / 模板 / 定时任务 / 图库 / 自定义命令 / 倒计时 / 常用目标 / 服务器 / 公会 / 解绑，移出活动报名、取消公会战报名、清理过期链接 / 旧附件、清空 AI 记录 / 日志 / 积分，恢复默认设置等）执行前都会先弹确认框，点「取消」不会改任何数据；公会解散、批量踢出还需手输确认文字。

| 标签页 | 能做什么 |
| --- | --- |
| 概览 | WebSocket 在线状态、运行时长、事件数、命令数、签到人数、倒计时数量，10 秒自动刷新 |
| 发消息 | 选群聊/私聊，从「常用目标」点标签直接切换 OpenID（可保存并加备注），发文本、Markdown 或图片/GIF/视频/语音/文件；媒体可点「📂 选择文件」从本机选、填 URL/本地路径，也可点 **🖼 从图库选择** 挑已缓存到磁盘的图库媒体（`media_gallery_id` + `media_type`） |
| 命令列表 | **命令控制台**：选场景/目标、输入 `/命令` 回车执行，回复显示在页面里（不发到群里）；下方列出全部命令的别名、说明、权限和冷却 |
| 数据管理 | 查看积分榜和倒计时、删除倒计时、清空全部数据（需二次确认） |
| MC 绑定 | **服务器 → MC 绑定**（子页）：查看/添加/解绑 Java 与基岩角色，按群友/角色名筛选，给任意 QQ 配置名额 |
| **服务器** | **独立模块**：左侧导航有子菜单、页签在顶部，两边同步——概况（在线玩家 / 今日活跃 / 总玩家 三张独立卡 + TPS/MSPT/CPU/内存/实体/区块 + **🟢 群服互通 · 实时在线（EasyBot）** 每台服务器一张卡片：插件连接状态 / 在线玩家名单（**在线人数与名单优先走 EasyBot 插件 `PLAYER_LIST` 实时查询**，不支持就退回插件进退服事件，插件没连上才显示 Plan 采样）/ 服务器名与版本 / Geyser 互通标记 + **📊 Plan 数据 · 服务器** 每台一张卡：今日活跃 / 总玩家 / TPS / 活跃玩家名单 / 最近采样 + 当前在线玩家表（玩家 / 服务器 / 平台 / 在线时长 / 延迟，标「来自 EasyBot 实时查询」或「来自 Plan 采样」）；多服时同名服务器用 `名称 @ host` 区分）、玩家（QQBot 原生界面 + BlockJournal 查询逻辑：搜索/排序/分页、加入时间 `#编号`、游玩时长、上线次数、南瓜币；点行看皮肤头像与历史、世界时长分布条、南瓜币曲线与变化明细、最近会话、击杀、曾用名、登录 IP、客户端、MC 统计与 QQ 绑定）、排行榜（南瓜币/时长/阵亡/击杀）、展示群、群内命令速查、**公会**、**MC 绑定**、**群服互通**、**MCSM 面板**；概况/玩家/排行榜/展示群/群内命令的数据来自 Plan 只读库，公会与绑定走本地 MySQL，群服互通走 `/bridge` WebSocket（自研 EasyBot 替代），MCSM 面板用 iframe 嵌入已有 MCSManager 网页。深链：`?tab=server&svtab=groups`（旧链 `?tab=guild`、`?tab=mcbind` 会自动跳到对应子页） |
| 公会 | **服务器 → 公会**（子页）：公会总览与详情：统计卡 + 列表搜索，点开看会长/加入方式/公告、成员贡献排行（发言 + 捐献分拆、进度条、游戏角色）、公告历史时间线（@全员标记）与待审批；**资料可直接改**（名字、介绍、公告、加入方式，公告可同时记进历史），成员可设/撤副会长、转让会长、移出，申请可一键同意/拒绝，公会可解散（要输全名确认）；**拉人进会**带一个可模糊搜索的群友下拉（群昵称 / 游戏角色 / OpenID 都认），能一键把官方群成员名单同步进本地库；详情下方是**公会战面板**（战况 / 阵容 / 战报 / 赛季排行 / 历史 五个子页，可开战、约战、换路、补分、提前结算，深链 `?tab=guild&wtab=roster`） |
| 定时 | 定时任务面板：统计卡（总数 / 启用停用 / 24 小时内待执行）+ 按场景、类型、状态筛选与关键词搜索；列表每行显示**内容类型标签**（☀️ 早安 / 🌙 晚安 / 📅 活动提醒 / 💬 普通消息）、时间规则、下次与上次执行、OpenID，右侧可**立即发一条 / 停用启用 / 编辑 / 删除**；新建表单支持群聊或私聊、一次性 / 每天 / 每隔、「📋 从最近会话选」自动填 OpenID、「填早安 / 填晚安」一键套内置内容 |
| 活动 | 活动面板：统计卡（报名中 / 进行中 / 已结束 / 报名与到场）+ 按群与状态筛选；左侧列表点开看详情（时间、名额、报名/候补/到场、@全体 标记），可**群发通知 / 改时间名额 / 结束 / 取消 / 删除 / 存为模板**；报名名单表格里能代签到、转正、记缺席、移除、补录；底部列未来提醒计划；「🧩 模板」页内置 6 个模板 + 本群自存，点一下就发起并群发 |
| 图库 | **不只存图片：图片 / 视频 / 语音 / 文件都记**（`bot_greeting_images.media_type` = image/video/audio/file，另存原始 `name`）。手工上传：图片拖本地图或加外链，按 600×800 框等比缩放、**超 500KB 自动压**（转 webp，动图缩宽），「压缩大图」一键补刀；视频 / 语音 / 文件 ≤32MB 原样落盘（sha1 文件名，不压缩）或只记外链。网格里按类型（`type` / 「全部类型」下拉）和用途（通用/早安/晚安/`media` 媒体库）筛、改用途、停用、删除、用量清零；顶部配「媒体基址」，本地上传的靠它拼公网 URL（`/greetings/xxx` 静态出口支持 Range，视频可拖进度条）。**消息附件自动进图库**：收到消息的图片 / 视频 / 语音 / 文件**不管过不过期都自动登记为链接型条目**（`kind=media`，只记链接不下载，`expires_at` ≈ 收到时间 + 2 小时；不参与早安 / 晚安轮转），每张卡显示 **☑ 勾选框 + 「有效期至 …」/「链接已过期」+ 「查看」/「⬇ 下载」（正确文件名）+ 「缓存到磁盘」**，顶部「全选 / 已选 N / ⬇ 缓存到磁盘（选中）」批量下载落盘并原地换成 `/greetings/xxx`（`POST /api/greeting/cache`）。**已经在图库的不再记录**：同一个链接、或同名媒体（`name` 相同 —— 链接缓存到磁盘后 path 变了、name 还在）不再重复登记。**过期链接自动清除**：图库页「过期链接自动清除」卡可改保留条数 / 天数、自动清除开关（默认开）与检查间隔（默认 30 分钟），后台定时按策略清掉还没缓存到磁盘的外链登记（`gallery.auto_prune` + `gallery.media_retention`），卡上显示上次自动清除时间与条数；「🧹 清理过期链接」仍可立刻清一次。**历史资源**：扫描 `bot_messages.attachments` 里的全部附件（`GET /api/greeting/history`），单张 / 全部「仅链接」导入（适合补登旧消息）。**「发消息」页 / 消息卡片输入框**都能从图库挑媒体发（只列已缓存到磁盘的，避免过期链接发不出去）；早安 / 晚安配图只从本地图片里挑 |
| 消息记录 | 每条群聊/私聊消息永久入库，可按关键词（内容/昵称）、场景、起止时间检索；**所有存在的群和私聊都显示卡片**（`GET /api/messages/conversations`：群目录 + 聊过私聊的人 + 有 `SERVER_RELAY` 时的服务器卡），**没消息的也照样有卡片**（提示「这个会话还没有消息」），不会因为这一页没它就不显示；**每张卡片各自分页**：卡内底部有「上一页 / 下一页」+「第 x / y 页 · 本页 N 条」，卡片右上「共 N 条」，每页条数跟顶部「50 / 100 / 200 条/页」走（群 → `?group=<群openid>&excludeEventType=SERVER_RELAY`，私聊 → `?scene=c2c&user=<openid>`，服务器 → `?eventType=SERVER_RELAY`）；**按「哪个群 / 哪个私聊 / 服务器」分卡片**（卡片约 350×450，**卡内消息可鼠标滚动**，**一行几张随宽度自适应**）；日期像 QQ 一样只在换天时出一条横杠分隔（今天/昨天/12月25日 周五），消息行只显示 **时:分:秒**；**卡片底部有输入框可直接发到该群 / 该私聊**（除服务器卡片外，旁边还能 **📎 发本地媒体** / **🖼 从图库选**）；**「服务器」卡片**记录机器人自己转发的群服互通消息（`event_type=SERVER_RELAY`）；**全局右下角 💬 气泡**随时看最新消息（**增量拉新**：带 `since` 只拉新消息，新消息拼到列表最前，有未读亮角标）。**附件**：`<faceType=…>` 表情标签解析成 `[表情:描述]`；图片带 `referrerpolicy="no-referrer"` 直接用链接显示（QQ CDN 见 Referer 会 400 导致裂图），并标「有效期至 MM-DD HH:MM」/「链接已过期」，附件同时自动进图库，可在过期前勾选缓存到磁盘；视频 / 语音 / 文件走本机代理 `GET /api/messages/attachment?id=&index=&mode=view\|download`（新窗口 inline 看/播放，不再被 QQ 的 Content-Disposition 逼着下载成无后缀的 `download`；下载用原名带后缀）；小程序 / 分享卡片渲染 `ark_data`（预览图 + 标题跳 `jump_url`） |
| AI 对话 | 每次调用大模型都留档：问题、回复、来源（闲聊/`/ai`/自动回复）、模型、耗时、成功或失败原因；可按群友、关键词、来源、结果、时间检索，点行看完整问答，可一键清空 |
| 事件记录 | 成员进出、入群申请、按钮交互、审核、未识别调度事件全部入库，可按类型/关键词/时间检索并翻页 |
| 群友档案 | 搜索/筛选/排序群友，**全量显示不截断**（`limit=all`，取消旧 500 上限，2.80 起前端分块渲染：先画 200 行，滚到底自动追加，上千人首屏不卡）；**可按群聊 / 私聊分类**（下拉列出机器人见过的每个群，看谁在哪个群、各说了多少），列表直接显示「所在群」标签；**群名片按群单独记**（同一个人在不同群的群友名字不一样：`bot_member_groups.group_card`，按群筛选时列表显示本群名片、详情「所在群」每条带各群名片）；**缺档 / 状态标签**（列表与详情都会标「无 OpenID」qun:占位 /「无 QQ 号」/「已退出 / 已被踢出」/「禁言中」）；**进群/退群会自动更新**（退群只标记不删档，群里仍显示「已退群」），没订阅事件也能点「同步群成员」按官方名单对账；点开看签到排名、等级、14 天活跃、常用命令、MC 绑定、最近发言与违规；可写备注/标签/收藏，一键导出 CSV（含 QQ 号、所在群与在群/退群状态，不含 OpenID）；**「从 Q群 导入」**把 qun.qq.com 的名单并进档案（补 QQ 号 / 群名片 / 入群时间 / 群内最后发言 / 群身份）；**2.61 增强**：⚡ 一键获取群成员（官方名单存库，名字 / QQ号 / 入群时间 / 最后发言 / 群身份 / 群状态每次变化都写入「资料变更历史」，详情里逐项显示改前→改后）；列表更紧凑并多出 等级 / 最后发言 / 被踢 等列；点开详情显示 OpenID / QQ号 / 群 OpenID + 一键复制；🦶 勾选批量踢出（全选/筛选候选，官方 `batch_remove_members` 每批 20 自动分批），可按 最后发言 / 最近活跃 / 入群时间 / 发言数 / 积分 / MC 最后上线 / 是否报名某活动 等维度筛人，踢出需输入「确认踢出」（可另设密码），踢出后档案保留标「已被踢出」，自己退的标「已退出」 |
| 抽卡图鉴 | 20 张卡面收集进度（未拥有灰显）、累计抽卡/SSR 出货/实际概率统计；**可按群友检索**（输入昵称或下拉选人）只看他一个人的收集情况；抽卡流水支持稀有度/群友筛选（带缩略图） |
| 好感度 | 6 张统计卡（对机器人人数/总分、群友关系对/总分、今日与累计流水）；排行榜可在机器人好感榜 / 群友人气榜 / 群友 CP 榜之间切换；好感流水按类型与名字/来源/留言筛选 |
| 运势 | 今日运势汇总：6 张统计卡（今日人数 / 平均分 / 最旺 / 最需要小心 / 大吉+中吉占比 / 语料条数）+ 6 档等级分布与今日点评 + 今日签文构成与热门幸运色；**今日运势榜**（按分数倒序，可搜名字 / OpenID）；**群友运势查询**（选人看 TA 今天的完整运势，和群里 /运势 同一份）；底部列出**语料库**条数与 6 个开源项目及其许可。只算「发过言」的群友（Q群导入的占位行不算） |
| 海龟汤 | 玩法配置（开关 / AI 裁判 / 每局提问上限 / 提示上限 / 猜中积分 / 提问间隔）· **🚫 屏蔽 / 下架题号**（填题号或 `20-30` 区间 → 保存屏蔽 / 全部解禁，下面是已屏蔽题目清单可单个解禁）· 5 张统计卡（题库总数、今日开局、正在玩、累计对局、**可用题库**）· **对局记录**（按状态 / 日期筛：会话、题号题目、状态、开局人、已问/已提示、猜中、时间）· **题库浏览**（搜汤面/汤底、按题号看详情、每行带**屏蔽 / 解禁**按钮、已屏蔽的会标「已屏蔽」且变灰、每页 20/50 条翻页）。深链 `?tab=soup` |
| 趣味玩法 | 顶部**每日玩法播报**配置卡：开关 / 每天时间 HH:MM / 要发到哪些群（多选勾群）/ 保存 / 立即发送播报，旁边还能改 **@机器人 欢迎卡的标题与介绍**（改完立即生效）；下面 **群周报 → 成就 → 赛马 → 投票 → 群宠物 → 结缘 → 徽章墙 → 转盘流水** 一页看全：6 张统计卡（成就解锁次数 / 今日赛马押注 / 转盘今日与累计 / 投票 / 群宠物 / 结缘+炸弹）；今日赛马 6 匹马赔率·冠军·已开奖状态 + 今日押注明细（赢/输/派奖）；投票实时计票进度条；各群宠物等级形态；14 个成就徽章墙（带全网解锁人数）；转盘流水。深链 `?tab=fun` |
| 新人欢迎 | **新人进群自动发欢迎卡**：配置卡（总开关 / 按钮开关 / 卡片标题 / 配图 / 欢迎语 / 提示文字 / 在哪些群发（多选勾群，空 = 所有群））· 保存 · 预览当前文案 · 选群发示例卡；4 张统计卡（今日入群 / 累计入群 / 会发的群 / 最近入群）；**卡片预览**（群里发的 Markdown 原文，带配图可访问性提示）；**最近入群**（时间 / 群 / 新人）。深链 `?tab=welcome` |
| 命令统计 | 每条命令的调用记录 |
| 运行日志 | MySQL + 按天文件双存档；按级别、关键词、起止时间检索并翻页；敏感字段已脱敏 |
| 设置 | **直接改玩法参数**（闲聊开关/名字/接话概率/冷却/人设提示词、**大模型地址/Key/模型/上下文/超时/提示词**、抽卡消耗与每日次数、每日钓鱼次数），保存即生效、不用重启，还能一键「测试连接」；另可查看脱敏后的运行配置、设置/清除浏览器里的访问 Token |

如果设置了 `QQBOT_HTTP_TOKEN`，首次打开会弹出 Token 输入框，输入一次后保存在当前浏览器（也可用 `http://127.0.0.1:8788/?token=你的Token` 首次带入，但会进浏览器历史，建议用完清掉）。**媒体查看 / 下载链接不再带 Token**，改为 10 分钟有效的 `?exp=&sig=` 短时签名，且与具体路径和参数绑定。页面右上角可切换浅色/深色主题。

> **保留策略**：自动登记进图库的 `kind=media` 外链默认最多保留 5000 条 / 7 天（只删外链记录，不动已缓存到磁盘的文件）；**链接本身已过期（`expires_at` 过了，约 2 小时后打不开）的记录不管新不新直接清掉**，其余再按条数 / 天数清。图库页「过期链接自动清除」卡可改条数 / 天数、自动清除开关（默认开）与检查间隔（默认 30 分钟）：后台 Scheduler 每 30 秒 tick 里按间隔自动清理，不用手动点「🧹 清理过期链接」（该按钮仍保留，立即清一次）；消息记录在「🧹 清理旧附件」中可设置超过 N 天只清空 `attachments` / `ark_data` 长 JSON（默认 7 天、0 表示关闭），正文与消息行永久保留。启动时也会按已保存策略各跑一次。

> **可选可填**：后台凡是填群友 / 群 / 群号 / MC 玩家 / 公会的地方（发消息目标、命令控制台目标、自定义命令限定群、定时任务 OpenID、MC 绑定 QQ 与角色名、名额 QQ、活动补录、公会战约战、玩家查询、AI 对话与抽卡流水的群友筛选、qun 导入群号…），输入框**一聚焦就弹出候选**（输入即搜，↑↓ 选、回车确认，ESC 收起），也可以**照旧手填**任意 OpenID / 名字。群友候选来自「群友档案」，群候选来自「群目录」，玩家候选来自本地 MC 绑定 + Plan 玩家库，公会候选来自公会列表。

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
| GET | `/api/settings` | 当前生效的玩法参数（闲聊 / 小游戏 / 自动禁言：重复刷屏 + 触发关键词 / 词云屏蔽词 / 服务器信息展示群）、`.env` 默认值、是否已自定义、最后修改时间 |
| GET | `/api/server/overview` | 服务器概况：`bridge`（群服互通实时在线：每台 `source=live\|events\|none`、`players[]` 名字/UUID/基岩标记、`serverInfo` 名字版本是否 Geyser）、`onlineSource=bridge\|plan`、`onlineCount`（bridge 优先）、`planOnlineCount`、`online[]`（bridge 在线玩家带 `serverId/serverName/platform`；Plan 时带秒数/延迟）；`summary`（总玩家 / 在线 = 各服之和 / 今日活跃去重 / 7 天新增 / 主服务器 TPS/MSPT/CPU/内存/实体/区块 / `serverCount`）+ `servers[]`（每台 plan_servers 一条：`live`、`online`、`onlinePlayers[]`、`todayActive`、`todayPlayers[]`、`totalPlayers`、`tps/mspt/cpu/ramMb/entities/chunks`、`lastSampleAt`、`sampledOnline`）+ `online[]`（跨服在线名单，带 `serverId/serverName`）+ `onlineCount`；Plan 没连上时返回 `available:false` 和原因 |
| GET | `/api/server/players?limit=&offset=` | 玩家列表（按最近在线，每行含 `registered` 加入时间 / `totalSeconds` 累计游玩 / `afkSeconds` / `lastIp` 最近登录 IP / `sessions`）+ 注册总数 + 在线人数（`onlineCount` / `onlineSource` / `onlineNames[]`：群服互通连着时用 EasyBot 实时在线名单，玩家的「状态」列也会标在线） |
| GET | `/api/server/ranks?kind=&limit=&offset=` | 排行榜：`balance` / `playtime` / `deaths` / `kills`，非法值回落南瓜币 |
| GET | `/api/server/player?keyword=` | 按游戏 ID / 中文昵称 / UUID 查单个玩家档案：`profile` 基础资料 + `details` Plan 全量详情（IP、地理位置、客户端版本、扩展资料、各世界游玩时长、最近 20 次会话、PVP 击杀、历史昵称、MC 原版统计 Top 30 与分类汇总、扩展表格）+ `bindings` QQ 绑定；后台点玩家行即弹窗展示 |
| GET | `/api/server/psearch?q=` | 玩家候选（后台填「角色名」的输入框聚焦时用）：按游戏 ID / 中文昵称 / UUID 模糊找，最多 8 条；Plan 没开时 `available:false` |
| GET | `/api/server/commands` | 群里 9 条服务器命令的名字、别名与用途（供后台速查） |
| GET | `/api/bj/players` | 玩家全量列表（BlockJournal 聚合口径：游玩时长 / 上线次数 / 南瓜币 + `data/join-times.json` 的真实首次加入与 `#编号`） |
| GET | `/api/bj/player?uuid=` | 玩家完整档案：`profile`（BJ 口径）+ `join` + `balanceHistory` / `balanceLedger` + `skin` / `skinVersions` + `details`（Plan 深度资料：IP / 客户端 / 统计）+ `bindings`（QQ 绑定） |
| GET | `/skins/*`、`/uploads/*` | 皮肤材质静态图（指向 `public/skins/`） |
| GET | `/api/mcbridge/state` | 群服互通实时状态：每台服务器的配置、插件是否在线/版本、在线玩家、待绑定验证码数；`config` 里是全局开关与心跳间隔 |
| POST | `/api/mcbridge/settings` | body `{"servers":[...], "enabled":true, "heartbeatSec":120}` 保存群服互通配置（`servers` / `enabled` / `heartbeatSec` 都可单独传；校验 token/群/标识/模板/屏蔽词/关键词），立即生效 |
| POST | `/api/mcbridge/send` | 向指定已连接服务器发一条测试消息 `{"serverId":"survival","text":"…"}` |
| POST | `/api/settings` | body `{"chat":{...},"games":{...}}` 部分更新，非法值整批拒绝（400 + `errors`），成功立即生效并写 `bot_settings` |
| POST | `/api/settings/reset` | 恢复 `.env` / 代码里的默认值 |
| POST | `/api/settings/ai/test` | 用当前保存的 AI 配置发一次最小请求，返回模型回复或错误（不落库、不改设置） |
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
| GET | `/api/usage?limit=` | 命令调用统计（`bot_command_usage`，默认 100 最多 500） |
| POST | `/api/command` | body `{"input":"/签到","scene":"group","targetOpenid":"…"}`，本地执行一条命令并返回 `{ok,handled,output}`（与网页控制台、CLI 同一套逻辑） |
| GET | `/api/logs?level=&keyword=&from=&to=&limit=&offset=` | 运行日志检索，`from`/`to` 支持 `YYYY-MM-DD` 或 `YYYY-MM-DDTHH:mm` |
| DELETE | `/api/logs` | 清空数据库中的日志（文件存档不受影响） |
| POST | `/api/messages/media/cache` | 兼容旧版的单张图片补缓存接口（`{"id":"消息id","index":0}` → 下载到 `/msg-media/` 并返回 `local`）；当前页面默认直接用链接 + `no-referrer`，不再自动调用 |
| POST | `/api/messages/prune` | 消息附件保留策略：可带 `{"olderThanDays":7}` 同时保存策略（0 表示关闭），把超过 N 天消息的 `attachments` / `ark_data` 清空，正文永久保留；返回 `scanned` / `cleared` / `retentionDays` |
| GET | `/api/messages/attachment?id=&index=&mode=view\|download&exp=&sig=` | 消息附件代理：`mode=view` 内联查看/播放（视频不再被 QQ 的 attachment 头逼成下载），`download` 下载且用原名带后缀；支持 Range；新窗口链接带不了 header，改用 10 分钟有效的 `?exp=&sig=` 短时签名（不再接受 `?token=`，也可带 `X-Local-Token`） |
| GET | `/api/greeting/view?id=&exp=&sig=` / `/api/greeting/download?id=&exp=&sig=` | 图库条目查看 / 下载（本地读盘，链接型代理 QQ 链接，带正确文件名和类型；同样使用短时签名链接） |
| POST | `/api/greeting/cache` | 批量缓存到磁盘：`{"ids":[1,2]}`，把链接型条目下载存 `/greetings/` 并原地换成本地路径；返回 `cached` / `skipped` / `failed` |
| GET | `/api/greeting/list?kind=&type=&limit=&offset=` | 图库分页列表（默认 200、最多 2000，稳定按 `kind, id DESC`）：`kind` 为 `morning` / `night` / `both` / `media`（媒体库，消息附件自动登记的链接），`type` 按 `image` / `video` / `audio` / `file` 筛；每条带 `isLink` / `isLocal` / `expiresAt` / `linkExpired` / `url`，顶层另有 `total` / `hasMore` / `offset` / `limit` / `mediaRetention` / `mediaAutoPrune`（`enabled` / `intervalMin` / `lastAt` / `lastDeleted`）/ `mediaCounts` / `stats` / `mediaBase` / `totalBytesText` |
| GET | `/api/greeting/history?limit=` | 历史资源：从 `bot_messages.attachments` 扫出所有附件（图片/视频/语音/文件，按 url 去重、新的在前），带 `mediaType` / `expiresAt` / `inGallery` |
| POST | `/api/greeting/upload` | 本地上传：`{"kind":"both","data":"<base64>","fileName":"a.mp4","mediaType":"video"}`；图片 ≤8MB 自动压缩，视频/语音/文件 ≤32MB 原样落盘 |
| POST | `/api/greeting/add` | 加外链：`{"url":"https://…","kind":"both","mediaType":""}`（图片会先下载转存+压缩，拉不动才只存链接）；带 `from:"history"` 时改为**仅链接**导入（`kind=media`，带 `name` / `expiresAt`，不下载） |
| POST | `/api/greeting/base` | 保存媒体基址 `{"base":"https://bot.example.com"}`，空串清除 |
| POST | `/api/greeting/enable` | 启停：`{"id":1,"enabled":false}`（只影响早安/晚安轮转） |
| POST | `/api/greeting/kind` | 改用途：`{"id":1,"kind":"both\|morning\|night\|media"}` |
| POST | `/api/greeting/delete` | 删除：`{"id":1}`（本地文件一并删除，外链只删记录） |
| POST | `/api/greeting/compress` | 压缩大图：`{"limit":512000}`（可省，默认 500KB），只压 `/greetings/` 本地图片，视频/语音/文件与外链跳过 |
| POST | `/api/greeting/reset` | 所有条目用量清零，下次从第一张重新轮 |
| POST | `/api/greeting/cleanup` | 立即按保留策略清理自动登记的媒体链接（先清 `expires_at` 已过期的，再清超过保留天数 / 条数的；只删 `kind=media` 且未缓存到本地的外链记录，不动 `/greetings/` 文件）：可带 `{"maxRows":5000,"maxDays":7}` 同时保存默认策略（100~50000 条 / 0~365 天）；返回 `deleted` / `expired`（其中链接已过期清掉的） / `remaining` |
| POST | `/api/greeting/retention` | 保存图库保留策略 + 过期链接自动清除设置：`{"maxRows":5000,"maxDays":7,"enabled":true,"intervalMin":30}`（条数 100~50000、天数 0~365、间隔 5~1440 分钟），返回 `mediaRetention` 与 `mediaAutoPrune`；自动清除由 Scheduler tick 按间隔执行，启动时也跑一次 |
| GET | `/api/messages?keyword=&scene=&user=&from=&to=&since=&limit=&offset=` | 消息检索，返回 `total` 与当前页；`since=YYYY-MM-DD HH:mm:ss(.SSS)` 只取该时间（含）之后的新消息，右下角消息气泡轮询用（没新消息回包几乎为空）；每条带 `attachments`（附件 JSON：图片 / 视频 / 语音 / 文件）与 `arkData`（结构化卡片 JSON） |
| GET | `/api/events?type=&keyword=&from=&to=&limit=&offset=` | 事件检索，返回 `total` 与当前页 |
| GET | `/api/data` | 积分榜与倒计时 |
| POST | `/api/data/countdown/delete` | body `{"id":"..."}` 删除倒计时 |
| POST | `/api/data/reset` | body `{"confirm":"RESET"}` 清空全部数据 |
| GET | `/api/activities` / `/api/activity/list?groupOpenid=&status=&limit=&offset=` | 活动列表 + 概览统计（报名中/进行中/已结束/报名与到场），`status` 逗号分隔 |
| GET | `/api/activity/detail?id=` | 单个活动详情：报名/候补/到场名单、未来提醒计划 |
| POST | `/api/activity/create` | 新建活动 `{"groupOpenid","title","description","startAt","durationMin","endAt","signupUntil","capacity","remindBefore","mentionAll","notify"}`（附带 `notify:true` 立刻群发通知） |
| POST | `/api/activity/update` | 改时间/名额/状态/提醒/@全体：`{"id","title?","description?","startAt?","durationMin?","endAt?","capacity?","remindBefore?","mentionAll?","status?"}` |
| POST | `/api/activity/notify` | 群发活动通知：`{"id","notice","mentionAll"}` |
| POST | `/api/activity/signup/add` | 补录报名：`{"id","openid","name","note"}` |
| POST | `/api/activity/signup/status` | 改报名状态：`{"id","openid","status":"signed\|waitlist\|present\|absent\|canceled"}` |
| POST | `/api/activity/signup/remove` | 移除报名：`{"id","openid"}` |
| POST | `/api/activity/finish` / `/api/activity/cancel` | 结束 / 取消活动：`{"id"}`（取消可带 `reason`、`notifyGroup:false`） |
| POST | `/api/activity/delete` | 删除活动：`{"id"}` |
| GET | `/api/activity/templates?groupOpenid=` | 活动模板列表（内置 6 个 + 本群自存） |
| POST | `/api/activity/template/save` | 存模板：`{"id?","groupOpenid","name","title","description","durationMin","capacity","remindBefore","mentionAll"}` |
| POST | `/api/activity/template/delete` | 删模板：`{"id"}` |
| POST | `/api/activity/template/use` | 用模板发起活动：`{"groupOpenid","key","startAt?","notify?"}` |
| GET | `/api/schedule/list?scene=&kind=&contentType=&activityId=&enabled=&keyword=&page=&size=` | 定时任务分页列表（含内容类型标签、下次/上次执行时间） |
| GET | `/api/schedule/overview` | 定时统计：总数 / 启用停用 / 24 小时内待执行 |
| GET | `/api/schedule/categories` | 定时任务分类（场景、内容类型、可选群） |
| POST | `/api/schedule/create` | 新建任务：`{"scene":"group\|c2c","openid","kind":"at\|daily\|every","spec","content","enabled","createdBy"}` |
| POST | `/api/schedule/update` | 改任务：`{"id","content?","kind?","spec?","enabled?"}` |
| POST | `/api/schedule/toggle` | 启停：`{"id","enabled":false}` |
| POST | `/api/schedule/run` | 立即执行一条：`{"id"}` |
| POST | `/api/schedule/delete` | 删除任务：`{"id"}` |
| GET | `/api/members?limit=&sort=&scene=&group=&status=` | 群友列表，`limit=all` 显示全部（默认 100，最多 100000；后台「群友档案」用 `all`），`sort` 为 `messages` / `points` / `recent` / `commands`；`scene=c2c` 只看私聊过的，`group=<群 OpenID>` 只看那个群的人，`status=active\|left` 只看在群 / 已退群，都不传就是全部。每条带 `groupCount` / `groupList`（`+群名` 在群、`-群名` 已退群）/ `activeGroups` / `leftGroups` |
| GET | `/api/members/stats` | 全库群友状态（不受筛选影响）：`total` / `active`（至少还在一个群）/ `left` / `kicked`（已退群且含被踢）/ `c2cOnly` |
| GET | `/api/groups` | 群目录：机器人见过的群 + 群名 + 本地建档人数，筛选下拉用（没名字的额外给 `displayName`，用 OpenID 尾号兜底） |
| POST | `/api/groups/refresh` | 逐群调官方 `GET /v2/groups/{group_openid}/info` 把群名刷进本地（最多 20 个群），返回 `updated` / `failed` |
| GET | `/api/groups/state?groupOpenid=` | 群资料 + 机器人状态（官方 20261211 新增 `owner_openid` / `union_group_openid` / `admin_permissions`） |
| GET | `/api/groups/announces?groupOpenid=&cursor=&limit=` | 查询群公告列表（公告 + 入群须知，游标分页，返回 `nextCursor`）；官方 11253 表示需平台白名单 |
| GET | `/api/users/info?openid=` | 获取用户基本信息（昵称 / 头像 / 是否接收主动推送 / union_openid）；官方 40184001 表示无好友关系 |
| GET | `/api/members/search?q=&limit=&offset=&group=&scene=&status=` | 公共选人组件的数据源（就是群友档案）：群昵称 / QQ 名字 / 游戏角色 / 群名 / OpenID 都认，返回带公会归属与所在群的精简成员 + `total` / `hasMore`（`offset` 翻页）；`status` 默认 `active`（不含已退群），`all` 全要，`left` 只看已退群 |
| POST | `/api/members/sync` | 走**官方 QQ 机器人接口** `GET /v2/groups/{group_openid}/members` 名单**对账**：新人补档、官方没有的人标成已退群、昵称 / 群身份(`member_role`) / 入群时间(`joined_at`) 变了记录并写进变更历史。传 `{"groupOpenid":"…"}` 同步单个群，传 `{"allGroups":true}` 对齐全部群（最多 20 个），都不传默认取最近有消息的群；返回 `fetched` / `added` / `left`。官方接口是 QQ 开放平台内邀（白名单）能力，报 `40012010 应用无接口访问权限` / `11253` 时回 502 + `permissionDenied:true` 与白名单提示（**不会**自动改用 Q群管家；QQ 号请走「从 Q群 导入」） |
| POST | `/api/members/kick/candidates` | body `{"groupOpenid","criteria":{neverSpoke,lastSpeakDays,lastSeenDays,joinedBeforeDays,maxMessages,maxPoints,lastMcOnlineDays,activityId,activityMode,protectAdmins,includeLeft}}` → 按维度筛候选人（含 `activities` 可选项、`protectedCount`、`warnings`、`passwordRequired`） |
| POST | `/api/members/kick` | body `{"groupOpenid","openids":[…],"confirm":"确认踢出","password":"…"}` → 批量踢出（官方 `POST /v2/groups/{group_openid}/batch_remove_members`，每批 ≤20 自动分批）；成功写 `member_groups.leave_kind='kicked'` 并记变更历史；返回 `removed` / `failed[{openid,error}]` / `batches` |
| POST | `/api/members/qun/probe` | **检查登录态**：`{"groupOpenid":"…","groupCode":"1105621074","cookie":"uin=o…; skey=@…"}`，只拉 1 页 10 人，返回 `uin` / `groupCode` / `total` / `sample`，不写库 |
| POST | `/api/members/qun/pull` | **直连 Q 群管家拉名单**：`{"groupOpenid":"…","groupCode":"1105621074","cookie":"uin=o…; skey=@…","dryRun":true,"markLeft":false,"bkn":1564303409,"curl":"curl 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members' …"}`（`bkn` 可省略；给了 `curl` 就照浏览器原样重放，Cookie 可以不填）；服务端按 qun.qq.com 网页同样的 **`st=0&end=40` 一页 41 个**（两端都算，闭区间）循环拉全员，默认最多 5000 人（`bkn` 自动由 skey 算，手填则优先用），再并进档案，返回 `pulled` / `members` / `complete` / `debug` / `result{added,updated,claimed,rejoined,left}`；`dryRun` 只算差异不写库 |
| POST | `/api/members/qun/import` | **粘贴名单导入**（不需要 Cookie）：`{"groupOpenid":"…","text":"QQ号,群名片,昵称,身份,入群时间,最后发言\n10001,南瓜,…","dryRun":true}`；`text` 可以是 JSON 数组 / `{members:[…]}` / CSV / TSV，首行有表头会自动认列 |
| GET | `/api/member/detail?openid=&scene=&group=` | 单人完整档案（签到/活跃/命令/绑定/发言/所在群等）；`group` 指定从哪个群点进来的，禁言就针对那个群 |
| POST | `/api/member/profile` | body `{"openid","scene","note","tags":[],"favorite"}` 保存备注/标签/收藏 |
| GET | `/api/member/export.csv` | 导出全部群友档案（不再只取 500 条；UTF-8 BOM，Excel 可直接打开） |
| GET | `/api/gacha/cards?user=` | 完整卡池（20 张，含 id/名称/稀有度）；带 `user` 时额外返回该群友的 `stats`（累计/稀有度分布/每张卡张数） |
| GET | `/api/gacha/stats` | 抽卡总数、人数、稀有度分布、收集情况、欧皇榜 |
| GET | `/api/gacha/logs?user=&rarity=&limit=&offset=` | 抽卡流水，`user` 支持昵称模糊或 OpenID 精确匹配，另可按稀有度筛选 |
| GET | `/api/favor/overview` | 好感度概览：对机器人人数/总分、群友关系对/总分、今日与累计流水数 + 加分规则 + 8 级等级表 |
| GET | `/api/favor/boards?kind=bot\|received\|pairs&limit=&offset=` | 好感榜：`bot` 机器人好感榜、`received` 群友人气榜、`pairs` CP/单向关系榜（行内带等级名） |
| GET | `/api/favor/logs?kind=&keyword=&openid=&limit=&offset=` | 好感流水，可按 `bot`/`pair`、名字/来源/留言关键词、OpenID 筛选，倒序分页 |
| GET | `/api/fortune/overview` | 今日运势汇总：人数 / 平均分 / 最旺 / 最需要小心 / 等级分布（6 档）/ 签文构成 / 热门幸运色 / 语料库条数 / 来源清单 |
| GET | `/api/fortune/board?limit=&q=` | 今日运势榜（按分数倒序，可搜名字与 OpenID；只统计发过言的群友） |
| GET | `/api/fortune/member?openid=` | 某位群友今天的完整运势（含 markdown，和群里发 `/运势` 的结果完全一致；档案里没见过的 OpenID 也能算，`found=false`） |
| GET | `/api/fun/overview` | 趣味玩法概览：成就/赛马/转盘/投票/宠物/结缘/炸弹汇总 + 今日赛马（6 匹马赔率、押注数、冠军）+ 14 个成就定义与解锁数 + 转盘奖池 + 宠物形态 + 欢迎卡分类 + **每日玩法播报状态**（开关/时间/群名单/今天待发·到点·已发） |
| POST | `/api/fun/digest/send` | 立即发送一条每日玩法播报：发到已勾选的群（或请求体 `groups` 覆盖）；发到已保存名单时把今天记为已发，定时器不会重发 |
| GET | `/api/fun/race?day=` | 某天赛马：马匹赔率/冠军/解说 + 押注明细（未结算/赢/输/派奖） |
| GET | `/api/fun/wheel?limit=` | 转盘流水（倒序） |
| GET | `/api/fun/votes?limit=` | 最近投票 + 实时计票（选项票数/百分比/投票人） |
| GET | `/api/fun/pets` | 各群宠物：形态/等级/经验/被喂次数/最近喂的人 |
| GET | `/api/fun/bonds` / `/api/fun/achievements` / `/api/fun/bombs` | 结缘列表 / 徽章墙（含全网解锁人数）/ 进行中的数字炸弹 |
| GET | `/api/soup/overview` | 海龟汤概览：配置（含 `blocked` 题号）/ 对局统计 / 题库规模（按来源 / 难度）/ 最近对局 / `blocked{count,available,max}` |
| GET | `/api/soup/games?status=&day=&limit=&offset=` | 对局记录（行内带题目标题 / 难度 / 汤面 / 汤底 / 提示） |
| GET | `/api/soup/search?q=&limit=&offset=` | 题库检索（搜汤面或汤底，分页；每行带 `blocked` 标记，顶层 `blockedTotal`） |
| GET | `/api/soup/puzzle?id=` | 单题详情（汤面 / 汤底 / 提示 / 难度 / 来源 / `blocked`） |
| GET | `/api/soup/blocked?limit=&offset=` | 已屏蔽 / 下架的题目清单（题号 + 汤面 + 难度 + 来源） |
| POST | `/api/soup/block` | 屏蔽 / 下架题号：`{"ids":"12, 20-30"}` 或 `{"ids":[12,20]}`（区间 / 去重 / 校验 1~题库总数，上限 5000），返回 `blocked / blockedCount / available / added` |
| POST | `/api/soup/unblock` | 解禁题号：`{"ids":"12, 20-30"}` 或 `{"all":true}` 全部解禁 |
| GET | `/api/welcome/overview` | 新人欢迎概览：配置、每个群会不会发（`active`）、Markdown 预览（配图是否需媒体基址）、今日/累计入群数、最近入群 |
| POST | `/api/welcome/preview` | 按请求体里的文案（`welcome: {title,greeting,notes,image,buttons}`）生成预览，不保存 |
| POST | `/api/welcome/test` | body `{"groupOpenid"}`：立刻给该群发一张示例欢迎卡（用当前保存的配置） |
| GET | `/api/welcome/recent?limit=` | 最近入群记录（从 `GROUP_MEMBER_ADD` 事件读） |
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

### 群友档案：资料变更历史与批量踢出（2.61）

- **全量显示与按群记名（2.67–2.69）**：后台列表一次取全库（`/api/members?limit=all`，不再卡 500 条）；**2.80 分块渲染**：前端先渲染 200 行，表尾「继续加载」滚到底自动追加，提示显示「已显示 X / Y 位」，筛选 / 全选 / 批量踢出仍按全量计算；`bot_member_groups.group_card` 按群单独记群名片（同一个人在不同群的名字不一样，改名判定也按本群旧名片比）；列表与详情统一标「无 OpenID」（`qun:<QQ号>` 占位）、「无 QQ 号」、「已退出 / 已被踢出」、「禁言中」；私聊按人分卡、消息卡片内可直接回复。

- **⚡ 一键获取群成员**：按当前筛选的群（或全部群）调官方 `GET /v2/groups/{group_openid}/members` 名单存进 MySQL——新人补档、官方名单里没有的标「已退出」；官方名单里的名字变了也会更新（`group_name` / `name` 写回）。
  - **官方接口没权限（`40012010 应用无接口访问权限` / `11253`，QQ 开放平台内邀·白名单能力）**：不是程序问题，需要到 QQ 开放平台申请「群成员列表 / 群成员管理」接口权限；「⚡ 一键获取群成员」**只用官方接口**，报错时原样提示，不会改用 Q群管家。「从 Q群 导入」是另一种数据来源（qun.qq.com 的 QQ 号 / 群名片 / 群内最后发言），两者互不替代。官方成员列表还会带回群身份（`member_role`：member / admin / owner）与入群时间（`joined_at`），同步时写进 `bot_member_groups.qun_role` / `join_at` 并记变更历史（source=official）。
- **资料变更历史（每项）**：表 `bot_member_changes`（`openid`, `group_openid`, `field`, `old_value`, `new_value`, `source`, `changed_at`）。会在这些时候自动记一条：同步官方名单发现名字变了（source=official）、Q群导入补 QQ号 / 群名片 / 入群时间 / 最后发言 / 群身份（qun）、成员进群 / 退群 / 被踢（event / kick / sync）。详情抽屉里按字段分组列出「改前 → 改后 · 时间 · 来源」。
- **详情显示 ID**：详情顶部新增「ID」区：OpenID、QQ 号、当前群 OpenID 都带「复制」按钮，并显示档案主键 `场景:OpenID`。
- **列表**：`member-table.compact` 行高压缩、信息更密：勾选框 · 群友/QQ · 状态/所在群（在群 / 已被踢出 / 已退出 + 各群 chip，被踢的群用红色）/ 发言 · 积分 · 等级 · 命令 · MC · 最后发言 · 最近出现 · 收藏。
- **批量踢出**：表头全选 / 行勾选 → 「批量踢出所选」；目标群是「批量管理」里的群下拉。走官方 **`POST /v2/groups/{group_openid}/batch_remove_members`**（单次最多 20 个 openid、30 QPM → 超过 20 人自动分批，每批间隔 300ms）。成功的人 `member_groups` 标 `in_group=0, leave_kind='kicked', kicked_by, kicked_at`（档案 / 历史发言 / 积分 / 备注都保留，档案标签显示「已被踢出」），自己退的 `leave_kind='left'` 显示「已退出」。
- **按维度筛人踢出**（后台「群友档案 → 批量管理 · 按维度筛人踢出」）：最后发言早于 N 天前、最近活跃早于 N 天前、入群早于 N 天前（Q群导入才有入群时间）、本群发言 ≤ N、签到积分 ≤ N、MC 最后上线早于 N 天前（只筛绑定了 MC 的，走 Plan 只读库；从未上线也算，Plan 没连上时跳过该维度并提示）、是否报名某个活动（报名了 / 没报名）、从未在本群发言；默认保护管理员 / 群主（可关）、默认只筛在群成员（可选也筛已退群 / 已被踢的）。筛完列出候选表（带 最后发言 / 活跃 / 入群 / 身份 / MC 最后上线），可全选候选一起踢。
- **二次确认 + 密码**：点「确认执行踢出」前会弹红色确认框：显示人数 + 名单，必须手工输入「确认踢出」；网页还可以设置「踢人确认密码」（`RuntimeSettings.memberAdmin.kickPassword`，存在 `bot_settings.runtime`，留空 = 只用确认文字；接口 `POST /api/members/kick` 会用 403 校验）。
- 迁移：`deploy/migrations/017-member-changes.sql`（CREATE TABLE `bot_member_changes` + `bot_member_groups` 加 `leave_kind` / `kicked_by` / `kicked_at`，幂等）；启动时也会自动建表 / 补列。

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
- 拉全员：`POST /cgi-bin/qun_mgr/search_group_members`，`st=0&end=40` 一页 41 人（`end` 闭区间、跨度不能超过 40），一直拉到空页；bkn 由 `skey` 算（带不带 `@` 两个都试，首页哪个通用哪个翻页）。

### 给本地程序发消息（HTTP）

默认只监听 `127.0.0.1:8788`。如果设置了 `QQBOT_HTTP_TOKEN`，所有请求都要带 `X-Local-Token`。

```bash
# 健康检查
curl http://127.0.0.1:8788/health

# 发主动群消息
> 官方 20261218：`/send` 可带 `suggest_prompt`（单聊文本/Markdown 自动建议，最多 3 条、每条 ≤20 字）或 `is_wakeup`（互动召回，与 msg_id / event_id 互斥）；富媒体与卡片带这些字段会被本地拦下。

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

# 发图库里的图：给图库图片 id 就行（本地图 / 外链都支持，id 见 GET /api/greeting/list）
curl -X POST http://127.0.0.1:8788/send \
  -H 'Content-Type: application/json' \
  -H 'X-Local-Token: 你的本地Token' \
  -d '{"scene":"group","openid":"群OpenID","msg_type":7,"media_gallery_id":12}'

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

**图片**：按钮里不能放图片（官方按钮只有文字标签），但 **markdown 正文可以内嵌公网图片**，语法 `![晨光 #369px #800px](https://…)`（宽高按真实比例算好，见「图库」章节），QQ 平台会下载转存；也可用 `qqbot-media://` 引用已上传素材。早安配图就是这么做的，见下方 `/早安图`。
**按钮权限说明**：这里用的是**内嵌指令按钮**（actionType=2），不用去后台申请「消息按钮模板」。发送走三级降级——① Markdown + 按钮（最漂亮）→ ② Markdown 没权限就用**纯文本 + 按钮**（按钮照样能点、能翻页）→ ③ 连按钮都发不出去才退回纯文本。发 `/按钮自检` 可在群里实测到哪一级，并按提示处理。要想 Markdown 卡片样式，去 q.qq.com 后台申请 Markdown 能力（每月 15-20 号审核）。

| 命令 | 说明 |
| --- | --- |
| `/help` | 命令列表 |
| `/menu`（`/菜单`） | 发指令菜单图，`/menu 2`～`/menu 4` 翻页（共 4 页 131 条，**全部注册命令都在图上**，含 `/心动物语`，描述里带常用别名如 `（/余额）`，发图失败回退文本） |
| `/fix <输错的指令>`（`/纠错`） | 指令纠错；输错命令时也会自动提示最接近的正确指令 |
| `/ping` | 测试在线 |
| `/id` | 查看当前群/用户 OpenID（用于填白名单） |
| `/id <关键词>` | 查玩家库：游戏 ID ↔ 中文昵称 ↔ UUID（含基岩 `.` 前缀） |
| `/search <关键词>`（`/搜索`） | 本地搜索：玩家库 + 入库的群消息记录 |
| `/config`（`/群设置`，管理员） | 查看/设置本群：欢迎语开关与文本 |
| `/config welcome on\|off` | 开关本群入群欢迎（机器人被拉进群时发的那条；新人进群欢迎见下面 `/入群欢迎`） |
| `/入群欢迎 [开\|关\|测试]`（`/新人欢迎`、`/新成员欢迎`，管理员） | 新人进群欢迎：不带参数看状态；`关` 本群不再发（自动改成「指定群」名单、把其它群列进去）；`开` 本群重新开启；`测试` 立刻发一张示例欢迎卡到本群 |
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
| `/好感度 [@群友]`（`/favor`、`/我的好感`） | 不带参数看自己：对机器人好感等级/进度、今日已得（每天上限 50、本小时上限 15）、收到群友好感与冷却规则；带 `@群友` 看你们之间的双向好感 |
| `/送好感 @群友 [留言]`（`/夸夸`） | 给群友送好感 +3，每天 3 次、同一人每天一次、**两次至少间隔 10 分钟**（换对象也算）；留言最多 60 字，不能送自己 |
| `/好感榜 [页码]`（`/好感排行`） | `/好感榜` 机器人好感榜 · `/好感榜 群友` 人气榜 · `/好感榜 CP` 关系榜，带翻页与跳榜按钮 |
| `/周报 [@群友]`（`/我的周报`、`/群周报`） | 个人群周报（最近 7 天）：发言条数与字数、最活跃时段/一天、常用命令 Top3、签到、对机器人好感、钓鱼/图鉴，最后一句本周评语 |
| `/成就 [@群友]`（`/徽章`） | 成就徽章墙（14 个）：看自己时达成条件**自动解锁**并奖积分（不重复发）；`@群友` 只看不开 |
| `/赛马`（`/赛马场`） | 今日赛马：6 匹马 + 赔率（每天固定），20:00 前可押注；20:00 后自动结算并公布冠军、中奖名单 |
| `/押注 <马号> <积分>` | 用签到积分押注（5~200 分，每人每天一注），押中按赔率结算发积分 |
| `/转盘`（`/幸运转盘`） | 花 5 积分转一次，每天 3 次；奖池：积分 2/5/10/20/50、群宠经验 +5、谢谢参与 |
| `/数字炸弹 [上限]`（`/炸弹`） | `/数字炸弹` 开 1~100（或 `/数字炸弹 开始 200`、`/数字炸弹 200`），`/数字炸弹 42` 来猜，猜中炸弹的 boom 结束 |
| `/投票 标题 \| 选项1 \| 选项2` | 发起群投票（2~10 个选项）；`/投票 编号 选项号` 投票（可改票）、`/投票 编号` 看结果与进度条、`/投票 结束 编号`（发起人或管理员）、`/投票 列表` |
| `/宠物`（`/群宠物`） | 本群宠物状态：等级形态、经验进度条、被喂次数；`/宠物 改名 新名字` 改名 |
| `/喂宠物`（`/投喂`） | 喂本群宠物 +5 经验（每 60 秒一次；第一次喂自动领养），升级会进化换形态 |
| `/结缘 [@群友]` | 双向好感合计到 30 分就能结缘；`/结缘` 看自己的结缘、`/结缘 解除 @群友` 解除 |
| `/塔罗`（`/今日塔罗`） | 每日塔罗牌：22 张大阿尔卡那，正/逆位 + 关键词 + 牌意 + 今日指引（同一人同一天固定） |
| `/玩法 [分类]`（`/guide`、`/分类`） | 不带分类＝再发一次 @机器人 欢迎卡；`/玩法 娱乐` 等列出该分类的全部命令（娱乐/互动/养成/排行/活动/服务器/工具/全部） |
| `/玩法播报 开 [HH:MM]` / `关` / `现在` / 状态（管理员，`/玩法日报`、`/每日玩法`） | 把本群加入 / 移出每日玩法播报名单并开关、看状态、立刻给本群发一条；发到哪些群与时间也可在网页后台勾选 |
| `/海龟汤 [问 问题\|提示\|猜 推理\|揭底\|换一题]`（`/汤`、`/soup`） | 海龟汤情境推理：不带参数＝开局 / 看进度；`问 问题` 让 AI 裁判只回「是 / 不是 / 无关」；`提示` 给一条线索；`猜 推理` 猜中 +15 积分；`揭底` 看答案；`换一题` 换题（题库 17,955 题） |
| `/倒计时 名称 YYYY-MM-DD` | 创建倒计时；`/倒计时` 查看，`/倒计时 删除 名称` 删除 |
| `/骰子 3d6` | 掷骰子，支持 `次数d面数`，直接 `/骰子` 掷 1d6 |
| `/猜拳 石头\|剪刀\|布` | 猜拳 |
| `/硬币` | 抛硬币 |
| `/抽签` | 从 700 签（观音灵签 100 + 每日三签 600）里随机抽一签，带签诗、签意与提醒 |
| `/运势` | 每日运势（同一用户当天固定）：评分与 6 档点评、今日签文、黄历+现代宜忌、7 项分项运势、幸运锦囊、今日一句（约 2.55 万条开源语料） |
| `/随机数 [最小值] [最大值]` | 随机整数，默认 1-100 |
| `/一言` | 从 19,426 条开源金句里随机来一句（带出处） |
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

**展示范围**：后台「服务器 → 展示群」勾选后，只有选中的群能用这 9 条服务器命令，其它群和私聊会被挡住；**一个都不勾 = 所有群都能看**（默认）。保存写进 `bot_settings.runtime.serverInfo.groups`，立即生效、不用重启。

> 这几个命令的数据全部来自 **Plan 插件的只读库**（`QQBOT_PLAN_DB`，默认 `plan`），机器人不连服务器进程、不需要 RCON，也不写 Plan 的任何表。
> 后台「玩家」页的查询逻辑移植自 BlockJournal，界面是 QQBot 原生深色风格：玩家档案来自同一 Plan 库，首次加入时间优先 `data/join-times.json` 快照；南瓜币曲线/明细与皮肤记录读 BlockJournal 主库（`QQBOT_BJ_DB`，默认 `postracker`，可用 `QQBOT_BJ_DB_HOST/PORT/USER/PASSWORD` 覆盖），主库不可用时对应区块自动降级，不影响其余资料。
> 南瓜币余额取 `plan_extension_graph_economyvault_playerbalanceovertime` 里**每个玩家最新一条采样**（Plan 按自己的间隔记录，通常几分钟一次），所以和刚在游戏里花掉的钱可能差几分钟；
> 从没被采样过的玩家会显示「还没有南瓜币采样数据」。`/在线` 用 `plan_sessions.session_end` 为空/0 判断，服务器崩溃没闭合的会话可能短暂多算，Plan 下次采样后自愈。
> `/玩家列表` 按「在服 > 最近上线」排序，有多少人列多少页；玩家改过名或换过 UUID 会各占一行（Plan 按 UUID 记人），找具体的人用 `/玩家 <名字>`。
> 三个排行榜都从 `plan_sessions` 聚合：在线时长 = `SUM(session_end - session_start)`（**含挂机**），阵亡 = `SUM(deaths)`，
> 击杀 = `SUM(mob_kills) + plan_kills 里该玩家作为 killer 的次数`；只列有数据的玩家，同样每页 10 人、有多少列多少页。
> 中文昵称走 `plan_nicknames`，基岩角色在库里带前导点（`.Player123`），输入时不带点也能匹配到。
> `/玩家` 的皮肤按 UUID 依次查 LittleSkin（`QQBOT_SKIN_API`，默认 `https://littleskin.cn`）和 Mojang，取到 64×64 材质后在本地渲染成正视图 PNG 再发送，结果缓存 30 分钟；缓存过期只做一次校验，材质地址（内容哈希）和模型都没变就沿用旧纹理与旧图，不重新下载、不重新渲染；
> 用 `QQBOT_SKIN_ENABLED=false` 可关掉。**基岩版皮肤只存在玩家客户端**，Floodgate 的虚拟 UUID 在服务端拿不到材质，所以 `/玩家` 对基岩角色只发文字并说明。

### MCSM 面板嵌入

后台「服务器 → MCSM 面板」（`?tab=server&svtab=mcsm`）把已经部署好的 MCSManager 网页直接嵌进后台，不用另开标签页：

- 填面板地址（例如 `https://mcsm.mchappyhut.club`）点「保存并加载」，存到 `bot_settings.runtime.serverInfo.mcsmUrl`，立即生效；登录仍是 MCSM 自己的账号密码，机器人不代存账号。
- **HTTPS 后台只能嵌 `https://` 地址**：填 `http://IP:端口` 会被浏览器按混合内容拦掉（控制台报 `Mixed Content ... must be served over HTTPS`），后台会在保存时就拒绝并提示；给 MCSM 配好 HTTPS 入口（如反代到 `mcsm.mchappyhut.club`）再填。需要直达某个实例可填带 hash 的地址，如 `https://mcsm.mchappyhut.club/#/instances/terminal?daemonId=…&instanceId=…`。
- 工具栏：刷新、新窗口打开、全屏（Esc 退出）；同一地址在页签间切换不重载，保留面板登录态。MCSM 的启停、控制台、文件管理全部由原面板提供，本机器人只负责嵌入。
- 若面板返回 `X-Frame-Options` / `CSP frame-ancestors` 拒绝被嵌（页面空白或提示拒绝连接），先用「新窗口打开」应急；长期建议给 MCSM 反代一个同主域子域名，或在反代里去掉这两个响应头，例如 Caddy：

  ```caddy
  mcsm.mchappyhut.club {
      reverse_proxy 127.0.0.1:23333 {
          header_down -X-Frame-Options
          header_down -Content-Security-Policy
      }
  }
  ```

  然后在后台把地址填成 `https://mcsm.mchappyhut.club`（与后台同主域，Cookie 仍是第一方，登录更稳）。

### 群服互通（自研 EasyBot 替代）

后台「服务器 → 群服互通」（`?tab=server&svtab=bridge`）把现有的 **EasyBot 2.x 服务端插件**直接接到本机器人，不需要再单独跑 EasyBot 主程序：

- **接入方式**：机器人 HTTP 服务在 `/bridge` 暴露 WebSocket 网关（复用现有端口，Caddy 反代 `wss://qqbot.mchappyhut.club/bridge` 即可），协议兼容 `easybot-team/easybot-bridge`：服务端发 Hello → 插件回 Identify（token 认出是哪台服务器）→ 回 IdentifySuccess → 双向 Packet/CallBack。
- **后台全局配置**（`bot_settings.runtime.mcBridge.enabled` / `heartbeatSec`，网页「服务器 → 群服互通」顶部）：**群服互通总开关**（关掉后插件 Identify 一律被拒，关闭码 4002，重新打开插件会自动连回来）与**心跳间隔**（10~600 秒，写进握手 Hello 的 `interval`，默认 120）。
- **后台每台服务器一组配置**：标识、显示名、token（6~128 位、不含空格）、对应 QQ 群、**绑定平台（可多选：java / bedrock，Java 基岩互通服两个都勾）**、**启用这台服务器**（关掉的服务器同样拒连、不转发）、游戏聊天→QQ、QQ→游戏、进退服播报、死亡播报、允许游戏内绑定、强制绑定踢出与提示语、验证码有效期、**QQ→游戏 转发间隔**（同一 QQ 用户连发只转第一条，0 = 不限）、**群里绑定关键词**（默认「绑定」，可改成「绑定角色」之类）、**文案模板**、**屏蔽词**。保存写 `bot_settings.runtime.mcBridge.servers`，立即生效不用重启。
  - **文案模板**（留空 = 用默认，`{占位符}` 发消息时替换，不认识的占位符原样保留，单条最多 200 字）：`relayGameFormat` 游戏聊天→QQ（`{server}` `{player}` `{message}`，默认 `【{server}】{player}：{message}`）· `relayQQFormat` QQ→游戏（`{server}` `{name}` `{content}`，默认 `[QQ] {name}：{content}`）· `joinFormat` / `leaveFormat` 进退服播报（`{server}` `{player}`）· `deathFormat` 死亡播报（`{server}` `{player}` `{killer}` `{message}`，默认 `【{server}】{message}`）· `bindSuccessReply` 绑定成功群内回复（`{server}` `{player}` `{member}` `{platform}` `{uuid}` `{uuidNote}`）。
  - **屏蔽词**（`qqBlockWords` 看群消息 / `gameBlockWords` 看游戏聊天与死亡播报；不分大小写、包含即不转；最多 50 个、每个 ≤30 字）：命中任意一个就跳过转发。
  - **绑定平台多选（`platforms: ('java'|'bedrock')[]`）**：老配置的单个 `platform` 字段仍认（按单平台处理），新保存统一写 `platforms`。群里绑定验证码时自动认平台：① 这个角色名在某个平台已有绑定 → 沿用；② 名字以 `.` 开头（Floodgate/Geyser 基岩前缀）→ 基岩，其余 → Java（得在勾选的平台里）；③ 都不是 → 勾选列表里第一个。插件查询绑定状态（`QUERY_BIND_STATUS` / `IS_AUTHENTICATED` / `PLAYER_JOIN` 强制绑定判定）会在勾选平台 + java/bedrock 两边都查。
- **MC 侧要做的**（每台后端服各配一份）：
  1. 确认 `plugins/` 里有 EasyBot 插件（云服务器备份里是 `EasyBot-2.4.0.jar.bak`，要改回 `EasyBot-2.4.0.jar` 才会加载；改完重启或重载服务器）；
  2. 改 `plugins/EasyBot/config.yml`：

  ```yaml
  service:
    url: "wss://qqbot.mchappyhut.club/bridge"   # 和机器人在同一台主机时可用 ws://127.0.0.1:8788/bridge
    token: "后台「群服互通」里这颗服务器的 token"
    ignore_error: true   # 要启用「强制绑定」踢出时改成 false
  ```

  代理（Velocity）本身不装，装在后面的 survival / minigames / skyblock / 无规则等后端服；每台用不同的服务器条目和 token（同一 token 只能认一台，后连的会顶掉先连的）。
- **绑定流程**：玩家游戏内 `/easybot bind` → 插件向机器人申请 6 位验证码（默认 5 分钟有效）→ 玩家在映射的 QQ 群发 `绑定 #验证码`（带不带 `/`、全角 `＃` 都认）→ 机器人写入 `bot_mc_bindings` 并回群确认，同时推 `BIND_SUCCESS_NOTIFY` 让插件播报。
- **实时在线玩家（后台概况用）**：`McBridgeHub.queryPlayers()` 给插件发 `PLAYER_LIST` 请求（JSON over WS，callback 回包），拿到插件自己看到的在线玩家（`player_name` / `player_uuid` / `bedrock`）；`queryServerInfo()` 发 `GET_SERVER_INFO` 拿 `server_name` / `server_version` / `has_geyser`。插件版本不支持或超时 → 退回插件 `PLAYER_JOIN` / `SYNC_ENTER_EXIT_MESSAGE` / `SERVER_STATE_CHANGED` 事件累积的名单；结果缓存 8 秒。
  - **不会动玩家 UUID**：绑定只在机器人自己的 `bot_mc_bindings` 里记 QQ ↔ 角色名 / 平台 / UUID 的对应关系；UUID 取自插件 `PLAYER_JOIN` 上报的真实值（只保存不修改），不写服务器 `usercache.json`、正版/外置登录数据或任何玩家存档。
  - 绑定沿用现有名额限制（`QQBOT_MC_DEFAULT_JAVA` / `QQBOT_MC_DEFAULT_BEDROCK`，默认各 1；管理员 `/名额 @某人 java 3` 可调）；名额满了会直接回群提示。
  - 群里 `/我的绑定`、`/解绑`、后台「服务器 → MC 绑定」照常可用；开启「强制绑定」且插件 `ignore_error: false` 时，未绑定玩家登录会被踢出并显示后台填的提示语（踢出由插件执行，同样不改玩家数据）。
- **消息转发**：群里的普通聊天按 `relayQQFormat` 进游戏（`/` 开头的命令不转、屏蔽词命中不转、同一人 `qqCooldownSec` 秒内不重复转）；游戏聊天按 `relayGameFormat` 回群，进退服与死亡播报按各自模板，开关都在后台独立控制。后台还能点「发测试消息到游戏」验证链路。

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
| `/ai <问题>` / `/ai清空` | AI 对话（先在网页「设置」页填接口地址/Key/模型并启用，或配 `QQBOT_AI_*`），带个人会话历史；这两条**不上群菜单图**，只在 `/help` 里出现 |
| `/config chat on\|off`（管理员） | 开关本群闲聊接话；`/config` 里能看到当前是「跟随全局」还是单独开关 |
| `/防刷 开\|关 [频率] [重复] [warn\|silent\|mute] [禁言秒]`（管理员） | 防刷屏：每分钟条数、重复告警阈值、黑名单、处置动作；**连续重复与触发关键词自动禁言在网页「设置」页配** |
| `/黑名单 加\|删\|列表 [词]`（管理员） | 群级关键词黑名单 |
| `/违规记录`（管理员） | 查看本群防刷屏命中记录 |
| `/禁言 @群友 [时长] [原因]`（管理员） | 按 @ 或昵称禁言，时长支持 `1s` / `30s` / `10m` / `2h` / `1d` / `30d`（默认 10 分钟，最短 1 秒；**QQ 官方单次上限 30 天**，填更多会被本地拦下），会记原因；也可直接填 OpenID。群主/管理员也能提交，能否成功由 QQ 群权限决定 |
| `/解禁 @群友` / `/解禁 全部`（管理员） | 解除单人禁言或清空本群所有禁言 |
| `/禁言列表` / `/禁言记录`（管理员） | 查看当前禁言（含剩余时间、原因）与最近 20 条禁言/解禁记录 |
| `/群信息`（管理员） | 查群资料与机器人状态：群主 openid、统一标识、管理员权限（移出成员 / 撤回他人消息 / @全部成员）、主动消息与接收范围 |
| `/群公告 [数量]`（管理员） | 查群公告列表与入群须知（置顶、已读人数、发布时间），官方 11253 表示需白名单 |
| `/我的资料 [openid]`（`/用户资料`、`/whoami`） | 查官方用户基本信息，不填 openid 查自己；40184001 表示无好友关系 |
| `/入群申请`（管理员） | 拉取待审批申请（只显示昵称与申请ID）；`/审批 @群友 approve\|decline [申请ID]`，也认昵称或 OpenID |
| `/群成员 [数量]`（管理员） | 拉取群成员列表（只显示昵称，方便直接 @ 或写名字） |
| `/提醒 [@群友\|昵称\|group 本群] 2026-12-04T10:00 内容` | 一次性定时提醒；不填目标即当前会话，写 `@某人` / 昵称则私聊提醒他 |
| `/早安` | 立刻发一条早安（44 条内置文案随机，元气/治愈/搞怪/生存服梗/天气/文艺六类） |
| `/早安开 [08:00]`（管理员） | 开启本群每日早安，默认早上 8 点，每天随机一条、不重样 |
| `/早安关`（管理员） | 关闭本群每日早安 |
| `/早安图 https://…`（管理员） | 兜底用：给早安写死内嵌配图（多个 HTTPS 链接逗号隔开随机选一张），`/早安图 off` 取消。**正常配图请用后台图库**，见下方「图库」章节 |
| `/晚安` | 立刻发一条晚安（48 条内置文案随机，温柔/搞怪/生存服梗/星空/治愈/简短六类） |
| `/晚安开 [23:30]`（管理员） | 开启本群每日晚安，默认 23:30，每天随机一条、不重样 |
| `/晚安关`（管理员） | 关闭本群每日晚安 |
| `/图库`（`/配图`） | 看图库有多少张、用过几张、媒体基址配没配 |
| `/每天 HH:MM 内容` / `/每分 N 内容` | 每日/周期任务 |
| `/任务列表` / `/任务删 <id>` | 查看/删除定时任务（**网页后台「定时」页更全**：能筛选、改时间、开关、立即发一条） |
| `/订阅 <RSS_URL> [关键词]` / `/订阅列表` / `/订阅删 <id>` | RSS/Atom 订阅，每 10 分钟拉新条目发到当前会话 |
| `/活动`（`/活动列表`） | 本群活动列表：状态、时间、报名数，带「报名 / 名单 / 发起」按钮 |
| `/活动发起 标题 \| 时间 \| 名额 \| 说明`（管理员） | 发起活动并群发带按钮的通知，自动排提醒；时间支持 `12-12 20:00`、`明晚 8:00`、`+90`，末尾可加 `提醒:60,10` |
| `/报名 [编号] [备注]`（`/join`） / `/退报名 [编号]`（`/quit`） | 报名 / 退出；名额满自动进候补，有人退出按先来后到补位 |
| `/名单 [编号] [页码]`（`/报名名单`） | 报名 / 签到 / 候补名单，20 人一页，带翻页按钮 |
| `/活动签到 [编号] [@人]` | 到场签到，管理员可代签；候补签到直接转正 |
| `/活动统计 [编号]` | 单场出勤率与到场名单；不带编号看最近 10 场总览 |
| `/活动通知` / `/活动提醒` / `/活动改` / `/活动结束` / `/活动取消`（管理员） | 再群发一次 / 调提前提醒分钟 / 改标题时间名额 / 提前结束 / 取消并尽量私聊报名者 |
| `/活动模板`（`/活动预设`） | 模板列表：内置 6 个（副本团 / 周末比赛 / 观影会 / 语音开黑 / 建筑活动 / 群务会）+ 本群自存，按钮直接一键开 |
| `/活动模板用 <模板名\|编号> [时间]`（管理员） | 用模板发起，时间默认今天 20:00（过了或不足 30 分钟就明天 20:00），可不填 |
| `/活动模板存 <名字> [活动编号]` / `/活动模板删 <名字\|编号>`（管理员） | 把某场活动存成模板（同名覆盖）/ 删本群模板（内置删不掉） |
| `/天气 [城市]` | 查天气，接口可用 `QQBOT_TOOL_WEATHER_URL` 自定义（`{city}` 占位） |
| `/翻译 <目标语言> <文本>` | 翻译，默认 MyMemory，可用 `QQBOT_TOOL_TRANSLATE_URL` 自定义 |
| `/搜索 <关键词>` | 需配置 `QQBOT_TOOL_SEARCH_URL`（支持 `{q}` 占位） |
| `/群报` / `/词云` | 群聊日报与热词 Top 20（文字柱状图，自动过滤口水词） |
| `/词云屏蔽 [列表\|加 词\|删 词\|重置\|清空]`（管理员） | 管理词云不统计的词；相同、互相包含或与屏蔽词有重叠的词都会被挡掉，后台「设置」页也能改 |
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

**每日运势与语料库（v2）**：`/运势`、`/抽签`、`/一言` 和 `/md模板 运势` 共用同一套开源语料，按「用户 + 东八区日期」确定性抽取，同一天同一人固定、运行时不联网。语料约 **2.55 万条**，生成在 `src/data/fortune.json`（约 2.2MB，随代码走，首次算运势时懒加载；`src/data/fortune.ts` 是轻量类型与入口）；改了上游或想重新筛词条时运行 `node scripts/build-fortune-data.mjs`（源文件下载到 `.workbuddy/fortune-src/`，见脚本头注释）：

| 来源 | 许可 | 用途 / 条数 |
| --- | --- | --- |
| [ruanyf/fortunes](https://github.com/ruanyf/fortunes) `data/chinese`、`data/diet` | BSD | 今日一句 19,426 条（已筛掉过短/过长、注释尾巴与不适合词条）、建议 99 条 |
| [mmlong818/daily-fortune](https://github.com/mmlong818/daily-fortune) | MIT | 每日三签 600 组：签诗、等级、7 项运势（4,176 条）、幸运池（颜色 32 / 物品 50 / 行动 50 / 地点 50） |
| [hhym/guanyinlingqian](https://github.com/hhym/guanyinlingqian) | 数据 CC BY 4.0 / 代码 MIT | 观音灵签 100 签：签号、等第、签题、签诗、白话、提醒 |
| [10XuQ/astrbot_plugin_goodluck](https://github.com/10XuQ/astrbot_plugin_goodluck) | MIT | 宜 42 / 忌 36 / 建议 30 / 幸运颜色 20 / 方位 8 / 黄金时段 8 / 6 档等级点评 |
| [16bh/dsh-pc-almanac](https://github.com/16bh/dsh-pc-almanac) | MIT | 程序员黄历宜忌 36 组、方位 8、饮品 15、工具 9 |
| [6tail/lunar-javascript](https://github.com/6tail/lunar-javascript) 1.7.9 | MIT | 黄历宜 109 词 / 忌 85 词 |

运势组成：评分 0~100 → 6 档等级（大吉/中吉/小吉/平/小凶/大凶，按 90/75/60/40/20 分界）与点评；今日签文按等级匹配等第（上/中/下签或大吉~凶，两套签按约 3:7 抽）；宜忌各 2 条（1 条黄历词 + 1 条现代事项）；7 项分项运势（恋爱/事业/财运/健康/人际/干饭/摸鱼）；幸运数字/颜色/方位/物/地点/行动/黄金时段；今日一句带出处；今日建议。仅供娱乐，不构成任何现实建议。

后台「群玩法 → 🔮 运势」页就是这套结果的看板：概览、等级分布、今日运势榜、群友运势查询（和群里 `/运势` 结果完全一致）、语料库清单；数据走 `/api/fortune/*`，运势本身**不落库**（纯函数按 OpenID + 日期算），所以不需要新表。榜单只算发过言的群友（Q群导入的占位行名字可能是乱码，不计）。

**趣味玩法（2.52.0 新增）**：

- **赛马押注**：每天 0 点生成 6 匹马与赔率（按日期哈希，同一天固定，不落库）；`/押注 马号 积分` 扣签到积分下注（5~200，每人每天一注），20:00 后任何 `/赛马` 都会自动结算：按 `赔率 × 下注` 派奖（写回同一个签到积分账户）。表 `bot_race_bets`。
- **幸运转盘**：`/转盘` 花 5 积分，每天 3 次；权重奖池（积分 2/5/10/20/50、群宠 +5 经验、谢谢参与）；流水 `bot_wheel_logs`（也用于每日限次与成就计数）。
- **数字炸弹**：每个会话一条状态 `bot_bombs`（范围 low~high + 炸弹 secret）；猜错缩范围、猜中结束。
- **群投票**：`bot_votes`（选项 JSON）+ `bot_vote_ballots`（一人一票可改）。
- **群宠物**：每个群（私聊按人）一只 `bot_pets`，喂一次 +5 经验、60 秒冷却（全群共享），8 级形态：蛋蛋 → 幼崽 → 小兽 → 少年 → 壮年 → 灵兽 → 神兽 → 传说（经验 0/10/30/60/120/250/500/1000）。
- **结缘**：`bot_bonds`（按 openid 排序存一对）——双向好感合计 ≥ 30 才能结，可解除。
- **成就**：`bot_achievements`（openid+code 防重复）；14 个徽章，看 `/成就` 时自动检查并解锁、奖励积分（+10~50）。
- **群周报**：`db.weekReportStats` 聚合最近 7 天的 `bot_messages`（条数/字数/小时分布/每日分布）与 `bot_command_usage`。
- **每日塔罗**：22 张大阿尔卡那（正/逆位牌意写死在 `src/fun.ts`），按 `openid + 日期` 哈希，同天固定。
- 纯规则（14 个成就定义、赛马赔率算法、奖池权重、宠物等级、塔罗牌库、132 命令的欢迎卡分类）都在 `src/fun.ts`；命令在 `src/features/fun.ts`，欢迎卡插件在 `src/features/guide.ts`。
- 数据表迁移：`deploy/migrations/015-fun.sql`（8 张表，幂等）；启动自动建表，不用手跑。
- 后台看板：左侧「群玩法 → 🎮 趣味玩法」（`?tab=fun`），数据走 `/api/fun/*`（`src/features/funapi.ts`）；数据库没启用时接口回 503 并说明原因，不出假数据。
- **每日玩法播报**：`RuntimeSettings.funDigest = { enabled, time(默认 12:00), groups[] }`（网页后台「趣味玩法」顶部配置卡，或 `/玩法播报` 命令改）。`Scheduler` 里每 30 秒的 tick 调用 `runFunDigestTick`（`src/features/funpush.ts`）：到点且当天没发过 → 给每个勾选的群发一条「今日玩法速报」（今日推荐 3 个 + 今日赛马 + 玩法一览，带欢迎卡同款分类按钮），发完把日期写进 `bot_settings` 的 `fun_digest_last`，同一天只发一次、重启也不重复发。
- **@机器人 欢迎卡文案可配**：`RuntimeSettings.guide = { title, intro }`，默认 `🎃猫娘机器人` / `南瓜国际服ai助手，陪你玩转群聊的猫娘助手～签到、抽卡、钓鱼、运势、好感、养成、小游戏都在这儿。`；网页「趣味玩法」顶部改完保存立即生效（群里只 @ 机器人 的那张卡与 `/玩法` 共用同一份）。

**新人入群欢迎（2.55.0 新增）**：

- **什么时候发**：收到 `GROUP_MEMBER_ADD` 事件（有人进群）→ 按 `RuntimeSettings.welcome` 给这个群发一张 Markdown 欢迎卡。插件在 `src/features/welcome.ts`（`createWelcomePlugin`，在 `src/index.ts` 注册，排在闲聊 / AI 之前；`handleNonMessageEvent` 先把新人写进档案再跑插件，所以能查到昵称）；同一人同一群 60 秒内只发一次（事件重投不刷屏）；机器人群白名单（`QQBOT_ALLOWED_GROUPS`）外的群不发。
- **卡片长什么样**：一级标题 + `@新人 欢迎加入本群～`（Markdown 用官方 `<qqbot-at-user id="…" />` 真 @ 到人，纯文本降级 `@昵称`）+ 提示行（默认 `🎉 欢迎加入本群` / `💬 请遵守本群规则，玩得开心～`）+ 配图（默认 `![🎉 欢迎入群 #640px #320px](媒体基址/welcome-card.png)`）+ `🕒 YYYY-MM-DD HH:mm 入群`；**按钮两行**：第一行 `菜单`→`/menu`、`今日运势`→`/运势`、`猫咪指南`→`/玩法`；第二行 `关闭提示`→`/入群欢迎 关`（都是指令按钮，点一下自动发命令；按钮标签 4 字以内，避免 QQ 截断）。
- **配置**：`RuntimeSettings.welcome = { enabled(默认 true), title, greeting, notes, image, buttons, groups }`。`greeting` 支持占位 `{at}`（@新人）`{name}`（昵称）`{group}`（群名）`{time}`（入群时间）；`notes` 一行一条；`image` 空 = 不发图，`https://…` 外链原样用，`/welcome-card.png` 这种本站路径拼 `bot_settings` 里的 `media_base`（没配媒体基址时不发图、不出裂图）；`groups` 空 = 所有群都发，非空 = 只在名单里的群发。
- **网页后台**：左侧「群玩法 → 👋 新人欢迎」（`?tab=welcome`）：改文案 / 配图 / 按钮 / 开启群 → 保存立即生效；「预览当前文案」不保存先看效果；「发示例欢迎卡到群」选个群立刻发一张；还能看今日 / 累计入群、最近入群记录（读事件表 `GROUP_MEMBER_ADD`，不另建表）。
- **命令**：`/入群欢迎`（管理员，别名 `/新人欢迎`、`/新成员欢迎`）看状态 · `关` · `开` · `测试`；平时在群里发 `/入群欢迎 关` 就是把本群从欢迎名单里拿掉（原本「所有群都发」会自动变成「指定群」，把已知的其它群先列进名单）。
- **发送降级**：Markdown + 按钮 → 纯文本 + 按钮 → 纯文本，Markdown 权限没开也不至于把新人晾着；配图文件 `public/welcome-card.png`（`scripts/gen-welcomecard.cjs` 生成，1200×600），HTTP 路由 `/welcome-card.png` 免鉴权（QQ 服务器要来下载）。

**海龟汤（情境推理，2.57.0 新增）**：约 1.8 万条开源题库（汤面 / 汤底 / 最多 3 条提示），每个会话一局，能一直换题玩下去。

- 玩法：`/海龟汤` 开局 → 出示汤面 → `/海龟汤 问 <问题>` 提问（大模型当裁判，只回 **是 / 不是 / 无关**）→ `/海龟汤 提示` 拿线索（默认每局 3 次）→ `/海龟汤 猜 <推理>` 猜中拿积分（默认 +15）→ `/海龟汤 揭底` 看答案 → `/海龟汤 换一题` 无限换题。
- 抽题会避开这个会话最近玩过的 120 题；对局落 `bot_soup_games`（status = playing / solved / revealed / abandoned）。
- AI 裁判用「设置 → 大模型接入」里的那套（可关：网页「海龟汤」页的 AI 裁判开关），提问判定 / 猜底判定的调用流水记进 AI 记录（来源 `soup`）；AI 不可用时提问会提示，猜底退回本地字面相似度（照抄汤底仍能判对）。
- 参数在 `RuntimeSettings.soup = { enabled, aiJudge, maxQuestions(30), maxHints(3), rewardPoints(15), cooldownSec(3), blocked([]) }`，网页后台「群玩法 → 🕵️ 海龟汤」可改，改完立即生效。
- **屏蔽 / 下架题号**（`soup.blocked`）：网页「海龟汤」页填题号（`12, 20-30` 或一行一个，支持区间，最多 5000 道）保存 → 这些题**再也不会被抽到**；正在玩的那题被屏蔽后，下次交互会自动结束旧局并换一道新的；全库都被屏蔽时开局会直接提示。题库浏览每行也有「屏蔽 / 解禁」按钮、详情里有「屏蔽 / 下架」。只影响以后抽题，不删历史对局记录。`parseSoupBlockInput` 负责解析与校验（越界 / 非数字整批拒绝），`pickSoupPuzzle(exclude, random, blocked)` 抽题时跳过。

题库来源（都来自开源项目；各题 RC / R18 内容未做人工复核，仅供娱乐）：

| 来源 | 许可 | 条数 |
| --- | --- | --- |
| [lpj990/haiguitang](https://huggingface.co/datasets/lpj990/haiguitang) | Apache-2.0 | 16,434（主题库：汤面 / 汤底 / 线索） |
| [neurostellar/haiguitang](https://huggingface.co/datasets/neurostellar/haiguitang) | — | 827（生成题） |
| [ZeroTang05/Situation-Puzzle](https://github.com/ZeroTang05/Situation-Puzzle) | GPL-3.0 | 350 |
| [solcat1007/haitao-puzzle](https://github.com/solcat1007/haitao-puzzle) | MIT | 143（带提示与关键事实） |
| [skhdjsh/dsh-turtle-soup](https://github.com/skhdjsh/dsh-turtle-soup) | MIT | 100 |
| [spoonnotfound/soupbase](https://github.com/spoonnotfound/soupbase) | CC BY-SA 4.0 | 50 |
| [mazzzystar/TurtleBench](https://github.com/mazzzystar/TurtleBench) | — | 26 |
| [Wangdajin11/turtle-soup](https://github.com/Wangdajin11/turtle-soup) | — | 25 |

去重后共 21,425 条，生成在 `src/data/soup.json`（约 13.1MB，随代码走，首次开局才读盘；`src/data/soup.ts` 是轻量入口）；重建脚本 `node scripts/build-soup-data.mjs`（源文件下载到 `.workbuddy/soup-src/`，见脚本头注释）。

**好感度**（和积分是两套数值，互不扣减）：

- **群友 ↔ 机器人**：签到 +5、钓鱼 +3、抽卡 +2、成语接龙 +2、群聊 / AI 对话 +1。等级 Lv.1「陌生」→ Lv.8「羁绊」（门槛 0 / 10 / 30 / 60 / 100 / 200 / 400 / 800）；`/好感度` 看自己的等级、进度条、今日已得，`/好感榜` 看排行。
- **防刷（三道闸，`src/favor.ts` 的 `FAVOR_RULES`）**：① 同来源冷却——聊天 / AI 对话 3 分钟、成语 2 分钟、钓鱼 / 抽卡 1 分钟（签到本来一天一次，不另设）；② 滚动 1 小时上限 15 分（不分来源，轮流刷也封顶）；③ 每天上限 50 分（东八区 0 点重置）。限流按 `bot_favor_logs` 的 `created_at` 算（重启不丢），同一用户的加分在进程内串行执行，并发消息不会同时过冷却。没加到分时命令回复会说明原因（冷却还要等多久 / 本小时满了 / 今天满了）。
- **群友 ↔ 群友**：`/送好感 @群友 [留言]` 每次 +3，每天 3 次、同一人每天一次、**两次之间至少间隔 10 分钟**（跨对象也算，不能一口气送完 3 次）；双向各算一条，`/好感度 @群友` 能看到两边分数与合计；`/好感榜 群友` 人气榜、`/好感榜 CP` 关系榜。
- **AI 按好感调语气**：`askWithHistory` 读当前群友的好感档案，把 Lv.1~Lv.8 对应的语气要求追加到系统提示词末尾（0 分不注入），并明确要求模型不要主动报分数、不要编造关系；闲聊与 `/ai` 都会累计好感。
- 数据在 `bot_favor_bot` / `bot_favor_pairs` / `bot_favor_logs`，后台「群玩法 → 好感度」页可看统计卡、三类榜单与流水。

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

**词云屏蔽词**：默认挡掉「我们 / 这个 / 哈哈 / the」等常见口水词；网页「设置」页 →「词云屏蔽词」可改（每行一个，数量与长度都不限，重复自动去重），群里管理员也能发 `/词云屏蔽 加 词` / `删 词` / `列表` / `重置` / `清空`，改完 `/词云` 立即生效。

**这些参数都能在网页后台「设置」页改**（接话开关、机器人名字、随机接话概率、群/个人冷却、是否用大模型、人设提示词，以及下面「自动禁言」的重复次数/触发关键词/禁言秒数、词云屏蔽词），保存即生效、不用重启；值存 `bot_settings`，重启后仍按网页里的值跑，`.env` 只在没改过时作默认值。

**自定义命令在网页「自定义命令」页配**：填命令名（不用带 `/`）和回复内容，群里发 `/命令名` 就回。可填多个别名（逗号/空格/换行隔开，最多 12 个），`/主名` 和每个 `/别名` 都回同一段内容、共用命中计数。名字和别名都是 2~32 字，**不能占用已有命令**（含别名，如 `/签到`、`/help`），也不能跟别的自定义命令或其别名撞车；可设全局或仅本群，支持编辑、启停、删除、按名字/别名/回复筛选。它只接管没被注册过的名字，已有命令永远优先；改完立即生效。自定义命令不进群菜单图（菜单是静态生成的），`/help` 也只列内置命令。

### 大模型接入（网页可配）

「设置」页的「大模型接入」区块能改：启用 AI、自动回复普通消息、接口地址（OpenAI 兼容，如 `https://api.deepseek.com/v1`）、模型、上下文轮数、超时（秒）、系统提示词（`/ai` 用；闲聊另有自己的人设）。

- **Key 只写不改**：接口永远不回明文，只回 `apiKeySet` 与掩码（如 `sk-****3456`）；输入框留空 = 保持原值，要清空得点「清除已保存的 Key」再保存。
- 填好可点「测试连接」：先按当前表单保存，再用新配置发一次最小请求，成功会回显模型的原话，失败直接把接口报错显示出来，不用等群里试。
- 启用 AI 但没配 Key 会被拒绝保存，避免开了开关却所有回复都失败；`/ai` 也会提示去网页里配。
- **命令不会触发自动回复**：`/签到`、`@机器人 /签到`（这一条原文不以 `/` 开头，最容易漏）、`.list` 这类控制台指令、`🖥 …进入/退出…服` 播报、群里分享的小程序卡片，AI 都不接，只由 router 回命令结果，避免一次命令回两条。
  实现上 `shouldIgnore()` 在 `src/text.ts`，闲聊插件和 AI 自动回复共用同一套判断，不会两处规则跑偏。
- 闲聊用不用 AI 是另一层开关（「群聊闲聊 → 用大模型回复」），关掉就只用内置台词，不受这里影响。
- **长期好感度会自动进系统提示词**：调用 `askWithHistory` 时会读取该群友对机器人的好感分，0 分以上在系统提示词末尾追加一段「长期好感度」关系与语气要求（Lv.1 陌生 ~ Lv.8 羁绊），闲聊和 `/ai` 都生效；读不到好感 / 老假库没有该方法时自动跳过，不影响对话。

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

### 活动（发起 / 报名 / 提醒 / 统计）

群里的「副本团、比赛、观影会」都在这里跑，数据落 `bot_activities` + `bot_activity_signups` + `bot_activity_templates` 三张表，**不碰游戏**。

```text
@机器人 /活动发起 周六副本团 | 12-12 20:00~22:00 | 20 | 带钻石剑，别空手来
@机器人 /活动                           # 本群活动：状态、时间、报名 8/20
@机器人 /报名 12 带两把镐               # 报名（编号可省，自动认最新活动）
@机器人 /名单 12                        # 报名 / 签到 / 候补名单
@机器人 /活动签到 12                    # 到场签到
@机器人 /活动统计 12                    # 出勤率与到场名单
@机器人 /退报名 12                      # 退出，候补自动补位
```

**发起**：管理员一条命令搞定。标题、时间、名额、说明用 `|` 或换行分隔，不写竖线也能从正文里认出时间；名额写 `0` / `不限` 表示不限制。发起后立刻把带按钮的活动通知发到群里，同时按时间自动排提醒。

**提醒**：默认「报名截止前 1 小时、开始前 30 分、开始前 5 分、开始、结束」五档，`/活动提醒 12 1440,60,10` 可改成提前一天 / 一小时 / 十分钟。提醒复用 `bot_schedules`（`content` 写成 `activity:<id>:<stage>`，`kind=at`），`Scheduler` 每 30 秒扫一次；活动已结束 / 取消就自动停掉，服务重启晚了超过 5 分钟也不再补发，避免半夜刷屏。

**报名**：一人一条（`UNIQUE(activity_id, openid)`），重复报名不会重复计数；名额满自动进候补并告知排位，有人退报名时按 `signed_at` 先来后到自动补一个进正选，并在群里说一声是谁补上了。

**签到与统计**：`/活动签到` 把报名改成「已到场」，管理员可 `@某人` 代签，候补签到直接转正。`/活动统计 12` 给报名 / 到场 / 未到 / 出勤率和三份名单；不带编号看最近 10 场总览（合计报名、到场、平均出勤率）。

**状态机**：`open`（报名中）→ `closed`（报名截止）→ `ongoing`（进行中）→ `finished`（已结束），另有 `canceled`。`Scheduler.tick()` 每 30 秒调 `tickActivities()` 按时间推进，不依赖有人发命令；`/活动结束` 可提前结算，`/活动取消` 会尽量私聊通知已报名的人。

**时间写法**：`2026-12-12 20:00`、`12-12 20:00`、`今天 20:00`、`明晚 8:00`、`20:00`（过了就明天）、`+90`（90 分钟后）；结束时间用 `~` 连写，只写 `23:00~01:00` 会自动算到次日。不写结束时间默认按 2 小时。

**模板一键复用**：`/活动模板` 列出内置 6 个模板和本群自存的模板，后面的按钮点一下就发起。模板只存「标题 / 说明 / 时长 / 名额 / 提前提醒 / @全体」这些不变的东西，**具体时间复用时再给**——不填就默认今天 20:00（已过或不足 30 分钟准备就顺到明天 20:00）。把跑得好的活动存下来：`/活动模板存 副本团 12`（不写编号用最近一场），同群同名会覆盖；`/活动模板删 副本团` 删自存的，内置的删不掉。数据落 `bot_activity_templates`，`UNIQUE(group_openid, name)`。

**@全体成员**：`/活动发起` 或 `/活动通知` 的任意位置写 `@全体`（或 `@全体成员`），正文里的这几个字会被抠掉、不污染标题，活动会记下 `mention_all=1`；之后**发起通知和「开始」那一条提醒**会在 markdown 里带 `<qqbot-at-everyone />`，其余提前提醒不 at，免得半夜把全群炸起来。纯文本降级时 at 不生效，只在有 Markdown 能力时才算数；`/活动通知` 里临时写 `@全体` 只对这一次生效。

**网页后台**：`http://127.0.0.1:8788/?tab=activity` 是同一套数据的可视化——发起（群、标题、开始时间、时长、名额、提醒、说明、@全体、是否立刻群发）、群发通知、改时间名额、代签到/转正/记缺席/补录/移除、结束/取消/删除、存模板与模板一键开。后台和群里互不冲突，谁改谁生效。

### 定时任务（提醒 / 每天 / 每隔 / 早安 / 晚安 / 活动提醒）

群里发的 `/提醒`、`/每天`、`/每分`、`/早安开`、`/晚安开`，以及活动自动排的提醒，**全部落在同一张 `bot_schedules` 表**，网页后台「定时」页就是它的可视化。两边改同一份数据，谁改谁生效。

```text
@机器人 /提醒 2026-12-04T10:00 开会         # 一次性
@机器人 /每天 09:00 记得喝水                 # 每天
@机器人 /每分 120 起来活动一下               # 每隔 N 分钟
@机器人 /任务列表                            # 群里只看最近 50 条
```

后台 `?tab=schedule` 能做的事，群里做不到：

| 能力 | 说明 |
|---|---|
| **看懂在发什么** | 每行标出内容类型：☀️ 早安（走图库）、🌙 晚安、📅 活动 #8 · 开始前 30 分钟、💬 普通消息，并附一句人话说明 |
| **分类页签** | 顶部两组页签：**类型分类**（全部 / 一次性 / 每天 / 每隔 / 📅活动 / ☀️早安 / 🌙晚安 / 💬普通，带条数）、**活动分类**（按活动列，带活动名和提醒条数）。筛选走后端，翻页不会漏 |
| **筛选与搜索** | 按场景（群聊 / 私聊）、类型（一次性 / 每天 / 每隔）、状态（启用 / 停用）、关键词（内容 / OpenID / 时间点） |
| **立即发一条** | 不用等到点，验证文案和图配得对不对；发完自动记 `last_run` 并重排下次 |
| **改时间不改任务** | 改 `spec` 会重算下次执行；只改内容不动排期 |
| **一键套内置** | 「填早安」= 每天 08:00 + `morning:daily`；「填晚安」= 每天 23:30 + `night:daily`，配图自动走图库 |
| **不用抄 OpenID** | 「📋 从已保存的群聊选」读的是「群目录」里已经认识的群（群名 + 人数），选完自动填群场景与 OpenID；私聊仍可手填 |

**内容不是纯文本时怎么办**：`content` 是带前缀的指令串，调度器按前缀分发——
- `morning:daily` / `morning:daily|https://…` → 早安（后者用写死的配图，不走图库）
- `night:daily` → 晚安
- `activity:<id>:<stage>` → 活动提醒，`stage` 是 `signup` / `start` / `end` / `before:N`；活动结束或取消后这条会**自动停用**，跑过一次就成终态
- 其他 → 原样当纯文本发

**几个容易踩的点**：
- 调度器**每 30 秒扫一次**，所以「每天 08:00」实际可能 08:00:00～08:00:30 之间发出，属正常。
- 一次性任务到点执行完就自动停用（`next_run` 置空），不会重复发。
- 停用的任务重新启用时，如果原来的 `next_run` 已经过点，会**按当前时间往后重算**，不会一开就立刻炸一条。
- 后台改完**不用重启**，下一轮扫描就生效；只有改 `index.html` 本身才要重启。

### 图库（早安 / 晚安配图）

早安、晚安都带图，图不是写死在代码里，而是走一个**图库**：后台随时加图，发的时候每次取一张，按「最少使用优先」轮，一轮走完再从头上。

```text
@机器人 /早安          # 立刻发一条（带图库的图）
@机器人 /晚安          # 立刻发一条（带图库的图）
@机器人 /晚安开        # 默认 23:30，每天一条
@机器人 /图库          # 看家底：共几张、启用了多少、基址配没配
```

**三张表 / 一个目录**：图库落在 `bot_greeting_images`（`kind` 分 `morning` / `night` / `both`，`both` 早晚都能用；`media` = 消息附件自动登记的媒体库，不进轮转），图片文件在 `public/greetings/`，文件名是内容 sha1 —— 同一张图重复导入只留一份。

**尺寸适配（重点）**：QQ 的插图语法 `![alt #宽 #高](url)` 两个数字都得给，给错了就压扁。所以后端读**文件头**拿真实宽高（PNG 的 IHDR、JPEG 的 SOFn、GIF 的逻辑屏幕、WebP 的 VP8/VP8L/VP8X 都支持，不依赖三方库），再等比缩进 **600×800** 的框：

| 原图 | 实际发出 |
|---|---|
| 1080×2340（手机竖拍） | `#369px #800px` |
| 719×1280 | `#449px #800px` |
| 3826×4783 | `#600px #750px` |
| 2560×1600 | `#600px #375px` |
| 720×720（方图/动图） | `#600px #600px` |

小图不放大（避免糊），认不出尺寸就按 600×340 兜底，宁可比例差一点也不发不出去。

**体积控制（500KB 线）**：QQ 服务器要自己去下载这个 URL，图越大群里转圈越久。所以**超过 500KB 的图一律先压再落盘**：

| 原图 | 处理 | 结果 |
|---|---|---|
| 1.53MB JPEG（1600×2000） | 转 webp q82 | 118KB |
| 1.31MB PNG（1600×1000，带透明） | 转 webp（保 alpha） | 81KB |
| 1.41MB GIF（360×360 动图） | 保持 gif，缩宽 360 | 439KB |

- 走本机 **ffmpeg**（`libwebp` / `libwebp_anim` / `gif`），零 npm 依赖；装好 ffmpeg 或用 `FFMPEG_PATH` 指一下就行，找不到不算错 —— 原样保存，后台会提示一句。
- 静态图一档一档往下试：1600/q82 → 1280/q78 → 1080/q72 → 900/q66 → 720/q60 → 600/q55，够小就停；动图只缩宽度（gif 640→280，动画 webp 640→300），不换格式免得掉帧。
- 文件名仍是**压缩后内容**的 sha1，同一张原图重复上传只留一份；老图在后台「图库」点 **🗜 压缩大图** 补一刀（`/api/greeting/compress`），换名、改宽高、删旧文件一次做完，撞车就自动合并。
- 手工「加外链」时（`from` 非 `history`）图片会**先下载下来转存 + 压缩**（上限 8MB），拉不动（防盗链/超时）才退回只存链接；历史资源导入与消息附件自动登记**只记链接、不下载**，避免链接过期前占用磁盘。

**媒体基址（必须配）**：markdown 插图是「QQ 服务器自己去下载这个 URL」，所以本地上传的图**不能是 127.0.0.1**。库里存的是相对路径 `/greetings/xxx.webp`，发送时拼上后台「图库 → 媒体基址」里配的公网地址（存 `bot_settings.media_base`）。换了域名、加了反代只改这一处，不用动图片记录。没配基址时：
- 外链图照常发；
- 本地上传的图**自动跳过**，退回纯文字，不会发裂图；
- 后台每张卡会标「⚠ 还没配媒体基址，这张图发不出去」。

**历史资源（消息里的媒体）**：图库页底部有个「历史资源」卡片 —— 点 **🔍 扫描消息里的媒体**，后端从 `bot_messages.attachments` 里把所有收过的附件（图片 / 视频 / 语音 / 文件，按 url 去重、时间新的在前）扒出来列成候选（`GET /api/greeting/history?limit=60`，每条带 `mediaType` 与 `expiresAt`），每个可单独**导入（仅链接）**或**全部导入（仅链接）**（`POST /api/greeting/add` 带 `from:"history"`：只记链接，`kind=media` + 预计过期时间，不下载；已经同链接或同名的条目算「已在图库」，接口会回 `duplicate:true` 不再重复记录）。

**消息附件自动进图库**：收到带附件的消息时（`bot.ts` 里 `registerAttachmentLinks`），**不管会不会过期都先把链接登记进图库**（`kind=media`，`created_by='message:attach'`，`expires_at` = 收到时间 + 2 小时 ≈ rkey 有效期），不下载——界面上每条显示「有效期至 …」或「链接已过期」。**已经在图库的就不再记录**（`db.addGreetingImages`）：同一链接，或 `name` 相同（链接缓存到磁盘后 path 变成 `/greetings/…`，name 还在）都会跳过 —— 同一张图再发一次（链接带新签名）不会又冒一条链接；查重用 `idx_greeting_name`。想留到本地就勾选后点 **⬇ 缓存到磁盘**（`POST /api/greeting/cache`，图片压到 500KB 内，视频 / 语音 / 文件原样存，原地换成 `/greetings/xxx`，不产生重复条）。图片用 `<img referrerpolicy="no-referrer">` 直接显示（QQ CDN 见 Referer 会 400 → 这是之前裂图的真凶）；视频 / 语音 / 文件点开走代理 `GET /api/messages/attachment`，新窗口内联播放而不是下载成无后缀的 `download`。

**发消息可以直接选图库的图**：「发消息」页消息类型选「图片 / GIF / 视频」后，点 **🖼 从图库选择** 会弹出图库网格（**只列已缓存到磁盘的图片 / 视频 / 语音 / 文件**，链接型条目过期就发不出去），点一张就选好了；提交时带 `media_gallery_id`（+ `media_type`），后端自己找图库里的本地文件（`/greetings/xxx`，本地直接读）发出去，不用再填 URL。接口 `/send` 也支持外链型 `media_gallery_id`，但同样受链接时效限制。

**消息卡片输入框也能发媒体**（服务器卡片除外）：卡片底部输入框旁边有 **📎 本地文件**（≤5MB，读成 base64 走 `/send` `msg_type:7`）和 **🖼 图库**（浮层挑一张已缓存到磁盘的图库媒体，带 `media_gallery_id`）；文字直接发就是 `msg_type:0`。

**加图的两种方式**：后台「图库」页直接拖/选本地文件（一次多张，图片 / 视频 / 语音 / 文件都行，按文件头识别真格式，不信后缀），或者填外链 `https://…`（图片会先下载下来转存并压缩，拉不动才退回只存链接）。也能用命令行批量灌图片（同样会压）：

```bash
node scripts/import-greetings.mjs F:/PICTURE/phone "F:/PICTURE/pc/二次元" --kind=both
node scripts/import-greetings.mjs F:/PICTURE/动图 --kind=night --deep
```

**轮转**：`pickGreetingImage` 每次挑 `last_used_at` 最早（没过的排最前）的一张，取完立刻记账，所以重启、多实例都不会反复发同一张；后台「用量清零」可以让它从第一张重新轮。`/早安`、`/晚安` 手动预览用的是「只看不取」，不会打乱定时任务的顺序。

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

所有运行时信息都持久化到本机 MySQL。`qqbot` 库和 55 张表在首次启动时自动创建：

| 表（默认前缀 `bot_`） | 内容 |
| --- | --- |
| `bot_checkins` | 唯一积分账户：签到/钓鱼加分、抽卡扣分，另存连续天数、签到次数（`spent_points` 记已花积分、`fish_points` 记钓鱼来源，消费不掉等级） |
| `bot_countdowns` | 倒计时 |
| `bot_logs` | 全部运行日志（敏感字段已脱敏） |
| `bot_messages` | 收到的每条群聊/私聊消息（`event_type=SERVER_RELAY` = 机器人自己转发的群服互通服务器消息，在网页里归到「服务器」卡片）；`attachments` 存附件 JSON（图片 / 视频 / 语音 / 文件的官方链接，含可选 `local` 本地缓存路径），`ark_data` 存结构化卡片 JSON（小程序 / 分享卡片：title / desc / jump_url / preview） |
| `bot_members` | 群友档案与发言统计（一人一行，跨群合并）；`qq_uin` 是 Q 群管家导入的 QQ 号 |
| `bot_member_groups` | 群友归属：一个人 × 一个群一行，各群分别记发言数与首末活跃，网页按群筛选靠它；`group_card`（本群群名片，每个群单独记）、`qq_uin` / `join_at`（入群时间）/ `last_speak_at`（群内最后发言）/ `qun_role`（0 成员 1 管理员 2 群主） |
| `bot_groups` | 群目录：机器人见过的群、群名与群号 `group_code`（名字靠官方接口刷新，拿不到就显示尾号） |
| `bot_member_profiles` | 群友备注、标签、收藏标记 |
| `bot_command_usage` | 命令调用记录 |
| `bot_mc_bindings` | QQ 与 Java/基岩角色的绑定关系 |
| `bot_mc_quota` | 每个 QQ 的绑定名额（不写则用全局默认） |
| `bot_group_config` | 群级设置（欢迎语开关与文本） |
| `bot_send_targets` | 网页后台「发消息」保存的常用 OpenID（按场景分开） |
| `bot_gacha_logs` | 每次抽卡的流水（谁、抽到哪张、稀有度、时间） |
| `bot_settings` | 网页后台改的运行参数（JSON，`runtime` = 闲聊 + 小游戏 + 大模型 + 自动禁言的重复次数/触发关键词/秒数 + 词云屏蔽词 + 服务器信息展示群），启动时覆盖 `.env` 默认值 |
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
| `bot_activities` | 活动本体：所属群、标题、说明、开始/结束/报名截止、名额、状态（open/closed/ongoing/finished/canceled）、提前提醒分钟、是否 @全体、通知次数 |
| `bot_activity_signups` | 报名明细：一人一条（`UNIQUE(activity_id, openid)`），状态 signed/waitlist/present/absent/canceled，取消是改状态不删行，统计才准 |
| `bot_activity_templates` | 活动模板：同群同名唯一（覆盖），存标题/说明/时长/名额/提醒/@全体 + 使用次数 |
| `bot_greeting_images` | 图库：用途（morning/night/both/`media`）、路径（相对 `/greetings/…` 或外链）、`media_type`（image/video/audio/file）、`name`、`expires_at`（链接型条目的预计过期时间）、真实宽高、字节数、启用、使用次数、最近使用时间 |
| `bot_mutes` | 禁言/解禁审计记录：群、成员、时长、原因、操作人、到期时间、是否已撤销 |
| `bot_ai_logs` | AI 问答流水：群/人、来源、模型、问题、回复、成功与否、错误理由、耗时 |
| `bot_meta` | 内部迁移标记（如日志时区是否已对齐） |
| `bot_favor_bot` | 群友 ↔ 机器人好感：一人一行（跨群合并），`score` 总分、`today_score`/`today_date` 用于每天 +50 的上限 |
| `bot_favor_pairs` | 群友 ↔ 群友好感：有向一条（A→B），`score` 分数、`total_given` 送过几次、`last_date` 用于同一人每天一次 |
| `bot_favor_logs` | 好感流水：`kind`（bot/pair）、来源、对象、delta、reason、留言、群、`day` |
| `bot_events` | 事件审计：成员进出、入群申请、按钮交互、审核、未识别调度事件（含 `raw_json`） |
| `bot_schedules` | 定时任务：场景/目标、类型（at/daily/every）、执行规则 `spec`、内容、启停、下次与上次执行 |
| `bot_game_stats` | 小游戏统计（按群友存 JSON） |
| `bot_feeds` | RSS 订阅：场景/目标、URL、关键词、上次 GUID、启用 |
| `bot_ai_sessions` | AI 对话上下文（按群友存历史 JSON） |
| `bot_mod_settings` | 群级防刷屏/黑名单设置：限流、重复刷屏阈值、动作、禁言秒数 |
| `bot_mod_violations` | 违规记录：群、成员、原因、处理动作、时间 |
| `bot_member_names` | 改名留痕：`old_name` → `new_name`、场景、时间 |
| `bot_love_saves` | 恋爱模拟「心动物语」存档：角色、章节、好感/信任/心动、结局 |
| `bot_achievements` | 成就解锁记录：群友、成就代号、解锁时间 |
| `bot_race_bets` | 赛马押注：日期、马匹、赔率、注额、结算与派奖 |
| `bot_wheel_logs` | 幸运转盘流水：奖品、积分变动、日期 |
| `bot_bombs` | 数字炸弹：群、范围、秘密数、进行状态、开局人、猜测次数 |
| `bot_votes` | 群投票：标题、选项 JSON、发起人、是否关闭 |
| `bot_vote_ballots` | 投票明细：投票、群友、所选选项 |
| `bot_pets` | 群宠物：名字、等级经验、喂养次数与最近喂养人 |
| `bot_bonds` | 结缘关系：双方 OpenID 与昵称、结缘时间 |
| `bot_soup_games` | 海龟汤对局：会话、题号、状态（playing/solved/revealed/abandoned）、开局人、提问/提示次数 |

表数量会随功能增加（当前 55 张），启动时自动建表、老库自动补列，不需要手工执行 SQL。老库若没自动建出新表或新列，可手动执行 `deploy/migrations/` 下的增量脚本：002（自定义命令表）、003（补 `aliases` 列）、004（公会三张表）、005（公告历史表）、006（公会默认审批）、007（公会介绍列）、008（群友归属与群目录）、009（群友进退群状态）、010（公会战六张表）、011（群友 QQ 号与群号列）、012（活动三张表）、013（图库表）、014（好感度三张表）、015（趣味玩法八张表）、016（海龟汤对局表）、017（群友资料变更历史 + 被踢字段）、018（按群记群名片 `group_card`）、019（消息附件 `attachments`）、020（结构化卡片 `ark_data`）、021（图库 `media_type` / `name`）、022（图库链接预计过期 `expires_at`）、023（消息与图库索引 `idx_messages_group` / `idx_messages_scene` / `idx_greeting_kind_id`）、024（图库同名查重索引 `idx_greeting_name`）——都幂等，重复执行安全。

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

脚本自动完成：装 Node ≥18 与 MySQL、建库建账号、导入 `deploy/schema.sql`（50 张 `bot_` 表，其余表由程序启动自动补齐）、
同步到 `/opt/qqbot`、`npm ci --omit=dev`、生成 `.env`、配 systemd 开机自启、健康检查；
给了 `--caddy` 就顺手写 `/etc/caddy/qqbot.caddy`、在 `Caddyfile` 里加 `import` 并 reload。

**每次更新后都要出云端包**（改完代码 / 改完文档后跑一次）：

```bash
bash scripts/package-patch.sh        # --with-data 可让全量包带上本机业务数据；--msg "feat: 本次更新一句话" 可指定提交信息
# 产物：
#   dist-deploy/qqbot-patch-YYYYMMDD-HHMM-update.tar.gz  本次改动（dist/public/文档/迁移）
#   dist-deploy/qqbot-patch-YYYYMMDD-HHMM-full.tar.gz    完整包
#   两个包都附带 UPDATE.md（改动清单 + 解压重启命令）与 COMMIT-MESSAGE.txt（本次提交信息，
#   没传 --msg 时按 CHANGELOG 最新一节自动生成）
# 云端只需覆盖并重启：
tar -xzf qqbot-patch-*-update.tar.gz -C /opt/qqbot && systemctl restart qqbot
```

增量包会自动把本次 git 改动的 `src/*.ts` 对应到编译好的 `dist/*.js`，带上改动的 `public/*`、`README.md` / `CHANGELOG.md` / `deploy/` 迁移，并附 `UPDATE.md`（文件清单 + 解压重启命令 + 本次更新摘要）与 `COMMIT-MESSAGE.txt`（本次提交信息，可用 `--msg` 指定，缺省按 CHANGELOG 最新一节生成）；每次更新都会按这条信息 `git commit`。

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
| 消息记录里的图片显示裂图 | QQ 附件 CDN（`multimedia.nt.qq.com.cn`）见到浏览器带来的 `Referer` 会直接 400 `invalid url`。页面已设 `<meta name="referrer" content="no-referrer">`，图片再加 `referrerpolicy="no-referrer"`；如果还裂，多半是链接已过期（见下一条） |
| 附件链接过期 / 视频点开变成了下载 `download` 且没后缀 | QQ 附件链接带签名 `rkey`，约 **2 小时**有效，过期后图 / 视频 / 文件都打不开。消息附件收到时会自动以**仅链接**方式登记进图库并标「有效期至 …」；想长期留存就在过期前勾选「缓存到磁盘」。视频 / 语音 / 文件请点「查看」（`/api/messages/attachment?...mode=view` 新窗口内联播放）或「⬇ 下载」（用原名带后缀，不再下成无后缀的 `download`） |
| 图库里多出很多「媒体库」条目 | 这是消息附件自动登记的链接型条目（`kind=media`，只记链接不下载、不进早安 / 晚安轮转），带预计过期时间；可以勾选批量「缓存到磁盘」，或按「用途 → 媒体库」单独筛选管理 |
| 图库里的过期链接会越堆越多吗 / 点「清理过期链接」怎么没反应 | 不会越堆越多：**链接已过期（`expires_at` 过了，约 2 小时后打不开）的外链登记会被直接清掉**，其余再按保留策略（默认最多 5000 条 / 7 天）清；后台 Scheduler 每 30 秒 tick 里按 `gallery.auto_prune` 的间隔（默认 30 分钟）**自动清除**，不用手点；开关 / 频率 / 条数 / 天数在图库页「过期链接自动清除」卡里改，点「🧹 清理过期链接」可立刻清一次（提示里会显示其中多少条是链接已过期的）。同一张图再发一遍、同名媒体已经在图库的，不会再重复记一条 |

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
