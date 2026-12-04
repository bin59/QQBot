import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MUTE_SECONDS,
  MAX_MUTE_SECONDS,
  clampMuteSeconds,
  formatDateTime,
  formatDuration,
  formatRemaining,
  mentionedMember,
  parseDateTime,
  parseMuteDuration,
  registerMuteCommands,
  resolveMuteTarget,
} from '../src/features/mute';
import { NullDatabase, type BotDatabase, type MuteRow } from '../src/db';
import { createModerationPlugin, invalidateModCache } from '../src/features/moderation';
import { Router } from '../src/router';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');

function makeCtx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1',
    userOpenid: 'ADMIN1', authorName: '管理员', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
    ...overrides,
  };
}

interface FakeDb extends BotDatabase {
  mutes: Array<Record<string, unknown>>;
}

function makeDb(options: {
  members?: Array<{ openid: string; name: string; scene: string }>;
  active?: MuteRow[];
  history?: MuteRow[];
} = {}): FakeDb {
  const db = {
    ...new NullDatabase(),
    mutes: [] as Array<Record<string, unknown>>,
    findMembersByName: async (name: string) =>
      (options.members ?? []).filter((row) => row.name === name || row.name.includes(name)),
    insertMute: async (entry: Record<string, unknown>) => { db.mutes.push(entry); },
    revokeMutes: async () => 1,
    getActiveMutes: async () => options.active ?? [],
    getMuteHistory: async () => options.history ?? [],
    getMemberGroup: async () => 'G1',
    recordCommand: async () => {},
  } as unknown as FakeDb;
  return db;
}

function makeBot(): { bot: QQBot; calls: any[]; replies: string[] } {
  const calls: any[] = [];
  const replies: string[] = [];
  const bot = {
    config: { commandPrefix: '/', adminUsers: new Set(['ROOT']) },
    db: { recordCommand: async () => {} },
    isAdmin: () => true,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
    api: {
      setGroupMemberMute: async (group: string, members: any[]) => {
        calls.push({ group, members });
        return {};
      },
    },
  } as unknown as QQBot;
  return { bot, calls, replies };
}

function makeRouter(db: BotDatabase): Router {
  const router = new Router({ commandPrefix: '/' } as any, logger);
  registerMuteCommands(router, db);
  return router;
}

test('时长解析：默认、秒/分/时/天、上下限', () => {
  assert.equal(parseMuteDuration(undefined), DEFAULT_MUTE_SECONDS);
  assert.equal(parseMuteDuration(''), DEFAULT_MUTE_SECONDS);
  assert.equal(parseMuteDuration('1'), 1);
  assert.equal(parseMuteDuration('1s'), 1);
  assert.equal(parseMuteDuration('30'), 30);
  assert.equal(parseMuteDuration('30s'), 30);
  assert.equal(parseMuteDuration('30秒'), 30);
  assert.equal(parseMuteDuration('10m'), 600);
  assert.equal(parseMuteDuration('10分钟'), 600);
  assert.equal(parseMuteDuration('2h'), 7200);
  assert.equal(parseMuteDuration('2小时'), 7200);
  assert.equal(parseMuteDuration('1d'), 86400);
  assert.equal(parseMuteDuration('1天'), 86400);
  // QQ 官方单次禁言上限 30 天，超过直接判非法（不会发到接口再被 50105002 拒）
  assert.equal(parseMuteDuration('30d'), 30 * 86400);
  assert.equal(parseMuteDuration('31d'), null);
  assert.equal(parseMuteDuration('100d'), null);
  assert.equal(parseMuteDuration('36500d'), null);
  // 0 秒 / 超上限 / 乱写都算非法
  assert.equal(parseMuteDuration('0'), null);
  assert.equal(parseMuteDuration('0s'), null);
  assert.equal(parseMuteDuration('99999d'), null);
  assert.equal(parseMuteDuration('m10'), null);
  assert.equal(parseMuteDuration('禁言'), null);
});

