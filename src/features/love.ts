/**
 * 恋爱模拟「心动物语」命令层：选角色 → 逐章互动 → 多结局，进度落 MySQL。
 *
 * 命令（前缀默认 /）：
 *   /心动物语                 打开入口（角色列表 + 当前存档）
 *   /心动物语 角色            列出可攻略角色
 *   /心动物语 开始 <角色>     开始/重开某角色（重开会清掉该角色旧存档）
 *   /心动物语 互动 [文字]     推进剧情；带文字则是自由互动（命中关键词加分）
 *   /心动物语 选 <序号>       选择当前章节的一个选项
 *   /心动物语 状态            查看当前存档的三项数值与进度
 *   /心动物语 结局            查看已解锁的结局
 *   /心动物语 结束            结算当前进行中的剧情（按数值判结局）
 *
 * 剧情纯规则在 src/love.ts；存档在 db 的 love_saves 表。
 */
import type { Router } from '../router';
import type { BotDatabase, LoveSaveRow } from '../db';
import type { ButtonSpec } from '../messages';
import {
  applyLoveChoice, formatLoveStats, getLoveCharacter, judgeLoveEnding, listLoveCharacters,
  loveFreeTalk, loveScene, LOVE_STATS_ZERO, type LoveCharacter, type LoveStats,
} from '../love';

const ENDING_LABEL: Record<string, string> = { true: '🌠 真结局', good: '💛 普通结局', bad: '🖤 BAD END' };

function saveRowToStats(row: LoveSaveRow): LoveStats {
  return { affection: row.affection, trust: row.trust, heart: row.heart };
}

/** 把一章渲染成 markdown + 选项按钮；到结尾则返回结算视图。 */
function renderScene(character: LoveCharacter, chapter: number, stats: LoveStats): {
  markdown: string; buttons: ButtonSpec[][];
} {
  const scene = loveScene(character, chapter);
  if (!scene) {
    const tier = judgeLoveEnding(stats);
    const ending = character.endings[tier];
    return {
      markdown: [
        `## ${character.emoji} ${character.name} · 结局`,
        '',
        `**${ENDING_LABEL[tier]}「${ending.name}」**`,
        '',
        ending.text,
        '',
        `> 最终数值：${formatLoveStats(stats)}`,
        '',
        '发 `/心动物语 开始 ' + character.name + '` 可以重开这条线，试试别的结局。',
      ].join('\n'),
      buttons: [
        [{ id: 'love_restart', label: '🔄 再攻略一次', actionType: 2, data: `/心动物语 开始 ${character.name}`, enter: true, reply: true, style: 1 }],
        [{ id: 'love_chars', label: '📖 换个角色', actionType: 2, data: '/心动物语 角色', enter: true, reply: true, style: 3 }],
      ],
    };
  }
  const buttons: ButtonSpec[][] = [scene.choices.map((choice, index) => ({
    id: `love_choice_${index}`,
    label: `${index + 1}. ${choice.label}`,
    actionType: 2 as const,
    data: `/心动物语 选 ${index + 1}`,
    enter: true,
    reply: true,
    style: index === 0 ? 1 as const : 3 as const,
  }))];
  buttons.push([{ id: 'love_talk', label: '💬 说点别的', actionType: 2, data: '/心动物语 说 ', enter: true, reply: true, style: 3 }]);
  return {
    markdown: [
      `## ${character.emoji} ${character.name} · ${scene.title}`,
      '',
      scene.text,
      '',
      `> 当前：${formatLoveStats(stats)}`,
      '',
      '**选一个回应**（点按钮或发 `/心动物语 选 序号`）：',
      ...scene.choices.map((choice, i) => `${i + 1}. ${choice.label}`),
      '',
      '也可以发 `/心动物语 说 <你想说的话>` 自由互动。',
    ].join('\n'),
    buttons,
  };
}

function characterListMarkdown(): string {
  const lines = [
    '## 💞 心动物语 · 可攻略角色',
    '',
    '选一个开始你的故事（发 `/心动物语 开始 角色名`）：',
    '',
  ];
  for (const c of listLoveCharacters()) {
    lines.push(`- ${c.emoji} **${c.name}** · ${c.tagline}`);
  }
  lines.push('', '> 每章做出选择，三项数值会变化，三章后按心意解锁不同结局。', '> 输入 `/心动物语 状态` 查看进度，`/心动物语 结局` 查看已解锁结局。');
  return lines.join('\n');
}

