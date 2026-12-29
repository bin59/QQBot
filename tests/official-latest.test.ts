import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { LocalHttpServer } from '../src/http';
import { waitPort } from './support';
import {
  DEPRECATED_GROUP_EVENTS,
  OFFICIAL_GROUP_EVENTS,
  describeOfficialEvent,
  formatAnnouncement,
  formatGroupState,
  formatPermissionChanges,
  formatPermissions,
  formatUserInfo,
  normalizeSuggestPrompt,
} from '../src/official';

test('官方 20261211 新事件：4 类事件 + 2 个下线事件都有人话描述', () => {
  assert.equal(OFFICIAL_GROUP_EVENTS.length, 4);
  assert.equal(DEPRECATED_GROUP_EVENTS.length, 2);

  assert.match(
    describeOfficialEvent('GROUP_BOT_PROACTIVE_MSG_CHANGE', {
      allow_proactive_msg: false,
      previous_allow_proactive_msg: true,
      op_member_openid: 'E7F8A9B0C1D2E3F4',
    }),
    /主动消息开关：开 → 关/,
  );
  assert.match(
    describeOfficialEvent('GROUP_BOT_RECV_SCOPE_CHANGE', {
      recv_msg_setting: 'all',
      previous_recv_msg_setting: 'only_mention',
    }),
    /仅 @机器人 消息 → 全部消息/,
  );
  assert.match(
    describeOfficialEvent('GROUP_MEMBER_ROLE_CHANGE', {
      member_role: 'admin', previous_member_role: 'member',
    }),
    /普通成员 → 管理员/,
  );
  assert.match(
    describeOfficialEvent('GROUP_BOT_PERMISSION_CHANGE', {
      changes: [{ permission: 'recall_others_message', enabled: true }],
    }),
    /撤回他人消息开启/,
  );
  for (const old of DEPRECATED_GROUP_EVENTS) {
    assert.match(describeOfficialEvent(old, {}), /官方已下线/);
  }
  assert.equal(describeOfficialEvent('SOMETHING_ELSE', {}), '');
});

test('官方新字段：权限快照、权限变更、群状态、公告、用户资料', () => {
  const perms = [
    { permission: 'remove_member', group_authorized: true },
    { permission: 'at_all_members', group_authorized: false },
  ];
  assert.equal(formatPermissions(perms), '移出成员（已授权）、@全部成员（未授权）');
  assert.equal(formatPermissions(undefined), '无权限快照');
  assert.equal(formatPermissionChanges([{ permission: 'at_all_members', enabled: false }]), '@全部成员关闭');

  const state = formatGroupState(
    { group_name: '南瓜大群', owner_openid: 'A1B2C3D4E5F6', owner_union_openid: 'U9', union_group_openid: 'UG1' },
    { admin_permissions: perms, allow_proactive_msg: true, recv_msg_setting: 'mention_and_context' },
  );
  assert.match(state, /南瓜大群/);
  assert.match(state, /群主：A1B2C3D4…（union U9…）/);
  assert.match(state, /群统一标识：UG1…/);
  assert.match(state, /移出成员（已授权）/);
  assert.match(state, /主动消息：允许/);
  assert.match(state, /接收范围：@机器人 消息及上下文/);

  const line = formatAnnouncement({
    type: 'announcement', content: '今晚  开服', pinned: true, publisher_name: '南瓜',
    publish_time: '2026-12-03T16:31:08+08:00', read_count: 2, images: ['https://x/y.png'],
  }, 0);
  assert.match(line, /\[公告\] \[置顶\] 今晚 开服 · 2 人已读 · 1 张图/);
  assert.match(line, /南瓜 · 2026-12-03 16:31/);

  assert.equal(formatUserInfo({ username: '笑', allow_proactive_msg: false }), '笑 · 不接收主动推送');
  assert.match(formatUserInfo({ username: '笑', allow_proactive_msg: true, avatar: 'https://a', union_openid: 'U1' }),
    /接收主动推送 · union U1… · 头像 https:\/\/a/);
});

