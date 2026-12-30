import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { MODULES, moduleOverview, validateModuleCatalog } from '../src/modules';
import { registerAllCommands } from '../src/registry';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');

/** 路由 pattern 是否落在某模块的 apiPatterns 中（精确 / 前缀 * / 通配段）。 */
function routeMatches(pattern: string, apiPattern: string): boolean {
  if (pattern === apiPattern) return true;
  if (apiPattern === '*') return true;
  if (apiPattern.endsWith('*')) {
    const prefix = apiPattern.slice(0, -1);
    return pattern.startsWith(prefix);
  }
  const a = apiPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*');
  return new RegExp(`^${a}$`).test(pattern);
}

test('模块清单自身无重复（id / 命令 / tab / 脚本 / 路由）', () => {
  assert.deepEqual(validateModuleCatalog(), []);
  assert.equal(MODULES.length, 12);
});

test('架构守门：全部真实注册命令都归属唯一模块，无遗漏无重复', () => {
  const cfg = loadConfig({ dryRun: true }, { ...process.env, QQBOT_DB_ENABLED: 'false' });
  const bot = new QQBot(cfg, new Logger('error'));
  registerAllCommands(bot, cfg, new NullDatabase(), new Logger('error'));
  const actual = bot.router.list().map((c) => c.name);
  const declared = MODULES.flatMap((m) => m.commands);
  assert.equal(new Set(actual).size, actual.length, '真实命令不能有重名');
  assert.equal(new Set(declared).size, declared.length, '清单命令不能有重名');
  assert.deepEqual([...declared].sort(), [...actual].sort(), '清单命令必须与真实注册命令完全一致');
});

test('架构守门：后台每个 tab 与 JS 文件都归属唯一模块', () => {
  const tabs = [...new Set([...html.matchAll(/id="tab-([a-z0-9_-]+)"/g)].map((m) => `tab-${m[1]}`))];
  const scripts = [...new Set([...html.matchAll(/src="\/js\/([a-z0-9_.-]+\.js)"/g)].map((m) => m[1]))];
  const declaredTabs = MODULES.flatMap((m) => m.tabs);
  const declaredScripts = MODULES.flatMap((m) => m.scripts);
  assert.deepEqual([...declaredTabs].sort(), [...tabs].sort(), '后台 tab 必须全部登记到模块清单');
  assert.deepEqual([...declaredScripts].sort(), [...scripts].sort(), '后台 JS 必须全部登记到模块清单');
});

test('架构守门：HTTP 路由表每一条都归属唯一模块', () => {
  const src = fs.readFileSync(path.join(root, 'src/http.ts'), 'utf8');
  const patterns = [...src.matchAll(/pattern: '([^']+)'/g)].map((m) => m[1]);
  assert.ok(patterns.length > 100, '路由表不应为空');
  const unmatched = patterns.filter((p) => !MODULES.some((m) => m.apiPatterns.some((a) => routeMatches(p, a))));
  assert.deepEqual(unmatched, [], '以下路由未归属任何模块');
});

test('接口：GET /api/modules 返回模块总览与校验结果', async () => {
  const cfg = loadConfig({ dryRun: true }, { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'mod-token', QQBOT_DB_ENABLED: 'false' });
  const bot = new QQBot(cfg, new Logger('error'));
  bot.db = new NullDatabase();
  registerAllCommands(bot, cfg, bot.db, new Logger('error'));
  const server = new LocalHttpServer(bot, new Logger('error'));
  server.start();
  try {
    const base = `http://127.0.0.1:${await waitPort(server)}`;
    const res = await fetch(`${base}/api/modules`, { headers: { 'X-Local-Token': 'mod-token' } });
    assert.equal(res.status, 200);
    const data = await res.json() as any;
    assert.equal(data.ok, true);
    assert.equal(data.modules.length, moduleOverview().length);
    assert.deepEqual(data.errors, []);
    assert.ok(data.totals.commands >= 130);
    assert.ok(data.totals.modules === 12);
  } finally {
    server.stop();
  }
});