test('时长夹取：1 秒到 30 天（官方上限）', () => {
  assert.equal(clampMuteSeconds(0), 1);
  assert.equal(clampMuteSeconds(0.4), 1);
  assert.equal(clampMuteSeconds(1), 1);
  assert.equal(clampMuteSeconds(100 * 86400), 30 * 86400);
  assert.equal(clampMuteSeconds(1e12), MAX_MUTE_SECONDS);
});

test('时长格式化与到期时间', () => {
  assert.equal(formatDuration(30), '30 秒');
  assert.equal(formatDuration(600), '10 分钟');
  assert.equal(formatDuration(3600), '1 小时');
  assert.equal(formatDuration(5400), '1 小时 30 分钟');
  assert.equal(formatDuration(90000), '1 天 1 小时');

  const text = formatDateTime(Date.parse('2026-12-04T10:20:30'));
  assert.equal(text, '2026-12-04 10:20:30');
  assert.equal(parseDateTime(text), Date.parse('2026-12-04T10:20:30'));
  assert.equal(parseDateTime('乱写'), 0);
  assert.equal(formatRemaining('2026-12-04 10:20:30', Date.parse('2026-12-04T10:10:30')), '10 分钟');
  assert.equal(formatRemaining('2026-12-04 10:20:30', Date.parse('2026-12-04T10:30:30')), '');
});

test('@ 解析：跳过 @机器人自己', () => {
  const ctx = makeCtx('<@BOT> /禁言 <@TARGET> 10m', {
    payload: {
      op: 0,
      d: { mentions: [{ id: 'BOT', is_you: true }, { id: 'TARGET', member_nickname: '阿鱼' }] },
    } as any,
  });
  assert.deepEqual(mentionedMember(ctx), { openid: 'TARGET', name: '阿鱼' });
  assert.equal(mentionedMember(makeCtx('普通消息')), null);
});

test('目标解析：文本 @、OpenID、唯一昵称、重名报错', async () => {
  const db = makeDb({ members: [{ openid: 'M1', name: '阿鱼', scene: 'group' }] });
  const ctx = makeCtx('<@BOT> /禁言 <@M9> 10m', {
    payload: { op: 0, d: { mentions: [{ id: 'BOT', is_you: true }] } } as any,
  });
  assert.equal((await resolveMuteTarget(ctx, db, '<@M9>')).openid, 'M9');
  assert.equal((await resolveMuteTarget(ctx, db, 'B3C4D5E6F708192A')).openid, 'B3C4D5E6F708192A');
  assert.deepEqual(await resolveMuteTarget(ctx, db, '阿鱼'), { openid: 'M1', name: '阿鱼' });

  const dupDb = makeDb({
    members: [
      { openid: 'M1', name: '阿鱼', scene: 'group' },
      { openid: 'M2', name: '阿鱼', scene: 'group' },
    ],
  });
  const dup = await resolveMuteTarget(ctx, dupDb, '阿鱼');
  assert.match(dup.error ?? '', /2 位群友/);
  assert.equal(dup.openid, '');

  const missing = await resolveMuteTarget(ctx, db, '不存在的人');
  assert.match(missing.error ?? '', /没找到/);
});

test('/禁言：@ 群友并按 10m 禁言，写审计记录', async () => {
  const db = makeDb();
  const { bot, calls, replies } = makeBot();
  const router = makeRouter(db);
  const ctx = makeCtx('<@BOT> /禁言 <@M9> 10m 刷屏', {
    payload: {
      op: 0,
      d: { mentions: [{ id: 'BOT', is_you: true }, { id: 'M9', member_nickname: '阿鱼' }] },
    } as any,
  });

  assert.equal(await router.handle(ctx, bot), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].group, 'G1');
  assert.deepEqual(calls[0].members[0], {
    op: 'add',
    member_openid: 'M9',
    mute_expire_at: calls[0].members[0].mute_expire_at,
  });
  const expire = Date.parse(calls[0].members[0].mute_expire_at);
  assert.ok(Math.abs(expire - (Date.now() + 600_000)) < 5_000);
  assert.equal(db.mutes.length, 1);
  assert.equal(db.mutes[0]!.action, 'mute');
  assert.equal(db.mutes[0]!.seconds, 600);
  assert.equal(db.mutes[0]!.reason, '刷屏');
  assert.match(replies[0]!, /已禁言 阿鱼 10 分钟/);
});

