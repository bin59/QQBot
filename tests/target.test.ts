import assert from 'node:assert/strict';
import test from 'node:test';
import {
  displayMember,
  looksLikeOpenid,
  mentionName,
  mentionOpenidInText,
  mentionedMember,
  parseSceneToken,
  resolveMemberTarget,
  resolveSceneTarget,
  stripMentions,
} from '../src/target';
import { NullDatabase, type BotDatabase, type ScheduleRow } from '../src/db';
import { registerMuteCommands } from '../src/features/mute';
import { registerModerationCommands } from '../src/features/moderation';
import { registerSchedulerCommands } from '../src/features/scheduler';
import { registerBuiltinCommands } from '../src/commands';
import { Router } from '../src/router';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';

const logger = new Logger('error');

const MEMBERS = [
  { openid: 'C76CA16F7650D73819EFF3A4AB1F8070', name: '阿鱼', scene: 'group' },
  { openid: 'D0000000000000000000000000000001', name: '小鱼', scene: 'group' },
  { openid: 'D0000000000000000000000000000002', name: '双胞胎', scene: 'group' },
  { openid: 'D0000000000000000000000000000003', name: '双胞胎', scene: 'group' },
];

function makeDb(): BotDatabase {
  const schedules: ScheduleRow[] = [];
  // 用 Object.assign 保留 NullDatabase 的原型方法，否则调用未覆盖的方法会 undefined
  const db = Object.assign(new NullDatabase(), {
    schedules,
    findMembersByName: async (name: string) =>
      MEMBERS.filter((row) => row.name === name).concat(
        MEMBERS.filter((row) => row.name !== name && row.name.includes(name)),
      ).slice(0, 5),
    addSchedule: async (input: Omit<ScheduleRow, 'id' | 'lastRun' | 'createdAt'>) => {
      schedules.push({ ...input, id: schedules.length + 1, lastRun: '', createdAt: '' });
      return schedules[schedules.length - 1]!;
    },
    recordCommand: async () => {},
  }) as unknown as BotDatabase;
  return db;
}

/** 群里一条 @ 了「阿鱼」的消息。 */
function makeCtx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'GROUP1',
    userOpenid: 'ADMIN1', authorName: '管理员', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k',
    payload: {
      op: 0,
      d: {
        mentions: [
          { member_openid: 'C76CA16F7650D73819EFF3A4AB1F8070', member_nickname: '阿鱼', is_you: false },
          { member_openid: 'BOTOPENID0000000000000000000000', member_nickname: '机器人', is_you: true },
        ],
      },
    } as any,
    ...overrides,
  };
}

function makeBot(sent: any[] = []): QQBot {
  return {
    config: { commandPrefix: '/', adminUsers: new Set(['ROOT']) },
    db: { recordCommand: async () => {} },
    isAdmin: () => true,
    reply: async (_ctx: MessageContext, text: string) => { sent.push({ kind: 'reply', text }); return {}; },
    sendTo: async (scene: string, openid: string, message: any) => {
      sent.push({ kind: 'send', scene, openid, message });
      return { id: 'MSG1' };
    },
    api: {
      setGroupMemberMute: async () => ({}),
      approveGroupJoinRequest: async (group: string, member: string, options: any) => {
        sent.push({ kind: 'approve', group, member, options });
        return {};
      },
    },
  } as unknown as QQBot;
}

function makeRouter(db: BotDatabase, registrars: Array<(router: Router) => void>): Router {
  const router = new Router({ commandPrefix: '/' } as any, logger);
  for (const register of registrars) register(router);
  return router;
}

// ---------- 纯函数 ----------

test('文本里的 @ 与 OpenID 判断', () => {
  assert.equal(mentionOpenidInText('@<@ABC123>'), 'ABC123');
  assert.equal(mentionOpenidInText('没有 at'), '');
  assert.equal(stripMentions('<@ABC123> 你好  世界'), '你好 世界');
  assert.equal(looksLikeOpenid('C76CA16F7650D73819EFF3A4AB1F8070'), true);
  assert.equal(looksLikeOpenid('阿鱼'), false);
  assert.equal(looksLikeOpenid('java'), false);
});

test('mentions 里跳过 @机器人，昵称能反查', () => {
  const ctx = makeCtx('/禁言 阿鱼 10m');
  assert.equal(mentionedMember(ctx)?.openid, 'C76CA16F7650D73819EFF3A4AB1F8070');
  assert.equal(mentionName(ctx, 'C76CA16F7650D73819EFF3A4AB1F8070'), '阿鱼');
  assert.equal(mentionName(ctx, 'BOTOPENID0000000000000000000000'), '机器人');
  assert.equal(mentionName(ctx, '不存在'), '');
});

