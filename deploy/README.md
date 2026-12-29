# 云端部署说明

面向 Ubuntu / Debian / CentOS / Rocky 的云服务器，一条命令装好 Node、MySQL、建库建表、配置开机自启。

## 一、准备

- 服务器：1 核 1G 起（2G 更稳），系统 Ubuntu 20.04+ / Debian 11+ / CentOS 8+
- 能出网（访问 `api.bot.qq.com`、npmmirror）
- 本地先打好包：在项目根目录跑

```bash
bash scripts/package-deploy.sh            # 不带数据
bash scripts/package-deploy.sh --with-data  # 连本机签到/绑定等数据一起带走
```

产物在 `dist-deploy/qqbot-deploy-YYYYMMDD-HHMM.tar.gz`。

## 二、三步部署

```bash
# 1. 上传并解压
scp dist-deploy/qqbot-deploy-*.tar.gz root@服务器IP:/root/
ssh root@服务器IP
tar -xzf qqbot-deploy-*.tar.gz && cd qqbot-deploy-*

# 2. 填配置（至少 AppID / ClientSecret）
cp deploy/deploy.env.example deploy/deploy.env
vi deploy/deploy.env

# 3. 一键部署
sudo bash deploy/deploy.sh
```

脚本会依次完成：

1. 检查/安装 Node ≥18（没有就从 npmmirror 下官方二进制，不用配源）
2. 检查/安装 MySQL，启动并等就绪
3. 建库 `qqbot`、建账号 `qqbot`（密码自动生成）、授权
4. 导入 `deploy/schema.sql`，建好 26 张 `bot_` 表
5. 同步程序到 `/opt/qqbot`，`npm ci --omit=dev`
6. 生成 `.env`（已存在则不动，先备份到 `/tmp/qqbot.env.bak`）
7. 建系统用户 `qqbot`，写 systemd 单元，开机自启
8. 健康检查 `http://127.0.0.1:8788/health`，最后打印网页 Token 和服务器出口 IP

可重复执行；数据库表用 `IF NOT EXISTS`，不会覆盖已有数据。

### 带数据迁移

把 `data.sql` 放进 `deploy/` 再部署，或者部署后补导：

```bash
mysql -u qqbot -p qqbot < deploy/data.sql
systemctl restart qqbot
```

`data.sql` 由本地 `deploy/export-local-data.sh` 生成，默认只导业务表（签到、倒计时、绑定、配额、群配置、常用目标、群友），
日志/消息/命令统计属于流水，默认不导；要全量加 `--all`。

## 三、部署后必做

### 1. 加 IP 白名单（否则报 40023002）

把脚本打印的「服务器出口 IP」加到 QQ 开放平台 → 开发设置 → IP 白名单。

> 只认 IPv4。云服务器如果走了 IPv6 出口，白名单里填了也没用。

### 2. 访问网页后台

默认只监听 `127.0.0.1`，两种方式：

**A. SSH 隧道（最安全，推荐）**

```bash
ssh -L 8788:127.0.0.1:8788 root@服务器IP
# 浏览器打开 http://127.0.0.1:8788/，输入部署时打印的 Token
```

**B. Caddy 反代到域名（云端已装 Caddy 的首选）**

部署时直接带域名，脚本会自动写配置并 reload：

```bash
sudo bash deploy/deploy.sh --caddy bot.example.com
# 或先在 deploy.env 里填 CADDY_DOMAIN=bot.example.com 再跑 deploy.sh
```

它做的事：

1. 写 `/etc/caddy/qqbot.caddy`

   ```
   bot.example.com {
       encode zstd gzip
       reverse_proxy 127.0.0.1:8788
   }
   ```

2. 如果 `/etc/caddy/Caddyfile` 里还没有 `import qqbot.caddy`，就在末尾追加（先备份到 `/tmp/caddyfile.bak.*`）
3. `caddy validate` 通过后 `systemctl reload caddy`

局域网/无域名也可以反代到 IP：

```bash
sudo bash deploy/deploy.sh --caddy 1.2.3.4
```

手动配置（已有自己的 Caddyfile 结构时）：把 `deploy/Caddyfile.example` 里的站点块粘进去，
或存成 `/etc/caddy/qqbot.caddy` 后在 Caddyfile 里加 `import qqbot.caddy`，然后：

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

