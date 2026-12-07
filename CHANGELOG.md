# 变更记录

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
