import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import type { BotDatabase, LoveSaveRow } from '../src/db';
import type { QQBot } from '../src/bot';
import type { MessageContext } from '../src/types';
import { registerLoveCommands } from '../src/features/love';
import {
  applyLoveChoice, formatLoveStats, getLoveCharacter, judgeLoveEnding, listLoveCharacters,
  loveFreeTalk, loveScene, loveTotal, LOVE_STATS_ZERO, type LoveStats,
} from '../src/love';

const logger = new Logger('error');
const config = loadConfig({ dryRun: true });

function context(content: string): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1', userOpenid: 'U1',
    authorName: '鱼片', content, rawContent: content, timestamp: '',
    attachments: [], isBot: false, dedupeKey: `k-${content}`, payload: { op: 0, d: {} },
  };
}

/** 内存存档 db，只实现恋爱模拟要用的方法。 */
function loveDb() {
  const saves = new Map<string, LoveSaveRow>();
  const key = (openid: string, cid: string) => `${openid}:${cid}`;
  return {
    persistent: true,
    async getLoveSave(openid: string, cid: string) { return saves.get(key(openid, cid)) ?? null; },
    async listLoveSaves(openid: string) {
      return [...saves.values()].filter((s) => s.openid === openid);
    },
    async saveLoveSave(save: LoveSaveRow) { saves.set(key(save.openid, save.characterId), { ...save }); return true; },
    async deleteLoveSave(openid: string, cid: string) { return saves.delete(key(openid, cid)) ? 1 : 0; },
    saves,
  };
}