> 反代只转发到 `127.0.0.1:8788`，**不要**把 8788 直接开到公网。
> 后台登录 Token 在部署结束时打印，也可以用 `grep QQBOT_HTTP_TOKEN /opt/qqbot/.env` 查。
>
> 若同时开了 Webhook（`QQBOT_WEBHOOK_ENABLED=true`），回调要走 8080，Caddy 站点块改成
> `handle /webhook*` → `127.0.0.1:8080`、其余 → `127.0.0.1:8788`，示例见 `deploy/Caddyfile.example`。
> 默认 WebSocket 模式不需要这一步。

## 四、常用命令

```bash
systemctl status qqbot          # 状态
systemctl restart qqbot         # 重启
journalctl -u qqbot -f          # 实时日志
journalctl -u qqbot -n 200 --no-pager
```

升级：把新包解压，重新 `sudo bash deploy/deploy.sh`（`.env` 会保留），或只替换 `dist/` 后 `systemctl restart qqbot`。

## 五、目录与文件

| 路径 | 内容 |
| --- | --- |
| `/opt/qqbot/dist` | 编译产物（入口 `dist/index.js`） |
| `/opt/qqbot/public` | 网页后台与菜单图 |
| `/opt/qqbot/.env` | 运行配置（600，仅 qqbot 用户可读） |
| `/etc/systemd/system/qqbot.service` | 服务单元 |
| `deploy/schema.sql` | 表结构（38 张） |
| `deploy/migrations/002-custom-commands.sql` | 老库增量迁移：只建 `bot_custom_commands` 一张表 |
| `deploy/migrations/003-custom-command-aliases.sql` | 老库增量迁移：给 `bot_custom_commands` 补 `aliases` 列 |
| `deploy/migrations/004-guilds.sql` | 老库增量迁移：建公会三张表 `bot_guilds` / `bot_guild_members` / `bot_guild_requests` |
| `deploy/migrations/005-guild-announcements.sql` | 老库增量迁移：建 `bot_guild_announcements`（公告历史） |
| `deploy/migrations/006-guild-default-approve.sql` | 老库增量迁移：`bot_guilds.join_mode` 默认值改为 `approve`（不改已有公会） |
| `deploy/migrations/007-guild-description.sql` | 老库增量迁移：给 `bot_guilds` 补 `description`（公会介绍）列 |
| `deploy/migrations/008-member-groups.sql` | 老库增量迁移：建 `bot_member_groups` / `bot_groups`，并从 `bot_messages` 回填群友归属与群目录 |
| `deploy/migrations/009-member-status.sql` | 老库增量迁移：给 `bot_member_groups` 补 `in_group` / `left_at`（群友在群 / 已退群状态） |
| `deploy/migrations/010-guild-wars.sql` | 老库增量迁移：建公会战六张表 `bot_guild_seasons` / `bot_guild_wars` / `bot_guild_war_players` / `bot_guild_war_flags` / `bot_guild_war_events` / `bot_guild_war_stats` |
| `deploy/migrations/011-member-qun.sql` | 老库增量迁移：给 `bot_members` 补 `qq_uin`，给 `bot_member_groups` 补 `qq_uin` / `join_at` / `last_speak_at` / `qun_role` / `qun_synced_at`，给 `bot_groups` 补 `group_code`（Q 群管家导入用） |
| `scripts/backfill-guild-chat-points.cjs` | 一次性回填历史群发言贡献（默认预览，`--apply` 写库） |
| `deploy/Caddyfile.example` | Caddy 反代示例（含 Webhook 分流写法） |

### 老库升级（数据库在云端、不想重导时）

程序启动时会自动建表，一般不用手动跑 SQL。若启动日志报 `bot_custom_commands` 不存在，或想先建好再重启：

```bash
cd /opt/qqbot
mysql -u qqbot -p qqbot < deploy/migrations/002-custom-commands.sql
sudo systemctl restart qqbot
```

如果老库已有 `bot_custom_commands` 表但没有 `aliases` 列（自定义命令别名功能），再执行：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/003-custom-command-aliases.sql
```

公会功能（2.20）需要三张新表，老库升级时补跑一次：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/004-guilds.sql
```

公告历史（2.21）再补一张表：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/005-guild-announcements.sql
```

公会默认审批（2.24）改的是新公会的默认值，老库可补跑一次（程序建会时也会显式写 `approve`，漏跑也生效）：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/006-guild-default-approve.sql
```

公会介绍（2.25）给 `bot_guilds` 加一列 `description`，老库可补跑：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/007-guild-description.sql
```

群友归属（2.28）给网页「群友档案」和选人组件加「按群 / 私聊分类」，老库可补跑（程序启动也会自动建表并回填一次）：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/008-member-groups.sql
```

