# 本地程序对接官方 QQ 机器人

从零实现的本地机器人桥接程序：Node.js ≥20（推荐 22）+ TypeScript + 官方 OpenAPI v2 + WebSocket 长连接。个人单机无需公网域名、无需小号、无需 NapCat 之类的非官方协议端。

> 依赖只有 `ws`、`dotenv` 和 `silk-wasm`（语音转 SILK）。官方 `qq-guild-bot` SDK 只覆盖旧频道 API，本项目直接按最新官方文档实现（含群消息接口与 AppAccessToken 鉴权）。

## 能力一览

- **接入**：WebSocket 长连接（心跳/重连）或 Webhook（Ed25519 验签）；群聊 `@机器人`/全量消息、私聊；文本 / Markdown / 图片 / GIF / 视频 / 语音 / 文件 / 图文卡片；引用回复、内联按钮、suggest_prompt / is_wakeup；事件审计。
- **群管理**：查群资料与群公告、成员列表（官方接口，需白名单）、按 @/昵称/时长禁言与解禁、入群申请审批。
- **玩法**：签到积分、关键词词库、自定义命令、AI 对话与群聊闲聊（OpenAI 兼容接口，按好感度调语气）、好感度、每日运势（约 2.55 万条开源语料）、海龟汤（约 1.8 万条题库 + AI 裁判）、戳一戳、恋爱模拟「心动物语」、新人入群欢迎卡、每日玩法播报，以及 18 个小游戏子页（赛马押注 / 转盘 / 数字炸弹 / 投票 / 群宠物 / 结缘 / 成就 / 钓鱼 / 抽卡 / 成语接龙 / 真心话 / 塔罗 / 骰子猜拳 / 运势抽签等）。
- **MC 服务器**：角色绑定（Java/基岩 + 名额）、群服互通桥接 MCQQBotBridge（聊天转发 / 绑定验证码 / 强制绑定 / 群内 MC 指令）、Plan 只读库统计（南瓜币 / 在线榜 / 阵亡榜 / 击杀榜 / 玩家档案 / 皮肤渲染）、公会与赛季制公会战、积分兑换南瓜币、MCSM 面板嵌入、活动报名与定时任务、早安晚安图库。
- **数据**：MySQL 全量持久化（55 张 `bot_` 表，启动自动建表），消息 / 事件 / 日志三路存档可检索；多账号 `QQBOT_ACCOUNTS` 共享数据库；网页后台 Vue 3 单页应用。

## 一、开放平台准备

