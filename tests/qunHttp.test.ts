import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase, type QunImportResult, type QunMemberRow } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { registerBuiltinCommands } from '../src/commands';
import { waitPort } from './support';

test('群友档案：Q 群管家名单粘贴导入接口', async () => {
  const env = {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'qun-token',
    QQBOT_DB_ENABLED: 'false',
  };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('error');
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  const calls: Array<{ groupOpenid: string; rows: QunMemberRow[]; dryRun?: boolean; markLeft?: boolean; groupCode?: string }> = [];
  const db: any = new NullDatabase();
  db.getGroups = async () => [
    { groupOpenid: 'G1', name: '南瓜群', groupCode: '1105621074', memberCount: 3, leftCount: 0, knownCount: 3, messageCount: 10, lastSeen: '' },
  ];
  db.importQunMembers = async (input: {
    groupOpenid: string; rows: QunMemberRow[]; dryRun?: boolean; markLeft?: boolean; groupCode?: string;
  }): Promise<QunImportResult> => {
    calls.push(input);
    return {
      groupOpenid: input.groupOpenid,
      groupCode: input.groupCode ?? '',
      fetched: input.rows.length,
      added: 1, updated: 1, claimed: 0, rejoined: 0, left: 0,
      uins: input.rows.map((row) => String(row.uin)),
      matchedOpenids: input.rows.map((row) => `qun:${row.uin}`),
      samples: input.rows.slice(0, 2).map((row) => ({
        action: 'added' as const, uin: row.uin, openid: `qun:${row.uin}`, label: row.card || row.nickname,
      })),
      dryRun: !!input.dryRun,
    };
  };
  bot.db = db;
  registerBuiltinCommands(bot.router);

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'qun-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown): Promise<Response> =>
    fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

  try {
    // 没选群
    assert.equal((await post('/api/members/qun/import', { text: '10001,南瓜' })).status, 400);
    // 文本解析不出人
    const empty = await post('/api/members/qun/import', { groupOpenid: 'G1', text: '随便写点什么' });
    assert.equal(empty.status, 400);
    assert.match((await empty.json()).error, /没解析出成员/);

    // 正常导入（预览）
    const csv = [
      'QQ号,群名片,昵称,身份,入群时间,最后发言',
      '10001,南瓜,南瓜头,群主,2024-03-01 12:00:00,2026-12-09 20:00:00',
      '10002,鱼片,小鱼,成员,2024-05-01 08:00:00,',
    ].join('\n');
    const preview = await post('/api/members/qun/import', {
      groupOpenid: 'G1', groupCode: '1105621074', text: csv, dryRun: true,
    });
    assert.equal(preview.status, 200);
    const previewBody = await preview.json();
    assert.equal(previewBody.ok, true);
    assert.equal(previewBody.parsed, 2);
    assert.equal(previewBody.result.dryRun, true);
    assert.equal(previewBody.result.fetched, 2);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.rows[0]!.uin, '10001');
    assert.equal(calls[0]!.rows[0]!.role, 2);
    assert.equal(calls[0]!.rows[0]!.joinAt, '2024-03-01 12:00:00');
    assert.equal(calls[0]!.groupCode, '1105621074');

    // 真写库：单次导入只累积名单，不标退群
    const applied = await post('/api/members/qun/import', {
      groupOpenid: 'G1', text: JSON.stringify([{ uin: 10003, card: '阿三' }]),
    });
    assert.equal(applied.status, 200);
    const appliedBody = await applied.json();
    assert.equal(appliedBody.result.dryRun, false);
    assert.equal(appliedBody.session.batches, 1);
    assert.equal(appliedBody.session.uins, 1);
    assert.equal(calls[1]!.rows.length, 1);
    assert.equal(calls[1]!.markLeft, undefined, '单次导入不传 markLeft');

    // 直连拉取：缺群 / 缺 Cookie 都要能挡住（不往外发请求）
    assert.equal((await post('/api/members/qun/pull', { cookie: 'uin=1; skey=abc' })).status, 400);
    const badGroup = await post('/api/members/qun/pull', { groupOpenid: 'G1', groupCode: 'abc', cookie: 'uin=1; skey=abc' });
    assert.equal(badGroup.status, 502);
    assert.match((await badGroup.json()).error, /群号/);
    const noCookie = await post('/api/members/qun/pull', { groupOpenid: 'G1', groupCode: '1105621074', cookie: '' });
    assert.equal(noCookie.status, 400);
    assert.match((await noCookie.json()).error, /Cookie/);

    // Cookie 只有 uin、没有 skey：直接告诉用户抄整行，不去撞接口
    const noSkey = await post('/api/members/qun/pull', {
      groupOpenid: 'G1', groupCode: '1105621074', cookie: 'uin=o0123456789; pgv_pvid=1',
    });
    assert.equal(noSkey.status, 400);
    assert.match((await noSkey.json()).error, /skey/);

    // 检查登录：缺 skey 挡在门口；群号不对在拉取前就报错（不发外部请求）
    const probeNoSkey = await post('/api/members/qun/probe', { groupOpenid: 'G1', cookie: 'uin=o0123456789' });
    assert.equal(probeNoSkey.status, 400);
    assert.match((await probeNoSkey.json()).error, /skey/);
    const probeBadGroup = await post('/api/members/qun/probe', {
      groupOpenid: 'G1', groupCode: 'abc', cookie: 'Cookie: uin=o0123456789; skey=@abc',
    });
    assert.equal(probeBadGroup.status, 502);
    assert.match((await probeBadGroup.json()).error, /群号/);
  } finally {
    server.stop();
  }
});