群友进退群（2.29）给 `bot_member_groups` 加 `in_group` / `left_at`，让档案能标「已退群」（退群不删档）。程序启动会自动补列，手工跑也幂等：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/009-member-status.sql
```

> 想让进群 / 退群**实时**写进档案（并有新人欢迎），先在 QQ 开放平台「事件订阅与回调地址」勾选「其他群友状态事件」下的「群用户添加 / 群用户移除」（Webhook 模式按事件勾选）；WebSocket 模式还要在 `.env` 的 `QQBOT_INTENTS` 追加 `GROUP_MEMBER`（官方名 `GROUP_MEMBER_EVENT` 也认，均为 `1<<24`）并重启（默认只订阅了 `GROUP_AND_C2C_EVENT`，收不到成员变动事件；启动日志会提示，网关报 4014 表示平台未授权该事件）。没权限申请就点后台「同步群成员」按官方名单对账，效果一样但没有实时性。

公会战（2.30）需要六张新表，老库升级时补跑一次（程序启动也会自动建；表都带 `IF NOT EXISTS`，重复执行不报错）：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/010-guild-wars.sql
```

Q 群管家导入（2.31）给群友表补 QQ 号、入群时间、群内最后发言与群号，老库可补跑（启动也会自动补列）：

```bash
mysql -u qqbot -p qqbot < deploy/migrations/011-member-qun.sql
```

> 导数据本身在后台点：群友档案 → 从 Q群 导入。贴 qun.qq.com 的 Cookie 直连，或把成员列表粘进来；不用改 `.env`、不用重启。

所有迁移都幂等，重复执行不会报错、不动任何现有数据（006 只调整 `join_mode` 的默认值，已有公会的加入方式保持不变）。全新部署用 `schema.sql` 即可，不用跑它们。

**网页改公会（2.26）**：不新增表、不新增列，只更新 `dist/http.js` 与 `public/index.html` 两个文件，不用跑 SQL、也不用 `npm ci`。

**公会贡献全是 0（2.25.1 修复）**：旧版内置插件的 `setup()` 没被调用，发言贡献只攒在内存里从没落库。部署修复版时，建议**先回填历史、再重启**：

```bash
cd /opt/qqbot
node scripts/backfill-guild-chat-points.cjs                  # 预览，不写库
node scripts/backfill-guild-chat-points.cjs --apply          # 确认后写库
sudo systemctl restart qqbot
```

脚本按「同一人 60 秒只算一次」从 `bot_messages` 重算，命令不计、非公会成员不计；`bot_meta.guild_chat_backfill_v1` 会记住截止时间防重复。只想补某段历史就加 `--until=2026-12-08T23:00:00+08:00`。

## 六、常见问题

**40023002 IP 不在白名单**
出口 IP 填错，或填了 IPv6。用 `curl https://api.ipify.org` 确认真实 IPv4。

**MySQL root 连不上**
Ubuntu 默认 root 走 `auth_socket`，用 `sudo` 跑脚本即可。已有 root 密码就在 `deploy.env` 填 `DB_ROOT_PASSWORD`。

**npm 装依赖慢**
脚本已把 registry 指到 npmmirror。仍慢就检查服务器 DNS。

**Node 下载失败**
`deploy.env` 里换 `NODE_VERSION`，或手动装好 Node 18+ 后加 `--no-install` 重跑。

**健康检查不通过**
`journalctl -u qqbot -n 100 --no-pager` 看具体报错，常见是 `.env` 里 AppID/Secret 没填或数据库密码不一致。

**端口被占**
改 `deploy.env` 的 `HTTP_PORT`，删掉 `/opt/qqbot/.env` 里的旧 `QQBOT_HTTP_PORT` 后重跑。

**Caddy 返回 502**
先看机器人本身：`curl http://127.0.0.1:8788/health`、`systemctl status qqbot`。
8788 只监听 127.0.0.1，Caddy 必须和机器人在同一台；容器里跑的话把 `QQBOT_HTTP_HOST` 改成 `0.0.0.0` 并只在内网暴露。

**Caddy 证书申请失败**
域名 A/AAAA 没指到这台机，或 80/443 没放行。看 `journalctl -u caddy -n 100 --no-pager`，
确认 `dig +short bot.example.com` 是服务器 IP。

**改完 Caddyfile 不生效**
`sudo caddy validate --config /etc/caddy/Caddyfile` 先校验，再 `sudo systemctl reload caddy`。
`deploy.sh --caddy` 可重复执行，不会重复追加 `import`。