1. 打开 [QQ 开放平台](https://q.qq.com/)，完成主体认证，创建机器人，拿到 **AppID** 和 **ClientSecret**（旧 Token 已废弃）。
2. 「事件订阅与回调地址」选择 **WebSocket**；建议配置服务器 IP 白名单（本地宽带出口 IPv4）。
3. 添加机器人进群（未认证主体只能加自己是群主/管理员的群）；群聊需要 `@机器人` 才触发消息事件。
4. 默认只订阅 `GROUP_AND_C2C_EVENT`。如需 `INTERACTION` 等事件要先申请权限，否则 WebSocket 会被服务端关闭。

## 二、本地启动

```bash
cp .env.example .env          # 填 QQBOT_APP_ID / QQBOT_CLIENT_SECRET
npm install --registry=https://registry.npmmirror.com
npm run dry-run               # 校验配置（不联网也能跑）
npm run check && npm test && npm run build
npm start                     # 或 npm run dev 开发模式；Windows 可双击 start.bat
```

### 命令行执行命令（不开 QQ）

```bash
npm run cmd -- "/签到" --to <群OpenID>
npm run cmd -- "/我的积分" --scene c2c --to <用户OpenID>
npm run cmd -- --to <群OpenID>          # 不带命令进入交互模式
```

- 回复只打印在窗口里，不发群（`/say` 等主动发送命令除外）；本地执行一律按管理员处理，执行者记 `console`。
- Git Bash 需加 `MSYS_NO_PATHCONV=1` 防止 `/ping` 被当路径改写；构建后可用 `npm run cmd:prod` 直接跑 dist。
- `--json` 输出结构化结果方便脚本。

### Webhook 与多账号

```ini
QQBOT_WEBHOOK_ENABLED=true
QQBOT_WEBHOOK_HOST=0.0.0.0
QQBOT_WEBHOOK_PORT=8080        # 官方只收 80/443/8080/8443
QQBOT_WEBHOOK_PATH=/webhook
QQBOT_ACCOUNTS=[{"label":"主号","appId":"111","clientSecret":"xxx"},{"label":"小号","appId":"222","clientSecret":"yyy"}]
```

程序验证 `X-Signature-Ed25519` 与时间戳并处理 `op=13` 地址校验；生产环境用 Caddy/Nginx 反代 HTTPS。多账号共享 MySQL / Plan 只读库 / 插件，白名单与管理员按账号单独配，第一项占用管理后台。

> 菜单图 `public/menu*.png` 由 `scripts/gen-menu.cjs` 从**真实命令注册表**生成（校验「菜单里的命令必须真实存在、真实命令必须全部进菜单」），命令有增减时 `npm run build && node scripts/gen-menu.cjs` 重新生成。
>
> **@机器人 欢迎卡**：群里只 `@机器人` 时回一张 Markdown 卡（介绍 + 配图 + 8 个分类按钮，点按钮发 `/玩法 <分类>`）；配图 `public/bot-card.png` 由 `node scripts/gen-botcard.cjs` 生成，走 `媒体基址 + /bot-card.png` 引用。插件在闲聊 / AI 之前拦截，带文字或命令的 @ 不会被抢答。

## 三、网页管理后台

浏览器打开 **http://127.0.0.1:8788/**。设置了 `QQBOT_HTTP_TOKEN` 时首次会弹 Token 输入框（存浏览器；也可 `?token=` 带入但会进历史记录）。媒体查看链接改用短时签名，不再带 Token。

前端是 **Vue 3 组合式 API + TypeScript（strict）单页应用**：源码在 `web/src/`（页签 `views/Tab*.vue`、服务器子页 `views/server/`、共享组件 `ui/` 与 `stores/`/`utils/`），`npm run build:vue` 产出到 `public/app/`（每页独立 chunk 懒加载 + KeepAlive）。所有列表统一工具条（搜索 + 枚举筛选）、表头点击排序、统一分页组件 `PagerBar`；删除类操作一律二次确认（公会解散、批量踢出还需手输确认文字 / 密码）。凡是填群友 / 群 / MC 玩家的输入框，聚焦即弹出「输入即搜」选择器（`ui/DataPicker.vue`）。

页签概览：

| 分组 | 页签 | 说明 |
| ---- | ---- | ---- |
| 信息互动 | 概览 / 发消息 / 命令列表 / 消息记录 / AI 对话 / 事件记录 / 运行日志 | 发消息支持文本、Markdown、媒体、图库选图、自定义文字（彩字画图 / Markdown 速插按钮 + 手机兼容开关）；消息记录按会话分卡片、可卡片内回复与发送媒体；AI / 事件 / 日志均可检索、清空 |
| 信息互动 | 群友档案 | 全量列表 + 按群筛选 + 分页；详情抽屉含 ID 复制、资料变更历史、备注标签收藏、头像上传、禁言；一键获取群成员 / 同步 / 修复 / 导出 CSV；批量踢出（多维度筛人 + 二次确认 + 可选密码）；「从 Q群 导入」贴 Cookie 或粘贴名单补 QQ 号 / 入群时间 / 最后发言 |
| 群玩法 | 小游戏（18 子页）/ 好感度 / 运势 / 海龟汤 / 戳一戳 / 新人欢迎 / 抽卡图鉴 / 活动 / 定时 | 每个玩法页都有配置卡 + 统计卡 + 明细流水；活动支持报名选项多选、模板、多选群；定时任务与群内命令同一张 `bot_schedules` 表 |
| MC 工具与资源 | 资源导航 / 全物品查询 | 资源导航内置 152 个 MC 站点卡片（favicon 自动抓取）；全物品查询 iframe 嵌入离线网页（1686 个原版物品） |
| 服务器 | 概况 / 玩家 / 排行榜 / 展示群 / 群内命令 / 公会 / MC 绑定 / 群服互通 / MCSM / 兑换南瓜币 | 概况含 Plan 统计与桥接实时在线；玩家页是 BlockJournal 口径档案（南瓜币曲线 / 皮肤）；群服互通多服务器配置（转发模板 / 屏蔽词 / 群内 MC 指令 / 强制绑定）；兑换按 1 积分 = 2 南瓜币（可配），事务原子扣分、失败退回 |
| 设置（末尾分组） | 参数设置 / 运行配置 / 命令 / 倒计时 | 闲聊 / 大模型 / 小游戏参数 / 自动禁言规则 / 词云屏蔽词等保存即生效不重启；大模型 Key 只写不改、可「测试连接」 |

> **隐私**：群友 OpenID 只写数据库，网页后台一律显示昵称不展示 OpenID；`/api/members/search` 会在 JSON 里返回 openid 供提交，但页面不渲染。

### 本地 HTTP 接口

默认只监听 `127.0.0.1:8788`，设了 `QQBOT_HTTP_TOKEN` 后所有请求带 `X-Local-Token`。完整路由见 `src/http/` 与后台「模块中心」（`GET /api/modules`），常用接口：

```bash
# 健康检查
curl http://127.0.0.1:8788/health

# 发主动群消息（可带 suggest_prompt / is_wakeup）
curl -X POST http://127.0.0.1:8788/send -H 'Content-Type: application/json' -H 'X-Local-Token: 你的Token' \
  -d '{"scene":"group","openid":"群OpenID","content":"服务器状态正常"}'

# 被动回复（msg_id 有效期 60 分钟；msg_seq 同 id 多次回复递增）
curl -X POST http://127.0.0.1:8788/send -H 'Content-Type: application/json' -H 'X-Local-Token: 你的Token' \
  -d '{"scene":"group","openid":"群OpenID","msg_id":"事件里的d.id","msg_seq":1,"content":"收到"}'

# Markdown（msg_type=2）、图片/视频（media_path 或 media_url，自动上传）、图库图（media_gallery_id）
curl -X POST http://127.0.0.1:8788/send -H 'Content-Type: application/json' -H 'X-Local-Token: 你的Token' \
  -d '{"scene":"group","openid":"群OpenID","msg_type":2,"markdown":"## 标题\n正文"}'
```

`/send` 关键字段：`scene`（group/c2c）、`openid`（与 AppID 绑定不能跨机器人复用）、`content` / `markdown` / `media_path|media_url|media_base64`（三选一，自动识别类型；图片 png/jpg/gif/webp 等，视频 mp4/mov/webm 等）/ `media_type`、`msg_id`/`event_id` + `msg_seq`（被动回复）。媒体先上传拿 `file_info` 再发消息，程序已合成一步；base64 直传上限 5MB，更大文件走公网 URL；单聊和群聊上传接口不互通，别混用。

管理 API 一览（全部带 `X-Local-Token`）：

| 域 | 主要路径 |
| --- | --- |
| 概览与设置 | `GET /api/overview`、`GET/POST /api/settings`、`POST /api/settings/reset`、`POST /api/settings/ai/test`、`GET /api/modules` |
| 消息/事件/日志 | `GET /api/messages`、`GET /api/events`、`GET /api/logs`、`DELETE /api/logs`、`GET /api/messages/attachment`（签名代理） |
| 发送 | `GET /api/send/targets`、`POST /api/send/target/add|delete`、`POST /api/command`（后台执行命令） |
| 群管理 | `GET /api/mutes`、`POST /api/mutes/mute|unmute`、`GET /api/groups`、`POST /api/groups/refresh`、`GET /api/groups/state|announces`、`GET /api/users/info` |
| 群友档案 | `GET /api/members`（`limit=all` 全量）、`GET /api/member/detail`、`GET /api/members/search`（选人组件）、`POST /api/members/sync|repair`、`POST /api/members/kick`（批量踢出，`candidates` 预览）、`POST /api/members/qun/probe|pull|import`（Q群管家）、`GET /api/member/export.csv`、头像 `/api/member/avatar*`、资料 `POST /api/member/profile` |
| 命令与自定义 | `GET /api/commands`、`GET /api/usage`、`GET/POST /api/custom-commands*` |
| 图库 | `GET /api/greeting/list|history`、`POST /api/greeting/upload|add|delete-batch|compress|cleanup|retention`、官方素材 `/api/greeting/official-*`、查看 `/api/greeting/view|download` |
| 玩法 | 抽卡 `/api/gacha/*`、好感 `/api/favor/*`、运势 `/api/fortune/*`、小游戏目录 `GET /api/minigames/overview`、趣味 `/api/fun/*`（赛马/转盘/投票/宠物/结缘/成就/播报）、戳一戳 `/api/poke/*`、海龟汤 `/api/soup/*` |
| 活动/定时 | `/api/activity*`（列表/详情/创建/更新/通知/报名增删改/模板）、`/api/schedule*`（列表/统计/分类/增删改/启停/立即执行） |
| 服务器 | `GET /api/server/overview|players|ranks|player|psearch|commands`、BlockJournal 口径 `/api/bj/*`、MC 绑定 `/api/mc/bindings|quota|binding/add|binding/delete|quota/set`、桥接 `GET /api/mcbridge/state`、`POST /api/mcbridge/settings|send`、公会 `/api/guild*`（含公会战 `/api/guild/war/*`）、兑换 `/api/pumpkin/overview` |
| 欢迎/资源 | `GET /api/welcome/overview`、`POST /api/welcome/preview|test`、`GET /api/welcome/recent`、MC 资源 `/api/mcres/*` |

## 四、群内命令

**榜单与名单都是 Markdown + 网页式按钮**（内嵌指令按钮 actionType=2，无需申请按钮模板），发送三级降级：Markdown + 按钮 → 纯文本 + 按钮 → 纯文本。按钮标签压到「图标 + 2 字」防客户端截断；Markdown 正文可内嵌公网图片 `![晨光 #369px #800px](url)`。完整命令清单看后台「命令列表」或 `/help`、菜单图 `/menu`（4 页 131 条，全部注册命令都在图上）。

### 基础与发送

| 命令 | 说明 |
| --- | --- |
| `/help`、`/menu`、`/ping`、`/id`、`/fix` | 帮助 / 菜单图 / 在线测试 / 查 OpenID 与玩家库 / 指令纠错（输错自动提示） |
| `/签到`、`/积分榜 [页]`、`/我的积分` | 每日签到、排行、总积分（签到/钓鱼/活动等统一账户） |
| `/echo`、`/md`、`/md模板 [名字]` | 复读 / Markdown 回复 / 8 种内置 Markdown 模板 |
| `/发图`、`/发视频`、`/发媒体`、`/发语音`、`/发文件` | 发各类媒体（本地路径仅管理员；语音 silk 直传或 ffmpeg 转码） |
| `/引用 <ID> <内容>`、`/撤回 [序号]`、`/撤回列表` | 引用回复 / 撤回自己最近的消息（默认最近一条，也可引用撤回） |
| `/按钮 文本\|标签=命令`、`/按钮自检` | 发带指令按钮的消息 / 诊断按钮权限 |
| `/卡片 标题\|描述\|链接\|封面`、`/解析` | 图文卡片 / 解析 B 站小程序卡片 |
| `/say [@群友] 内容`、`/status` | 主动发消息（管理员）/ 运行状态 |
| `/倒计时 名称 YYYY-MM-DD` | 创建 / 查看 / 删除倒计时 |
| `/骰子 3d6`、`/猜拳`、`/硬币`、`/随机数`、`/抽签`、`/一言` | 随机娱乐（抽签 700 签、一言 19,426 条金句） |

**指定群友的三种写法**（`/禁言`、`/名额`、`/代绑`、`/提醒` 等通用）：`@他`（最准）、昵称（重名会提示改用 @）、32 位 OpenID；`我` 表示自己，`本群` 表示当前群。

### 社区与管理

| 命令 | 说明 |
| --- | --- |
| `/ai <问题>`、`/ai清空` | AI 对话（网页配置大模型后可用；每次调用留档可审计） |
| `/防刷 开\|关 [频率] [重复] [动作]`、`/黑名单`、`/违规记录` | 防刷屏与群级黑名单；另有全局「自动禁言」：连发重复内容或命中关键词直接禁言（网页可配分段规则，如 4 条/3 分钟 → 60 秒） |
| `/禁言 @群友 [时长] [原因]`、`/解禁`、`/禁言列表` | 时长支持 `1s/10m/2h/1d/30d`；需机器人是群管理员 |
| `/群信息`、`/群公告`、`/我的资料`、`/头像`、`/入群申请`、`/审批`、`/群成员` | 官方接口封装（部分需白名单） |
| `/提醒 <时间> <内容>`、`/每天 HH:MM 内容`、`/每分 N 内容`、`/任务列表`、`/任务删` | 定时任务（后台「定时」页可筛选 / 改时间 / 立即发一条 / 一键套内置早安晚安） |
| `/早安`、`/早安开 [08:00]`、`/晚安`、`/晚安开 [23:30]`、`/图库` | 图库轮转配图（最少使用优先；超过 500KB 自动 ffmpeg 压缩，QQ 插图按文件头读真实宽高适配） |
| `/订阅 <RSS_URL>`、`/订阅列表`、`/订阅删` | RSS/Atom 每 10 分钟拉新 |
| `/天气`、`/翻译`、`/搜索`、`/群报`、`/词云`、`/词云屏蔽` | 工具命令与群聊日报 |

### 玩法

| 命令 | 说明 |
| --- | --- |
| `/钓鱼`、`/抽卡`、`/成语 <四字>`、`/真心话`、`/我的战绩` | 小游戏，与签到共用一份积分；抽卡 20 张卡池（N/R/SR/SSR）发卡面图，流水入库 |
| `/好感度 [@群友]`、`/送好感 @群友 [留言]`、`/好感榜 [页]` | 群友↔机器人好感 8 级（Lv.1 陌生 → Lv.8 羁绊）；互送每天 3 次（同一人一天一次、间隔 10 分钟）；机器人好感 / 人气 / CP 三张榜；AI 按好感等级调语气 |
| `/赛马`、`/押注 <马号> <积分>` | 每天 6 匹马（按日期固定），20:00 自动结算派奖 |
| `/转盘`、`/数字炸弹 [上限]`、`/投票 标题\|选项…`、`/宠物`、`/喂宠物`、`/结缘 [@群友]`、`/塔罗`、`/成就 [@群友]`、`/海龟汤 [问\|提示\|猜\|揭底\|换一题]`、`/戳一戳`、`/心动物语` | 转盘 5 分/天 3 次；炸弹猜中 boom；投票一人一票可改；宠物 60 秒冷却 8 级形态；结缘需双向好感 ≥30；塔罗 22 张每日固定；成就 14 个自动解锁奖积分；海龟汤约 1.8 万题、AI 裁判回「是/不是/无关」、猜中 +15 分；戳一戳 334 条回应 + 连戳递进彩蛋（10 连真实禁言 3 分钟）；恋爱模拟 6 角色 3 章 |
| `/周报 [@群友]`、`/玩法 [分类]`、`/玩法播报 开\|关\|现在` | 个人群周报 / 欢迎卡分类导航 / 每日玩法播报开关 |
| `/运势` | 每日运势（同一天同一人固定）：评分 6 档、签文、黄历宜忌、7 项分项运势、幸运锦囊，约 2.55 万条开源语料确定性抽取、不联网 |

### MC 服务器

| 命令 | 说明 |
| --- | --- |
| `/绑定 java\|bedrock 角色名 [UUID]`、`/解绑`、`/我的绑定`、`/绑定列表`、`/名额`、`/代绑`、`/强制解绑` | 角色绑定，默认每平台 1 个名额，管理员可改任意人名额与代绑；游戏内 `/qqbot bind` 或强制绑定踢出提示里的 4 位数字码也能在群里直接 `绑定 <码>` 完成绑定 |
| `/南瓜币 [页]`、`/我的南瓜币`、`/在线榜`、`/阵亡榜`、`/击杀榜`、`/玩家 <游戏ID>`、`/玩家列表`、`/在线`、`/服务器` | 数据全部来自 **Plan 只读库**（`QQBOT_PLAN_DB`，机器人不连游戏进程、不写 Plan 表）；`/玩家` 附皮肤渲染（LittleSkin/Mojang，缓存 30 分钟，`QQBOT_SKIN_ENABLED=false` 关闭；基岩皮肤客户端独有发不了） |
| `/公会`（创建/加入/信息/介绍/成员/列表/捐献/审批/拉/踢/副会长/转让/公告/公告历史/模式/退出/解散）、`/公会菜单` | 公会跑在机器人自己的 MySQL，不进游戏；贡献 = 发言（60 秒节流）+ 捐献；公告加 `@全员` 会按成员名单逐个真 @；名字一律显示群名片不露 OpenID |
| `/公会战`（报名/换路/阵容/开战/约战/军令/战报/结算/赛季/排行）、`/公会战菜单` | 赛季制 4 周一轮：8 人首发三路抢据点，单路 1000 战功夺旗；战功 = 发言 + 捐献×2 + 军令 + 网页补分；胜 120 / 平 80 / 负 50 积分 + 赛季段位（青铜→王者） |

### 活动

```text
@机器人 /活动发起 周六副本团 | 12-12 20:00~22:00 | 20 | 带钻石剑
@机器人 /报名 12 参赛          # 选项可多选（参赛/旁观/评委可配置），备注跟在后面
@机器人 /名单 12                # 报名/签到/候补名单
@机器人 /活动签到 12            # 管理员可代签，候补自动转正
@机器人 /活动统计 12            # 出勤率
```

- 名额满自动进候补，退报名按先来后到补位；状态机 `open → closed → ongoing → finished`（另有 `canceled`），提醒五档可改（`/活动提醒 12 1440,60,10`）。
- 时间写法灵活：`12-12 20:00`、`明晚 8:00`、`20:00`、`+90`（90 分钟后）。
- `/活动模板` 内置 6 个 + 本群自存；正文带 `@全体` 的活动在通知与开始提醒里真 @ 全体。
- 后台 `?tab=activity` 与群内命令同一份数据，可发起（多选群）/ 群发通知 / 改时间名额 / 代签 / 存模板。

## 五、插件

`.env` 写 `QQBOT_PLUGINS=./dist/my-plugin.js`（逗号分隔多个），示例见 `examples/hello.plugin.ts`：

```ts
export default {
  name: 'hello',
  setup(bot) {
    bot.router.register({
      name: 'hi',
      description: '打招呼',
      markdown: true, // 返回值以 Markdown 发出，失败自动降级纯文本
      handler: ({ ctx }) => `# 你好\n\n**${ctx.authorName}** 今天也很努力`,
    })
  },
}
```

`onMessage(ctx, bot)` 返回 `true` 表示消息已消费，不再走命令路由；还支持 `onEvent` 钩子与按钮回调注册。

## 六、数据库存储

MySQL 全量持久化，`qqbot` 库与 55 张 `bot_` 表首次启动自动创建（老库自动补列；没自动建的可手动跑 `deploy/migrations/`）。旧 JSON 存储首次启动自动迁移。

```ini
QQBOT_DB_ENABLED=true
QQBOT_DB_HOST=127.0.0.1
QQBOT_DB_PORT=3306
QQBOT_DB_USER=root
QQBOT_DB_PASSWORD=你的MySQL密码
QQBOT_DB_NAME=qqbot
QQBOT_DB_PREFIX=bot_
```

| 表组 | 表 |
| --- | --- |
| 核心 | `bot_checkins`（唯一积分账户）、`bot_countdowns`、`bot_settings`（网页改的运行参数 JSON，启动覆盖 .env 默认值）、`bot_meta` |
| 消息与档案 | `bot_messages`（每条消息 + 附件 JSON）、`bot_events`、`bot_logs`、`bot_members`、`bot_member_groups`（按群记发言/名片/入群时间）、`bot_member_profiles`、`bot_member_names`、`bot_groups` |
| 命令与群管 | `bot_command_usage`、`bot_custom_commands`、`bot_mutes`（禁言审计）、`bot_mod_settings`、`bot_mod_violations`、`bot_send_targets`、`bot_group_config` |
| 玩法 | `bot_gacha_logs`、`bot_game_stats`、`bot_favor_bot|pairs|logs`、`bot_achievements`、`bot_race_bets`、`bot_wheel_logs`、`bot_bombs`、`bot_votes`、`bot_vote_ballots`、`bot_pets`、`bot_bonds`、`bot_soup_games`、`bot_love_saves` |
| 活动/定时/图库 | `bot_activities`、`bot_activity_signups`、`bot_activity_templates`、`bot_schedules`、`bot_feeds`、`bot_greeting_images`、`bot_ai_logs`、`bot_ai_sessions` |
| MC | `bot_mc_bindings`、`bot_mc_quota`、`bot_mc_players`（插件登录上报）、`bot_pumpkin_exchanges`（兑换流水）、公会六表 `bot_guild*` |

消息 / 事件 / 日志三类记录只增不删，可按时间 + 关键词检索；运行日志同时写 MySQL 与 `logs/qqbot-YYYY-MM-DD.log`（`QQBOT_LOG_FILE=false` 关闭文件存档）。时间按服务器本地时区写库（旧 UTC 库首次启动自动 +8 对齐）。没有 MySQL 时 `QQBOT_DB_ENABLED=false` 可启动但不存档。

### 数据同步到云端

`scripts/sync-db.mjs` 导出幂等 SQL（`INSERT ... ON DUPLICATE KEY UPDATE`，重复导入不报错），流水表按时间列增量、易变小表全量：

```bash
node scripts/sync-db.mjs                 # 最近 2 天增量 → deploy/sync/*.sql
node scripts/sync-db.mjs --full          # 全量；--since 2026-12-02 指定起点
node scripts/sync-db.mjs --from cloud    # 反向导出（读 .env.cloud）
node scripts/sync-db.mjs --to cloud --apply   # 直接写进云端库
```

云端导入：`mysql -h <IP> -u qqbot -p qqbot < qqbot-sync-*.sql && systemctl restart qqbot`。文件含 openid 与聊天内容，别提交仓库（`deploy/sync/` 已 ignore）。

## 七、云端部署（一键脚本）

云端不需要编译环境：本地 build 后打包，服务器只跑 Node 运行时。

```bash
# 本地：生成部署包（--with-data 连业务数据一起带走）
bash scripts/package-deploy.sh --with-data

