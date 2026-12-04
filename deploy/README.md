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
4. 导入 `deploy/schema.sql`，建好 25 张 `bot_` 表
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
| `deploy/schema.sql` | 表结构（25 张） |
| `deploy/Caddyfile.example` | Caddy 反代示例（含 Webhook 分流写法） |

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
