# 新增功能模块标准流程（Stage 1 版）

> 目标是「一个模块一处登记、测试自动守门」。新增玩法/后台功能时按下面 7 步走，
> 完成后跑 `npm run check && npm run build && npm test`，再按项目惯例更新文档与自包含部署包。

假设新增模块 `wheelofFortune`（幸运大转盘升级版），完整链路如下：

## 1. 纯规则层（无 DB / 无网络）

`src/wheel.ts`（或 `src/features/<module>/rules.ts`）：
- 权重、抽选、解析、文案生成都写在这里，所有随机可注入 `random` 参数便于测试；
- 不要反向 import `features/*` 或 `db`，避免循环依赖。

## 2. 群命令与插件

- 命令放 `src/features/<name>.ts`，在 `src/modules/catalog.ts` 对应模块的 `register` 里接上 `REGISTRARS`；
- 需要监听非消息事件（如戳一戳、入群）的实现 `Plugin` 接口，在 `src/index.ts` 的 `bot.plugins.push(...)` 中登记；
- 命令名同步进 `scripts/gen-menu.cjs` 的 `pages` 分组（`npm run build && node scripts/gen-menu.cjs` 会校验「真实命令必须全部上图」）。

## 3. 数据库（按需）

- 新表：`src/db/ddl.ts` 加 `CREATE TABLE IF NOT EXISTS` + `deploy/schema.sql` 同步 + `deploy/migrations/025-xxx.sql` 幂等迁移；
- 仅加列：`src/db/init.ts` 的 `ensureColumn` 幂等补列，并把表名加进 `src/db/migrate/columns.ts` 的 `table` 联合类型；
- 读写方法：`src/db/<domain>/*.ts` 实现，`src/db/null.ts` **必须补同名空桩**，否则 `npm run check` 不过；
- 成套口径（总积分、在群状态）优先复用已有领域服务，不要另起炉灶。

## 4. 运行参数（网页可配置）

- `src/settings/types.ts` 的 `RuntimeSettings` 加字段、默认值；
- `src/settings/patch.ts` 加校验（兼容线上已存 `bot_settings.runtime` 缺字段 / 旧字段）；
- 把顶层键登记进 `src/modules/catalog.ts` 的 `settingsKeys`。

## 5. 后台接口 + 页面

- 接口：`src/features/<name>api.ts`，白名单 POST 路径，其余 POST 回 405；在 `src/http.ts` 加 `/api/<name>*` 路由；
- 页面：`public/index.html` 加 nav 按钮、`section#tab-<name>`、`TITLES`、`NAV_GROUPS`、`switchTab` 分支、加载函数；
- 前端脚本放 `public/js/<name>.js`（新脚本不要新增顶层全局函数，用 `window.QQBot.modules.<name>` 或 IIFE 包住）；
- 选择控件默认多选（群 / 平台 / 身份），加 `data-pick` 支持「可选可填」；
- **所有删除 / 清空 / 重置按钮前必须 `uiConfirm`**（`tests/deleteConfirm.test.ts` 守门）；
- 长说明收进折叠区，沿用紧凑排版，不留大片空白。

## 6. 登记到模块清单（Stage 1 核心）

打开 `src/modules/catalog.ts`，在 `MODULES` 数组中加一条（或把命令/路由/页/脚本追加到现有模块）：

```ts
{
  id: 'wheel',
  title: '幸运大转盘',
  group: 'play',
  since: '2.86.0',
  commands: ['转盘', '转盘记录'],
  apiPatterns: ['/api/wheel*'],
  tabs: ['tab-wheel'],
  scripts: ['wheel.js'],
  settingsKeys: ['wheel'],
  tables: ['wheel_logs'],
  register: (ctx) => { REGISTRARS['wheel'](ctx); },
},
```

`src/registry.ts` 与 `GET /api/modules` 会自动识别它，**不需要再改 registry.ts**。

## 7. 验证与交付

```bash
npm run check      # TS + 前端语法 + 模块清单自洽
npm run build
npm test           # 包含 moduleArchitecture.test.ts 五项架构守门
node scripts/gen-menu.cjs
bash scripts/package-patch.sh --msg "feat: ..."
```

新增测试建议：`tests/<name>.test.ts`（纯规则 + 内存假库 + `LocalHttpServer` 接口），删除类功能记得确认 `tests/deleteConfirm.test.ts` 通过。
文档同步：`README.md`（能力表 / 命令表 / 后台标签页表 / 接口表）、`CHANGELOG.md` 新版本条目、`.workbuddy/memory/YYYY-MM-DD.md`。

## 架构守门会拦下什么

`tests/moduleArchitecture.test.ts` 自动校验：
1. 模块 id / 命令 / 后台 tab / 前端 JS / 路由 pattern 无重复；
2. `bot.router.list()` 的**每一条真实命令**都在清单里，且清单无僵尸命令；
3. `public/index.html` 的**每一个 tab 和 JS 引用**都在清单里（菜单合并/删除后不会留下失效声明）；
4. `src/http.ts` 的**每一条路由**都归属某个模块；
5. `GET /api/modules` 返回实时总览与校验结果。

如果测试报「未归属任何模块」，补清单即可；如果报「清单命令与真实注册不一致」，说明注册函数或清单漏改。