# 服务器：解压 -> 填配置 -> 一键装（Caddy 直接给域名）
tar -xzf qqbot-deploy-*.tar.gz && cd qqbot-deploy-*
cp deploy/deploy.env.example deploy/deploy.env && vi deploy/deploy.env
sudo bash deploy/deploy.sh --caddy bot.example.com
```

脚本自动装 Node 与 MySQL、建库建账号、导入 `deploy/schema.sql`、同步到 `/opt/qqbot`、`npm ci --omit=dev`、生成 `.env`、配 systemd、健康检查；`--caddy` 会写反代配置并 reload。

**每次更新后出增量包**：

```bash
bash scripts/package-patch.sh    # --with-data 带数据；--msg "feat: ..." 指定提交信息
# 产物 dist-deploy/qqbot-patch-*-update.tar.gz（本次改动）与 -full.tar.gz（完整包），
# 附 UPDATE.md（改动清单 + 重启命令）与 COMMIT-MESSAGE.txt
# 云端覆盖并重启：
tar -xzf qqbot-patch-*-update.tar.gz -C /opt/qqbot && systemctl restart qqbot
```

部署后把服务器出口 IPv4 加进开放平台白名单（否则报 40023002）。Caddy 配置、数据迁移、升级与排错见 [`deploy/README.md`](deploy/README.md)。

## 八、常见问题

| 现象 | 原因与处理 |
| --- | --- |
| WebSocket 连上就断 | 订阅了无权限的 intent，或 AppID/ClientSecret 错误；`QQBOT_INTENTS` 保持默认 |
| 新人欢迎不发 / 进退群没更新 | 进退群属「其他群友状态事件」，需在开放平台勾选订阅（`QQBOT_INTENTS` 加 `GROUP_MEMBER_EVENT`） |
| 档案里没有 QQ 号 / 入群时间 | 官方接口不给，用后台「从 Q群 导入」（贴 Cookie 或粘名单）；Cookie 无效 ec=1000 就重贴（`uin`+`skey` 缺一不可） |
| 群里说话没反应 | 群消息需 `@机器人` 且命令带 `/`；确认群 OpenID 在白名单 |
| 回复报 `msg_id` 过期 | 超 60 分钟自动降级为主动消息；主动消息受频控（未认证 30 条/分）且用户可关闭「允许主动发送」 |
| OpenAPI 报 40023002 | 出口 IP 不在白名单（只支持 IPv4） |
| 获取 token 报 100016 | AppID / ClientSecret 不匹配 |
| 启动报数据库连接失败 | 检查 `QQBOT_DB_*`；账号需 `CREATE DATABASE` 权限（仅首次） |
| 本地接口 401 | `X-Local-Token` 与 `QQBOT_HTTP_TOKEN` 不一致；网页右上角可重新输入 |
| 消息记录里图片裂图 / 附件过期 | QQ 附件 CDN 拒绝带 Referer 的请求、链接约 2 小时过期；后台走签名代理与磁盘缓存解决 |
| 图库「媒体库」条目很多 | 消息附件自动登记的链接（`kind=media`，不进早晚轮转）；可批量缓存到磁盘或按策略清理 |
| 网页打开是 JSON 404 | 确认从项目根目录启动且 `public/index.html` 存在 |

## 九、安全提醒

- `.env` 已在 `.gitignore`，不要提交或外发。
- 本地 HTTP 默认只绑 `127.0.0.1`，不要改 `0.0.0.0` 暴露公网；建议设置 `QQBOT_HTTP_TOKEN`。
- 日志自动脱敏 `token/secret/password/authorization/cookie` 字段。

## 参考

- [QQ 机器人开放平台文档](https://bot.q.qq.com/wiki/)
- [获取 access_token](https://bot.q.qq.com/wiki/develop/api-v2/dev-prepare/access-token.html)
- [WebSocket 接入](https://bot.q.qq.com/wiki/develop/api-v2/dev-prepare/interface-framework/reference.html)
- [发送群聊消息](https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_groups_group_openid_messages.post.html)