test('官方 20261218 自动建议：校验 3 条 / 20 字 / 非空，支持字符串分隔', () => {
  assert.deepEqual(normalizeSuggestPrompt([{ text: '讲个冷笑话' }, { text: '推荐一部电影' }]).items,
    [{ text: '讲个冷笑话' }, { text: '推荐一部电影' }]);
  assert.deepEqual(normalizeSuggestPrompt('换一种语气，再补充一个例子').items,
    [{ text: '换一种语气' }, { text: '再补充一个例子' }]);
  assert.deepEqual(normalizeSuggestPrompt(undefined).items, []);
  assert.match(normalizeSuggestPrompt([1, 2, 3, 4].map((i) => ({ text: 'x' + i }))).error ?? '', /最多 3 条/);
  assert.match(normalizeSuggestPrompt([{ text: '一'.repeat(21) }]).error ?? '', /最多 20 个汉字/);
  assert.match(normalizeSuggestPrompt([{ text: '  ' }]).error ?? '', /不能为空/);
});

test('后台接口：群公告 / 群状态 / 用户资料 / 发送自动建议', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_HTTP_TOKEN: 'test-token', QQBOT_DB_ENABLED: 'false' };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;

  const calls: string[] = [];
  const sent: any[] = [];
  bot.sendTo = async (_scene: any, _openid: string, message: any) => {
    sent.push(message);
    return { id: 'ROBOT1.0_test' };
  };
  bot.api = {
    getGroupAnnounces: async (group: string, cursor?: string, limit?: number) => {
      calls.push(`announces:${group}:${cursor ?? ''}:${limit}`);
      return {
        announces: [{ type: 'instruction', content: '入群须知测试', pinned: false, read_count: 0 }],
        next_cursor: cursor ? '' : 'NEXT',
      };
    },
    getGroupInfo: async (group: string) => ({ group_openid: group, group_name: '南瓜大群', owner_openid: 'OWNER1' }),
    getGroupBotState: async () => ({ admin_permissions: [{ permission: 'at_all_members', group_authorized: false }] }),
    getUserInfo: async (openid: string) => {
      calls.push(`userinfo:${openid}`);
      return { username: '南瓜', allow_proactive_msg: true, avatar: 'https://a' };
    },
  } as any;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown) =>
    fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

  try {
    assert.equal((await fetch(`${base}/api/groups/announces`, { headers })).status, 400);
    const ann = await (await fetch(`${base}/api/groups/announces?groupOpenid=G1&limit=10`, { headers })).json();
    assert.equal(ann.ok, true);
    assert.equal(ann.announces.length, 1);
    assert.equal(ann.nextCursor, 'NEXT');
    await fetch(`${base}/api/groups/announces?groupOpenid=G1&cursor=NEXT`, { headers });
    assert.ok(calls.includes('announces:G1::10'));
    assert.ok(calls.includes('announces:G1:NEXT:10'));

    const state = await (await fetch(`${base}/api/groups/state?groupOpenid=G1`, { headers })).json();
    assert.equal(state.info.owner_openid, 'OWNER1');
    assert.equal(state.state.admin_permissions[0].permission, 'at_all_members');

    assert.equal((await fetch(`${base}/api/users/info`, { headers })).status, 400);
    const user = await (await fetch(`${base}/api/users/info?openid=U1`, { headers })).json();
    assert.equal(user.info.username, '南瓜');
    assert.ok(calls.includes('userinfo:U1'));

    const okSend = await post('/send', {
      scene: 'c2c', openid: 'U1', msg_type: 0, content: '你好',
      suggest_prompt: [{ text: '讲个冷笑话' }, { text: '推荐一部电影' }],
    });
    assert.equal(okSend.status, 200);
    assert.deepEqual(sent[sent.length - 1].suggest_prompt, [{ text: '讲个冷笑话' }, { text: '推荐一部电影' }]);
    assert.equal(sent[sent.length - 1].is_wakeup, undefined);

    assert.equal((await post('/send', {
      scene: 'c2c', openid: 'U1', content: 'x', suggestions: 'a,b,c,d',
    })).status, 400);
    assert.equal((await post('/send', {
      scene: 'group', openid: 'G1', content: 'x', suggestions: 'a,b',
    })).status, 400);
    assert.equal((await post('/send', {
      scene: 'c2c', openid: 'U1', content: 'x', is_wakeup: true, msg_id: 'M1',
    })).status, 400);
    assert.equal((await post('/send', {
      scene: 'c2c', openid: 'U1', msg_type: 7, file_info: 'F1', suggestions: 'a,b',
    })).status, 400);

    const wake = await post('/send', { scene: 'c2c', openid: 'U1', content: '好久不见', is_wakeup: true });
    assert.equal(wake.status, 200);
    assert.equal(sent[sent.length - 1].is_wakeup, true);
  } finally {
    server.stop();
  }
});