test('/禁言：昵称 + 1h，管理员也能被禁言，只有自己不行', async () => {
  const db = makeDb({
    members: [
      { openid: 'M1', name: '阿鱼', scene: 'group' },
      { openid: 'ROOT', name: '管理员鱼', scene: 'group' },
    ],
  });
  const { bot, calls, replies } = makeBot();
  const router = makeRouter(db);

  await router.handle(makeCtx('/禁言 阿鱼 1h 广告'), bot);
  assert.equal(calls.length, 1);
  assert.equal(db.mutes[0]!.seconds, 3600);
  assert.match(replies[0]!, /1 小时/);

  await router.handle(makeCtx('/禁言 阿鱼 10m', { userOpenid: 'M1', authorName: '阿鱼' }), bot);
  assert.equal(calls.length, 1, '自己不能禁言自己');
  assert.match(replies[replies.length - 1]!, /不能禁言自己/);

  // 机器人管理员的 OpenID 也照样能禁，能不能成由 QQ 群权限说了算
  await router.handle(makeCtx('/禁言 管理员鱼 10m', { userOpenid: 'ADMIN9' }), bot);
  assert.equal(calls.length, 2, '管理员可以尝试禁言');
  assert.equal(calls[1].members[0].member_openid, 'ROOT');
  assert.match(replies[replies.length - 1]!, /已禁言/);
});

test('/禁言：1 秒和 30 天都能提交，31 天直接拒', async () => {
  const db = makeDb({ members: [{ openid: 'M1', name: '阿鱼', scene: 'group' }] });
  const { bot, calls, replies } = makeBot();
  const router = makeRouter(db);

  await router.handle(makeCtx('/禁言 阿鱼 1s'), bot);
  assert.equal(calls.length, 1);
  assert.equal(db.mutes[0]!.seconds, 1);
  assert.match(replies[0]!, /已禁言 阿鱼 1 秒/);

  await router.handle(makeCtx('/禁言 阿鱼 30d', { userOpenid: 'ADMIN2' }), bot);
  assert.equal(calls.length, 2);
  assert.equal(db.mutes[1]!.seconds, 30 * 86400);
  assert.match(replies[1]!, /30 天/);

  // 36500d 这类超过官方上限的，本地就拦下，不浪费一次接口调用
  await router.handle(makeCtx('/禁言 阿鱼 36500d', { userOpenid: 'ADMIN3' }), bot);
  assert.equal(calls.length, 2);
  assert.match(replies[2]!, /30 天/);
});

test('/禁言：时长越界直接拒绝，不打接口', async () => {
  const db = makeDb({ members: [{ openid: 'M1', name: '阿鱼', scene: 'group' }] });
  const { bot, calls, replies } = makeBot();
  const router = makeRouter(db);

  await router.handle(makeCtx('/禁言 阿鱼 0s'), bot);
  assert.equal(calls.length, 0);
  assert.match(replies[0]!, /时长/);

  await router.handle(makeCtx('/禁言 阿鱼 99999d'), bot);
  assert.equal(calls.length, 0);
});

test('/解禁：单个与全部', async () => {
  const active: MuteRow[] = [
    {
      id: 1, groupOpenid: 'G1', memberOpenid: 'M1', memberName: '阿鱼', action: 'mute',
      seconds: 600, reason: '', operatorOpenid: 'ADMIN1', operatorName: '管理员',
      expireAt: '2026-12-04 18:00:00', revoked: false, createdAt: '2026-12-04 17:50:00',
    },
    {
      id: 2, groupOpenid: 'G1', memberOpenid: 'M2', memberName: '鱼片', action: 'mute',
      seconds: 600, reason: '', operatorOpenid: 'ADMIN1', operatorName: '管理员',
      expireAt: '2026-12-04 18:10:00', revoked: false, createdAt: '2026-12-04 17:55:00',
    },
  ];
  const db = makeDb({ members: [{ openid: 'M1', name: '阿鱼', scene: 'group' }], active });
  const { bot, calls, replies } = makeBot();
  const router = makeRouter(db);

  await router.handle(makeCtx('/解禁 阿鱼'), bot);
  assert.equal(calls[0].members[0].op, 'del');
  assert.equal(calls[0].members[0].member_openid, 'M1');

  await router.handle(makeCtx('/解禁 全部', { userOpenid: 'ADMIN2' }), bot);
  assert.equal(calls[1].members.length, 2);
  assert.match(replies[replies.length - 1]!, /已解除 2 位成员/);
  assert.equal(db.mutes.filter((row) => row.action === 'unmute').length, 3);
});