test('场景关键词与展示名', () => {
  assert.equal(parseSceneToken('group'), 'group');
  assert.equal(parseSceneToken('群'), 'group');
  assert.equal(parseSceneToken('c2c'), 'c2c');
  assert.equal(parseSceneToken('私聊'), 'c2c');
  assert.equal(parseSceneToken('阿鱼'), null);
  assert.equal(displayMember('阿鱼', 'C76CA16F7650D73819EFF3A4AB1F8070'), '阿鱼');
  assert.equal(displayMember('', 'SHORTID'), 'SHORTID');
  assert.equal(displayMember('', 'C76CA16F7650D73819EFF3A4AB1F8070'), 'C76CA16F…');
  assert.equal(displayMember('', ''), '未知成员');
});

// ---------- 目标解析 ----------

test('@ 写在文本里也能解析，并带出昵称', async () => {
  const db = makeDb();
  const ctx = makeCtx('/审批 <@C76CA16F7650D73819EFF3A4AB1F8070> approve');
  const target = await resolveMemberTarget(ctx, db, '<@C76CA16F7650D73819EFF3A4AB1F8070>');
  assert.equal(target.openid, 'C76CA16F7650D73819EFF3A4AB1F8070');
  assert.equal(target.name, '阿鱼');
  assert.equal(target.error, undefined);
});

test('直接写 OpenID 与原样昵称都能解析', async () => {
  const db = makeDb();
  const ctx = makeCtx('/审批 approve');

  const byId = await resolveMemberTarget(ctx, db, 'C76CA16F7650D73819EFF3A4AB1F8070');
  assert.equal(byId.openid, 'C76CA16F7650D73819EFF3A4AB1F8070');

  const byName = await resolveMemberTarget(ctx, db, '小鱼');
  assert.equal(byName.openid, 'D0000000000000000000000000000001');
  assert.equal(byName.name, '小鱼');

  // @ 前缀不算昵称的一部分
  const withAt = await resolveMemberTarget(ctx, db, '@小鱼');
  assert.equal(withAt.openid, 'D0000000000000000000000000000001');
});

test('「我」「本群」与空参数', async () => {
  const db = makeDb();
  const ctx = makeCtx('/say');

  const self = await resolveMemberTarget(ctx, db, '我', { action: '操作' });
  assert.equal(self.openid, 'ADMIN1');
  assert.equal(self.name, '管理员');

  const here = await resolveMemberTarget(ctx, db, '本群', { allowHere: true });
  assert.equal(here.openid, 'GROUP1');

  const empty = await resolveMemberTarget(ctx, db, '', { action: '审批' });
  assert.match(empty.error ?? '', /审批/);

  const emptyHere = await resolveMemberTarget(ctx, db, '', { empty: 'here' });
  assert.equal(emptyHere.openid, 'GROUP1');
});

test('昵称重名要求改用 @，找不到给出提示', async () => {
  const db = makeDb();
  const ctx = makeCtx('');

  const dup = await resolveMemberTarget(ctx, db, '双胞胎', { action: '禁言' });
  assert.equal(dup.openid, '');
  assert.match(dup.error ?? '', /2 位群友都叫「双胞胎」/);

  const missing = await resolveMemberTarget(ctx, db, '不存在的人', { action: '禁言' });
  assert.equal(missing.openid, '');
  assert.match(missing.error ?? '', /没找到昵称是「不存在的人」/);
});

test('resolveSceneTarget：私聊某人 / 发本群 / 缺省当前会话', async () => {
  const db = makeDb();
  const ctx = makeCtx('/say');

  const toMember = await resolveSceneTarget(ctx, db, undefined, '@阿鱼');
  assert.equal(toMember.scene, 'c2c');
  assert.equal(toMember.openid, 'C76CA16F7650D73819EFF3A4AB1F8070');

  const byName = await resolveSceneTarget(ctx, db, 'c2c', '小鱼');
  assert.equal(byName.scene, 'c2c');
  assert.equal(byName.openid, 'D0000000000000000000000000000001');

  const here = await resolveSceneTarget(ctx, db, 'group', '本群');
  assert.equal(here.scene, 'group');
  assert.equal(here.openid, 'GROUP1');

  const groupId = await resolveSceneTarget(ctx, db, 'group', 'GROUP9');
  assert.equal(groupId.scene, 'group');
  assert.equal(groupId.openid, 'GROUP9');

  const current = await resolveSceneTarget(ctx, db, undefined, undefined);
  assert.equal(current.scene, 'group');
  assert.equal(current.openid, 'GROUP1');

  const self = await resolveSceneTarget(ctx, db, 'c2c', undefined);
  assert.equal(self.scene, 'c2c');
  assert.equal(self.openid, 'ADMIN1');
});

// ---------- 命令端到端 ----------

test('/审批 支持 @ 和昵称，回复里不再出现 OpenID', async () => {
  const db = makeDb();
  const router = makeRouter(db, [(r) => registerModerationCommands(r, db)]);
  const sent: any[] = [];
  const bot = makeBot(sent);

  await router.handle(makeCtx('/审批 <@C76CA16F7650D73819EFF3A4AB1F8070> approve'), bot);
  const approve = sent.find((item) => item.kind === 'approve');
  assert.equal(approve?.member, 'C76CA16F7650D73819EFF3A4AB1F8070');
  assert.equal(approve?.group, 'GROUP1');
  const reply = sent.find((item) => item.kind === 'reply')!;
  assert.match(reply.text, /已通过 阿鱼 的申请/);
  assert.equal(reply.text.includes('C76CA16F'), false, '回复里不该出现 OpenID');

  sent.length = 0;
  await router.handle(makeCtx('/审批 小鱼 decline', { userOpenid: 'ADMIN2' }), bot);
  const decline = sent.find((item) => item.kind === 'approve');
  assert.equal(decline?.member, 'D0000000000000000000000000000001');
  assert.match(sent.find((item) => item.kind === 'reply')!.text, /已拒绝 小鱼 的申请/);
});

