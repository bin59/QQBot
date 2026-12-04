import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearCardCache,
  findBilibiliVideos,
  findCardByRef,
  formatCount,
  isBilibiliCard,
  isCardContent,
  lastCard,
  parseCardContent,
  registerCardCommands,
  rememberCard,
  searchKeyword,
  titleScore,
  type BiliVideo,
} from '../src/features/cards';
import type { MessageContext } from '../src/types';

/** 线上真实抓到的卡片文本（B 站小程序分享）。 */
const BILI_CARD = [
  '[卡片消息] 小程序',
  '摘要: [QQ小程序]酒狐--Cherish you',
  'title: 酒狐--Cherish you',
  'preview: https://qq.ugcimg.cn/v1/odu6is84rije659prqcbgoorndqju6tiv0k3gi9psm626kcpmsgcj71tnq6k73os7tt08hnsrakfd4qld4u1cc5oofi867lp3oq86k2ap7qk6q8da2tpjublji2bh89aagsvkuoapm23bbfn4cvn06eejo/e9vf2tsqr6j29hl2kodb3vahlc',
  'source: 哔哩哔哩',
  'source_logo: https://open.gtimg.cn/open/app_icon/00/95/17/76/100951776_100_m.png?t=1796282491',
].join('\n');

function makeCtx(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '测试', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k', payload: { op: 0 },
    ...overrides,
  };
}

const VIDEO: BiliVideo = {
  bvid: 'BV1SukyzAEmR',
  title: '酒狐也要interruptor~',
  author: '水夜星星眼',
  play: 12345,
  danmaku: 67,
  duration: '03:21',
  pic: '',
  url: 'https://www.bilibili.com/video/BV1SukyzAEmR',
};

test('卡片文本识别与字段解析', () => {
  assert.equal(isCardContent(BILI_CARD), true);
  assert.equal(isCardContent('普通聊天'), false);

  const card = parseCardContent(BILI_CARD);
  assert.ok(card);
  assert.equal(card.kind, 'mini_program');
  assert.equal(card.title, '酒狐--Cherish you');
  assert.equal(card.summary, '酒狐--Cherish you', '摘要去掉 [QQ小程序] 前缀');
  assert.equal(card.source, '哔哩哔哩');
  assert.match(card.preview, /^https:\/\/qq\.ugcimg\.cn\//);
  assert.match(card.logo, /^https:\/\/open\.gtimg\.cn\//);
  assert.equal(isBilibiliCard(card), true);
});

test('非 B 站卡片不误判', () => {
  const card = parseCardContent([
    '[卡片消息] 小程序',
    'title: 某商城活动',
    'source: 微信',
  ].join('\n'));
  assert.ok(card);
  assert.equal(card.source, '微信');
  assert.equal(isBilibiliCard(card), false);
});

test('标题相似度与播放量格式化', () => {
  assert.equal(titleScore('酒狐--Cherish you', '酒狐--Cherish you'), 1);
  assert.ok(titleScore('酒狐--Cherish you', '酒狐--Cherish you【翻唱】') > 0.8);
  assert.ok(titleScore('酒狐--Cherish you', '完全无关的视频') < 0.35);
  assert.equal(formatCount(999), '999');
  assert.equal(formatCount(12345), '1.2 万');
  assert.equal(formatCount(123456789), '1.2 亿');
});

test('标题清洗：破折号换空格，搜不到时二次兜底', async () => {
  assert.equal(searchKeyword('酒狐--Cherish you'), '酒狐 Cherish you');

  const seen: string[] = [];
  const list = await findBilibiliVideos('酒狐--Cherish you', async (keyword) => {
    seen.push(keyword);
    return keyword === '酒狐 Cherish you' ? [VIDEO] : [];
  });
  assert.deepEqual(seen, ['酒狐--Cherish you', '酒狐 Cherish you']);
  assert.equal(list.length, 1);
  assert.equal(list[0]!.bvid, 'BV1SukyzAEmR');
});

test('引用卡片 /解析：按标题反查并给出链接', async () => {
  clearCardCache();
  rememberCard(makeCtx(BILI_CARD, { msgId: 'card-1', messageRefIdx: 'r1' }));
  assert.ok(findCardByRef('r1'), '缓存能按 ref_idx 找到');
  assert.ok(lastCard(), '最近卡片存在');

  const handlers = new Map<string, any>();
  registerCardCommands({ register: (cmd) => handlers.set(cmd.name, cmd.handler) } as any,
    async () => [VIDEO]);
  const handler = handlers.get('解析');
  const reply = await handler({ ctx: makeCtx('/解析', { quotedRefIdx: 'r1' }), rawArgs: '' });

  assert.match(reply, /卡片：酒狐--Cherish you（哔哩哔哩）/);
  // 真实搜索第一条是「酒狐也要interruptor~」，和标题不完全一致，会提示按搜索结果给
  assert.match(reply, /没找到完全对得上|B 站匹配/);
  assert.match(reply, /BV1SukyzAEmR/);
  assert.match(reply, /播放 1\.2 万/);
});

test('非 B 站卡片只回解析结果，不去搜', async () => {
  clearCardCache();
  const card = ['[卡片消息] 小程序', 'title: 某商城活动', 'source: 微信'].join('\n');
  rememberCard(makeCtx(card, { msgId: 'card-2', messageRefIdx: 'r2' }));

  let called = 0;
  const handlers = new Map<string, any>();
  registerCardCommands({ register: (cmd) => handlers.set(cmd.name, cmd.handler) } as any,
    async () => { called += 1; return [VIDEO]; });
  const reply = await handlers.get('解析')({ ctx: makeCtx('/解析', { quotedRefIdx: 'r2' }), rawArgs: '' });

  assert.equal(called, 0);
  assert.match(reply, /这不是 B 站卡片/);
});

test('/解析 没引用也没关键词时给用法提示', async () => {
  clearCardCache();
  const handlers = new Map<string, any>();
  registerCardCommands({ register: (cmd) => handlers.set(cmd.name, cmd.handler) } as any,
    async () => [VIDEO]);
  const reply = await handlers.get('解析')({ ctx: makeCtx('/解析'), rawArgs: '' });
  assert.match(reply, /引用一张卡片/);
});

test('/解析 <标题> 直接搜，不依赖卡片', async () => {
  clearCardCache();
  const handlers = new Map<string, any>();
  registerCardCommands({ register: (cmd) => handlers.set(cmd.name, cmd.handler) } as any,
    async (keyword: string) => (keyword === '酒狐' ? [VIDEO] : []));
  const reply = await handlers.get('解析')({ ctx: makeCtx('/解析 酒狐'), rawArgs: '酒狐' });
  assert.match(reply, /BV1SukyzAEmR/);
});