test('/禁言列表：展示剩余时间与原因', async () => {
  const expire = formatDateTime(Date.now() + 30 * 60_000);
  const db = makeDb({
    active: [{
      id: 1, groupOpenid: 'G1', memberOpenid: 'M1', memberName: '阿鱼', action: 'mute',
      seconds: 1800, reason: '刷屏', operatorOpenid: 'ADMIN1', operatorName: '管理员',
      expireAt: expire, revoked: false, createdAt: '2026-12-04 17:50:00',
    }],
  });
  const { bot, replies } = makeBot();
  const router = makeRouter(db);

  await router.handle(makeCtx('/禁言列表'), bot);
  assert.match(replies[0]!, /本群禁言中（1）/);
  assert.match(replies[0]!, /阿鱼/);
  assert.match(replies[0]!, /刷屏/);

  const empty = makeRouter(makeDb());
  const other = makeBot();
  await empty.handle(makeCtx('/禁言列表', { userOpenid: 'ADMIN3' }), other.bot);
  assert.match(other.replies[0]!, /没有被禁言/);
});

test('/禁言记录：解禁与禁言都能看到', async () => {
  const db = makeDb({
    history: [{
      id: 2, groupOpenid: 'G1', memberOpenid: 'M1', memberName: '阿鱼', action: 'unmute',
      seconds: 0, reason: '', operatorOpenid: 'ADMIN1', operatorName: '管理员',
      expireAt: '', revoked: false, createdAt: '2026-12-04 18:05:00',
    }, {
      id: 1, groupOpenid: 'G1', memberOpenid: 'M1', memberName: '阿鱼', action: 'mute',
      seconds: 600, reason: '刷屏', operatorOpenid: 'ADMIN1', operatorName: '管理员',
      expireAt: '2026-12-04 18:00:00', revoked: true, createdAt: '2026-12-04 17:50:00',
    }],
  });
  const { bot, replies } = makeBot();
  const router = makeRouter(db);
  await router.handle(makeCtx('/禁言记录'), bot);
  assert.match(replies[0]!, /解禁/);
  assert.match(replies[0]!, /禁言 10 分钟/);
  assert.match(replies[0]!, /刷屏/);
});

test('防刷屏自动禁言也写审计记录', async () => {
  const recorded: Array<Record<string, unknown>> = [];
  const db = {
    ...new NullDatabase(),
    getModSetting: async () => ({
      groupOpenid: 'G1', enabled: true, rateLimit: 99, repeatLimit: 1,
      action: 'mute' as const, muteSeconds: 60, blacklistJson: '[]', updatedAt: '',
    }),
    insertViolation: async () => {},
    insertMute: async (entry: Record<string, unknown>) => { recorded.push(entry); },
  } as unknown as BotDatabase;
  invalidateModCache();
  const plugin = createModerationPlugin(db, logger);
  const { bot, calls } = makeBot();

  assert.equal(await plugin.onMessage!(makeCtx('同样的广告'), bot), false);
  assert.equal(await plugin.onMessage!(makeCtx('同样的广告'), bot), true);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].members[0].op, 'add');
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0]!.action, 'mute');
  assert.equal(recorded[0]!.seconds, 60);
  assert.match(String(recorded[0]!.reason), /防刷屏/);
  assert.equal(recorded[0]!.operatorName, '防刷屏');
});

test('私聊里不能用禁言命令', async () => {
  const db = makeDb();
  const { bot, replies } = makeBot();
  const router = makeRouter(db);
  await router.handle(makeCtx('/禁言列表', { scene: 'c2c', targetOpenid: 'U1' }), bot);
  assert.match(replies[0]!, /只能在群里用/);
});