test('/say 支持 @人私聊、本群、直接发当前会话', async () => {
  const db = makeDb();
  const router = makeRouter(db, [(r) => registerBuiltinCommands(r)]);
  const sent: any[] = [];
  const bot = makeBot(sent);

  await router.handle(makeCtx('/say @阿鱼 在吗'), bot);
  const toMember = sent.find((item) => item.kind === 'send');
  assert.equal(toMember?.scene, 'c2c');
  assert.equal(toMember?.openid, 'C76CA16F7650D73819EFF3A4AB1F8070');
  assert.equal(toMember?.message.content, '在吗');

  sent.length = 0;
  await router.handle(makeCtx('/say group 本群 开会了', { userOpenid: 'ADMIN2' }), bot);
  const toGroup = sent.find((item) => item.kind === 'send');
  assert.equal(toGroup?.scene, 'group');
  assert.equal(toGroup?.openid, 'GROUP1');

  sent.length = 0;
  await router.handle(makeCtx('/say 大家晚上好', { userOpenid: 'ADMIN3' }), bot);
  const toHere = sent.find((item) => item.kind === 'send');
  assert.equal(toHere?.scene, 'group');
  assert.equal(toHere?.openid, 'GROUP1');
  assert.equal(toHere?.message.content, '大家晚上好');

  sent.length = 0;
  await router.handle(makeCtx('/say group <@C76CA16F7650D73819EFF3A4AB1F8070> 你好', { userOpenid: 'ADMIN4' }), bot);
  // 群目标就按群 OpenID 处理，这里给的是成员 ID，行为要可预期（不当昵称查）
  assert.equal(sent.find((item) => item.kind === 'send')?.openid, 'C76CA16F7650D73819EFF3A4AB1F8070');
});

test('/提醒 支持 @人私聊与本群，时间照旧解析', async () => {
  const db = makeDb() as any;
  const router = makeRouter(db, [(r) => registerSchedulerCommands(r, db)]);
  const sent: any[] = [];
  const bot = makeBot(sent);

  await router.handle(makeCtx('/提醒 @阿鱼 2099-01-01T09:00 打卡'), bot);
  assert.equal(db.schedules.length, 1);
  assert.equal(db.schedules[0].scene, 'c2c');
  assert.equal(db.schedules[0].openid, 'C76CA16F7650D73819EFF3A4AB1F8070');
  assert.equal(db.schedules[0].content, '打卡');
  assert.match(sent.find((item) => item.kind === 'reply')!.text, /提醒阿鱼/);

  await router.handle(makeCtx('/提醒 2099-01-01T09:00 交作业', { userOpenid: 'ADMIN2' }), bot);
  assert.equal(db.schedules.length, 2);
  assert.equal(db.schedules[1].scene, 'group');
  assert.equal(db.schedules[1].openid, 'GROUP1');

  await router.handle(makeCtx('/提醒 group 本群 2099-01-01T09:00 开会', { userOpenid: 'ADMIN3' }), bot);
  assert.equal(db.schedules.length, 3);
  assert.equal(db.schedules[2].scene, 'group');

  // 也认空格分隔的时间
  await router.handle(makeCtx('/提醒 小鱼 2099-01-02 08:30 早安', { userOpenid: 'ADMIN4' }), bot);
  assert.equal(db.schedules.length, 4);
  assert.equal(db.schedules[3].scene, 'c2c');
  assert.equal(db.schedules[3].openid, 'D0000000000000000000000000000001');
  assert.equal(db.schedules[3].spec, '2099-01-02T08:30');
});

test('/禁言 与 /审批 共用同一套解析：@ 优先于同名昵称', async () => {
  const db = makeDb();
  const router = makeRouter(db, [
    (r) => registerMuteCommands(r, db),
    (r) => registerModerationCommands(r, db),
  ]);
  const sent: any[] = [];
  const bot = makeBot(sent);

  // @ 的是「阿鱼」，但参数写的是「双胞胎」——@ 优先，不该报重名
  await router.handle(makeCtx('/禁言 双胞胎 10m 刷屏'), bot);
  assert.match(sent.find((item) => item.kind === 'reply')!.text, /2 位群友都叫/);

  sent.length = 0;
  await router.handle(makeCtx('/禁言 阿鱼 10m 刷屏', { userOpenid: 'ADMIN2' }), bot);
  assert.match(sent.find((item) => item.kind === 'reply')!.text, /已禁言 阿鱼 10 分钟/);
});