export function registerLoveCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '心动物语',
    aliases: ['恋爱', 'love', 'dating'],
    description: '心动物语（恋爱模拟）：/心动物语 开始 角色 · 互动 · 选 序号 · 状态 · 结局 · 结束',
    cooldownMs: 1000,
    handler: async ({ ctx, args, rawArgs }) => {
      const action = (args[0] ?? '').trim();

      // 无参数：入口 = 角色列表 + 当前玩家的所有存档
      if (!action) {
        const saves = await db.listLoveSaves(ctx.userOpenid).catch(() => []);
        const lines = [characterListMarkdown()];
        if (saves.length) {
          lines.push('', '---', '', '**你的存档**：');
          for (const s of saves) {
            const c = getLoveCharacter(s.characterId);
            const state = s.ending ? `已达成「${ENDING_LABEL[s.ending] ?? s.ending}」` : `进行中 · 第 ${s.chapter + 1} 章`;
            lines.push(`- ${c?.emoji ?? '💞'} ${c?.name ?? s.characterId}：${state}（${formatLoveStats(saveRowToStats(s))}）`);
          }
        }
        return {
          markdown: lines.join('\n'),
          plain: '心动物语 · 发 /心动物语 开始 角色名 开始，/心动物语 角色 看列表。',
          buttons: [listLoveCharacters().slice(0, 2).map((c, i) => ({
            id: `love_start_${i}`, label: `${c.emoji} ${c.name}`, actionType: 2 as const,
            data: `/心动物语 开始 ${c.name}`, enter: true, reply: true, style: 1 as const,
          }))],
        };
      }

      // 角色列表
      if (action === '角色' || action === 'list' || action === 'chars') {
        return { markdown: characterListMarkdown(), plain: '可攻略角色：' + listLoveCharacters().map((c) => c.name).join(' / '), buttons: [] };
      }

      // 开始/重开
      if (action === '开始' || action === 'start' || action === '开') {
        const name = rawArgs.replace(/^(开始|start|开)\s*/, '').trim();
        const character = getLoveCharacter(name);
        if (!character) return '没找到这个角色～发 `/心动物语 角色` 看看有哪些人。';
        await db.deleteLoveSave(ctx.userOpenid, character.id).catch(() => 0);
        const save: LoveSaveRow = {
          openid: ctx.userOpenid, characterId: character.id, chapter: 0,
          ...LOVE_STATS_ZERO, ending: '', updatedAt: '',
        };
        const ok = await db.saveLoveSave(save).catch(() => false);
        if (!ok) return '存档暂时写不进去（数据库可能没连上），请稍后再试。';
        const view = renderScene(character, 0, LOVE_STATS_ZERO);
        return { markdown: `✨ 开始攻略 **${character.emoji} ${character.name}**\n\n${view.markdown}`, plain: `开始攻略${character.name}。${character.tagline}`, buttons: view.buttons };
      }

      // 读取当前存档（取最近更新的一个进行中存档）
      const saves = await db.listLoveSaves(ctx.userOpenid).catch(() => []);
      const active = saves.find((s) => !s.ending) ?? saves[0];
      if (!active) return '你还没有开始哦～发 `/心动物语 角色` 选一个人，再 `/心动物语 开始 角色名`。';
      const character = getLoveCharacter(active.characterId);
      if (!character) return '存档里的角色不存在了，发 `/心动物语 开始 角色名` 重新选一个吧。';

      // 状态
      if (action === '状态' || action === 'status' || action === 'stat') {
        const total = active.chapter + 1;
        const state = active.ending ? `已达成「${ENDING_LABEL[active.ending] ?? active.ending}」` : `进行中 · 第 ${Math.min(total, character.scenes.length)}/${character.scenes.length} 章`;
        return [
          `## ${character.emoji} ${character.name} · 状态`,
          '',
          `- 进度：${state}`,
          `- 数值：${formatLoveStats(saveRowToStats(active))}`,
          '',
          active.ending ? '这条线已结束，发 `/心动物语 开始 角色名` 可以重开。' : '发 `/心动物语 互动` 继续剧情。',
        ].join('\n');
      }

      // 已解锁结局
      if (action === '结局' || action === 'ending' || action === 'endings') {
        const lines = [`## 🌠 ${character.name} · 结局图鉴`, ''];
        for (const tier of ['true', 'good', 'bad'] as const) {
          const e = character.endings[tier];
          lines.push(`- ${active.ending === tier ? '✅' : '🔒'} ${ENDING_LABEL[tier]}「${e.name}」`);
        }
        lines.push('', '> 不同选择会改变三项数值，从而解锁不同结局。多试几次收集全部～');
        return lines.join('\n');
      }

      // 结束当前剧情 → 按当前数值结算
      if (action === '结束' || action === '结算' || action === 'finish') {
        if (active.ending) return `这条线已经结束啦（${ENDING_LABEL[active.ending] ?? active.ending}），发 /心动物语 开始 角色名 重开。`;
        const tier = judgeLoveEnding(saveRowToStats(active));
        const ending = character.endings[tier];
        await db.saveLoveSave({ ...active, ending: tier }).catch(() => null);
        const view = renderScene(character, character.scenes.length, saveRowToStats(active));
        return { markdown: `## ${character.emoji} ${character.name}\n\n${view.markdown}`, plain: `${ENDING_LABEL[tier]}「${ending.name}」`, buttons: view.buttons };
      }

      // 选择
      if (action === '选' || action === 'choose' || action === 'select') {
        if (active.ending) return '这条线已结束，发 `/心动物语 开始 角色名` 重开后再选。';
        const scene = loveScene(character, active.chapter);
        if (!scene) return '剧情已走完，发 `/心动物语 结束` 结算吧。';
        const idx = Number.parseInt((args[1] ?? '').trim(), 10) - 1;
        if (!Number.isFinite(idx) || idx < 0 || idx >= scene.choices.length) {
          return `请输入有效序号（1~${scene.choices.length}），例如 /心动物语 选 1。`;
        }
        const choice = scene.choices[idx]!;
        const stats = applyLoveChoice(saveRowToStats(active), choice);
        const nextChapter = active.chapter + 1;
        const done = nextChapter >= character.scenes.length;
        const tier = done ? judgeLoveEnding(stats) : '';
        await db.saveLoveSave({ ...active, ...stats, chapter: nextChapter, ending: tier }).catch(() => null);
        const view = renderScene(character, nextChapter, stats);
        return {
          markdown: `**${choice.label}**\n\n${choice.reply}\n\n---\n\n${view.markdown}`,
          plain: `${choice.reply}\n\n${formatLoveStats(stats)}`,
          buttons: view.buttons,
        };
      }

      // 自由互动（说）
      if (action === '说' || action === 'talk' || action === 'say') {
        if (active.ending) return '这条线已结束，发 `/心动物语 开始 角色名` 重开。';
        const text = rawArgs.replace(/^(说|talk|say)\s*/, '').trim();
        if (!text) return `想对 ${character.name} 说什么？例如 /心动物语 说 今天过得怎么样`;
        const { reply, bonus } = loveFreeTalk(character, text);
        const stats = applyLoveChoice(saveRowToStats(active), { label: '', effects: bonus, reply: '' });
        await db.saveLoveSave({ ...active, ...stats }).catch(() => null);
        const view = renderScene(character, active.chapter, stats);
        return {
          markdown: `💬 你说：「${text}」\n\n${reply}\n\n---\n\n${view.markdown}`,
          plain: `${reply}\n\n${formatLoveStats(stats)}`,
          buttons: view.buttons,
        };
      }

      // 互动：推进到当前章的场景视图（重复展示，方便点了按钮后回看）
      if (action === '互动' || action === 'interact' || action === '继续' || action === 'next') {
        if (active.ending) return '这条线已结束，发 `/心动物语 开始 角色名` 重开。';
        const view = renderScene(character, active.chapter, saveRowToStats(active));
        return view;
      }

      return '看不懂这个指令～发 `/心动物语` 看玩法，或 `/心动物语 角色` 选人。';
    },
  });
}