function setup() {
  const router = new Router(config, logger);
  const db = loveDb();
  registerLoveCommands(router, db as unknown as BotDatabase);
  const bot = { logger, isAdmin: () => false, reply: async () => ({}) } as unknown as QQBot;
  // 直接捕获 handler 调用，绕过 router.handle 的冷却与 bot.db 依赖
  let handler: ((c: any) => unknown) | null = null;
  registerLoveCommands(
    { register: (cmd: any) => { if (cmd.name === '心动物语') handler = cmd.handler; } } as any,
    db as unknown as BotDatabase,
  );
  async function run(content: string) {
    const parts = content.replace(/^\//, '').split(/\s+/);
    const args = parts.slice(1);
    const rawArgs = parts.slice(1).join(' ');
    return handler!({ ctx: context(content), bot, args, rawArgs, reply: async () => ({}) });
  }
  return { db, run };
}

// ============ 纯规则测试 ============

test('角色数据：6 个角色，每人 3 章、每章 2~3 个选项、三种结局齐全', () => {
  const chars = listLoveCharacters();
  assert.equal(chars.length, 6);
  for (const c of chars) {
    assert.equal(c.scenes.length, 3, `${c.name} 应有 3 章`);
    assert.ok(c.endings.true && c.endings.good && c.endings.bad, `${c.name} 缺结局`);
    for (const scene of c.scenes) {
      assert.ok(scene.choices.length >= 2 && scene.choices.length <= 3, `${c.name}/${scene.title} 选项数异常`);
      for (const choice of scene.choices) {
        assert.ok(choice.label && choice.reply, '选项必须有文案和回复');
      }
    }
    assert.ok(c.keywords.length >= 3);
  }
});

test('角色解析：id / 中文名 / 大小写都能找到，找不到返回 null', () => {
  assert.equal(getLoveCharacter('xingye')?.name, '星野');
  assert.equal(getLoveCharacter('星野')?.id, 'xingye');
  assert.equal(getLoveCharacter('XINGYE')?.id, 'xingye');
  assert.equal(getLoveCharacter('栗子')?.id, 'lizi');
  assert.equal(getLoveCharacter('白桃')?.id, 'baitao');
  assert.equal(getLoveCharacter('铃音')?.id, 'lingyin');
  assert.equal(getLoveCharacter('不存在'), null);
});

test('选项应用：数值叠加且不修改原对象，clamp 生效', () => {
  const base: LoveStats = { affection: 1, trust: 2, heart: 3 };
  const next = applyLoveChoice(base, { label: 'x', effects: { heart: 2, trust: -1 }, reply: '' });
  assert.deepEqual(next, { affection: 1, trust: 1, heart: 5 });
  assert.deepEqual(base, { affection: 1, trust: 2, heart: 3 }, '原对象不应被修改');
});

test('结局判定：高分 TRUE / 中分 GOOD / 低分与负心数 BAD', () => {
  assert.equal(judgeLoveEnding({ affection: 5, trust: 5, heart: 5 }), 'true');
  assert.equal(judgeLoveEnding({ affection: 3, trust: 3, heart: 3 }), 'good');
  assert.equal(judgeLoveEnding({ affection: 1, trust: 0, heart: 0 }), 'bad');
  assert.equal(judgeLoveEnding({ affection: 9, trust: 9, heart: -1 }), 'bad', '心数为负必 BAD');
});

test('自由对话：命中关键词 +1 心动，否则无加分', () => {
  const c = getLoveCharacter('lizi')!;
  const hit = loveFreeTalk(c, '我最爱吃栗子蛋糕了');
  assert.deepEqual(hit.bonus, { heart: 1 });
  const miss = loveFreeTalk(c, '今天天气一般');
  assert.deepEqual(miss.bonus, {});
});

test('数值格式化包含三项与合计', () => {
  assert.match(formatLoveStats({ affection: 1, trust: 2, heart: 3 }), /好感 1 · 信任 2 · 心动 3（合计 6）/);
  assert.equal(loveTotal({ affection: 1, trust: 2, heart: 3 }), 6);
});

// ============ 命令流程测试 ============

test('命令流程：开始 → 选满三章 → 达成结局，存档与数值正确', async () => {
  const { db, run } = setup();

  await run('/心动物语 开始 墨璃');
  const save = await db.getLoveSave('U1', 'moli');
  assert.ok(save, '应创建存档');
  assert.equal(save!.chapter, 0);
  assert.deepEqual({ a: save!.affection, t: save!.trust, h: save!.heart }, { a: 0, t: 0, h: 0 });

  // 三章都选第 1 个（墨璃第 1 项都是加心动的较优解）
  await run('/心动物语 选 1');
  await run('/心动物语 选 1');
  await run('/心动物语 选 1');
  const done = await db.getLoveSave('U1', 'moli');
  assert.equal(done!.chapter, 3, '三章走完');
  assert.ok(done!.ending, '应自动判出结局');
  assert.equal(done!.ending, 'true', '全选最优解应 TRUE END');

  // 结束后存档带结局，重开可清掉
  await run('/心动物语 开始 墨璃');
  const restarted = await db.getLoveSave('U1', 'moli');
  assert.equal(restarted!.chapter, 0);
  assert.equal(restarted!.ending, '');
  assert.equal(restarted!.heart, 0);
});

test('命令流程：BAD 结局路径（全选最差项）', async () => {
  const { db, run } = setup();
  await run('/心动物语 开始 栗子');
  // 每章最后一个选项是踩雷项
  await run('/心动物语 选 3');
  await run('/心动物语 选 3');
  await run('/心动物语 选 3');
  const done = await db.getLoveSave('U1', 'lizi');
  assert.equal(done!.ending, 'bad');
});

test('命令流程：自由对话命中关键词加分', async () => {
  const { db, run } = setup();
  await run('/心动物语 开始 星野');
  await run('/心动物语 说 我喜欢看星星和塔罗');
  const after = await db.getLoveSave('U1', 'xingye');
  assert.equal(after!.heart, 1, '命中关键词 +1 心动');
});

test('命令流程：状态 / 结局 / 无参数入口 / 角色列表 / 互动都不报错', async () => {
  const { run } = setup();
  await run('/心动物语 开始 小满');
  assert.ok(await run('/心动物语 状态'));
  assert.ok(await run('/心动物语 结局'));
  assert.ok(await run('/心动物语'));
  assert.ok(await run('/心动物语 角色'));
  assert.ok(await run('/心动物语 互动'));
});

test('命令流程：无效角色 / 无效序号给出提示且不写档', async () => {
  const { db, run } = setup();
  await run('/心动物语 开始 查无此人');
  assert.equal(db.saves.size, 0, '无效角色不建存档');
  await run('/心动物语 开始 星野');
  await run('/心动物语 选 99');
  const s = await db.getLoveSave('U1', 'xingye');
  assert.equal(s!.chapter, 0, '无效序号不推进');
});

test('loveScene 越界返回 null', () => {
  const c = getLoveCharacter('xiaoman')!;
  assert.ok(loveScene(c, 0));
  assert.equal(loveScene(c, 3), null);
});
