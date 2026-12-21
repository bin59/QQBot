/**
 * 每日玩法播报：每天到点往「勾选的群」发一条「今日玩法速报」Markdown（带分类按钮）。
 *
 * 配置在 `RuntimeSettings.funDigest`（网页后台「群玩法 → 趣味玩法 → 每日玩法播报」）：
 *   enabled 开关 · time 每天 HH:MM（东八区）· groups 发到哪些群（OpenID 列表，空 = 不发）
 * 发送由 Scheduler 的 30 秒 tick 驱动：到点后当天第一次扫描发送，只有真的发出去
 * 至少一条，才把「YYYY-MM-DD HH:mm:ss」真实发送时刻写进 `bot_settings` 的
 * `fun_digest_last`；全部发送失败则不写，下个 tick 会重试，同一天也都不会重复发。
 *
 * 群里也可以用 `/玩法播报` 开关本群（管理员）：它只是往 groups 里加 / 删本群。
 *
 * 内容按日期确定性轮换（同一天谁看都一样）：每天从 10 个玩法里挑 3 个「今日推荐」，
 * 再加上今日赛马的 6 匹马与赔率。
 */
import type { BotDatabase } from '../db';
import type { QQBot } from '../bot';
import type { Logger } from '../logger';
import type { Router } from '../router';
import type { FunDigestSettings } from '../settings';
import type { Scene } from '../types';
import { buildGuideButtons, DEFAULT_GUIDE_TITLE, hash32, raceOfDay, shDay } from '../fun';
import { formatLocal } from '../timeutil';
import { guideImageUrl } from './guide';
import { withKeyboard } from '../messages';

export const FUN_DIGEST_DEFAULT_TIME = '12:00';
/**
 * 上次成功播报的时刻，存在 bot_settings 表里，重启不重复发。
 * 新值为 'YYYY-MM-DD HH:mm:ss'（东八区真实发送时刻）；兼容旧版纯日期 'YYYY-MM-DD'。
 */
export const FUN_DIGEST_LAST_KEY = 'fun_digest_last';

export interface DigestFeature {
  emoji: string;
  name: string;
  desc: string;
  command: string;
}

/** 每日推荐池：按日期轮换，保证一周不重样。 */
export const DIGEST_FEATURES: DigestFeature[] = [
  { emoji: '🏇', name: '赛马押注', desc: '每天 6 匹马换新赔率，押中冠军按赔率派积分', command: '/赛马 · /押注 马号 积分' },
  { emoji: '🎰', name: '幸运转盘', desc: '5 积分转一次，积分和群宠经验都有', command: '/转盘' },
  { emoji: '💣', name: '数字炸弹', desc: '全群接力的猜数字，猜中就 BOOM', command: '/数字炸弹 1 100' },
  { emoji: '🗳️', name: '群投票', desc: '今晚打不打本？一句话开一场投票', command: '/投票 标题|选项1|选项2' },
  { emoji: '🐾', name: '群宠物', desc: '全群一起养，喂到 8 级进化成传说', command: '/宠物 · /喂宠物' },
  { emoji: '💞', name: '结缘', desc: '双向好感合计 ≥30 就能结缘，秀出你们的羁绊', command: '/结缘 @群友' },
  { emoji: '🔮', name: '每日塔罗', desc: '22 张大牌，一天一张正/逆位解读', command: '/塔罗' },
  { emoji: '📊', name: '群周报', desc: '这周发了多少言、几点最爱聊、和谁最亲近', command: '/周报' },
  { emoji: '🏆', name: '成就徽章', desc: '14 个徽章，解锁还有积分拿', command: '/成就' },
  { emoji: '💗', name: '好感度', desc: '聊天签到都涨好感，等级不同 AI 语气也不同', command: '/好感度 · /好感榜' },
];

/** 最大公约数，用于挑一个与推荐池大小互素的步长。 */
function gcd(a: number, b: number): number {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a;
}

/** 按日期挑 `count` 个不重复的推荐（同一天固定，换天换一批）。 */
export function pickDigestFeatures(date: string, count = 3): DigestFeature[] {
  const total = DIGEST_FEATURES.length;
  const want = Math.max(1, Math.min(count, total));
  const seed = hash32(`fun-digest|${date}`);
  // 步长必须与 total 互素：否则只能访问 total/gcd(step,total) 个下标，
  // want 大于可达下标数时循环永不退出（2026-12-21 的 step=5、total=10 就踩了这个坑）。
  const span = Math.max(1, total - 1);
  let step = 1 + (seed % span);
  while (gcd(step, total) !== 1) step = (step % span) + 1;
  const picked: DigestFeature[] = [];
  const used = new Set<number>();
  let index = seed % total;
  // 互素步长保证能遍历全部下标，再用 total 次硬上限兜底，杜绝任何死循环。
  for (let tries = 0; tries < total && picked.length < want; tries += 1) {
    if (!used.has(index)) {
      used.add(index);
      picked.push(DIGEST_FEATURES[index]!);
    }
    index = (index + step) % total;
  }
  return picked;
}

export interface FunDigestMessage {
  markdown: string;
  plain: string;
}

/**
 * 生成某一天的播报：今日推荐 3 个 + 今日赛马 6 匹马 + 全部新玩法命令一览。
 * `imageUrl` 传了就在正文里带图（欢迎卡同款配图，媒体基址没配就省略）。
 */
export function buildFunDigest(date: string, imageUrl = ''): FunDigestMessage {
  const features = pickDigestFeatures(date);
  const race = raceOfDay(date);
  const shortDate = date.slice(5);
  const horses = race.horses.map((horse) => `${horse.emoji}${horse.name} ×${horse.odds}`).join(' · ');

  const lines: string[] = [
    `# 🎮 今日玩法速报 · ${shortDate}`,
    '',
    '新玩法上线啦，今天挑一款来玩？',
    '',
    '## ✨ 今日推荐',
  ];
  for (const feature of features) {
    lines.push(`- **${feature.emoji} ${feature.name}** —— ${feature.desc}`, `  - 发 \`${feature.command}\``);
  }
  lines.push(
    '',
    '## 🏇 今日赛马（20:00 开奖）',
    horses,
    '押 5~200 积分，押中冠军按赔率派奖，发 `/押注 马号 积分` 就能上车。',
    '',
    '## 🎁 新玩法一览',
    '- 📊 群周报 `/周报` · 🏆 成就 `/成就` · 🔮 塔罗 `/塔罗`',
    '- 🎰 转盘 `/转盘` · 💣 数字炸弹 `/数字炸弹` · 🗳️ 投票 `/投票 标题|选项1|选项2`',
    '- 🐾 群宠 `/宠物` `/喂宠物` · 💞 结缘 `/结缘 @群友` · 💗 好感 `/好感度` `/送好感 @群友`',
    '',
    '> 发 `/玩法` 看完整分类菜单 · 只 @ 我会弹欢迎卡 · 每天 0 点刷新赛马与塔罗',
  );
  if (imageUrl) lines.push('', `![${DEFAULT_GUIDE_TITLE} #640px #320px](${imageUrl})`);

  const plain = [
    `🎮 今日玩法速报 · ${shortDate}`,
    '新玩法上线啦，今天挑一款来玩？',
    '',
    '✨ 今日推荐',
    ...features.map((feature) => `· ${feature.emoji} ${feature.name} —— ${feature.desc}（${feature.command}）`),
    '',
    '🏇 今日赛马（20:00 开奖）',
    horses,
    '押 5~200 积分，押中冠军按赔率派奖：/押注 马号 积分',
    '',
    '🎁 新玩法：周报 /周报 · 成就 /成就 · 塔罗 /塔罗 · 转盘 /转盘 · 数字炸弹 /数字炸弹 · 投票 /投票 标题|选项1|选项2 · 群宠 /宠物 /喂宠物 · 结缘 /结缘 @群友 · 好感 /好感度 /送好感 @群友',
    '',
    '发 /玩法 看完整分类菜单；只 @ 我会弹欢迎卡。',
  ].join('\n');
  return { markdown: lines.join('\n'), plain };
}

/** 定时 / 立即发送播报：Markdown + 分类按钮，失败退纯文本 + 按钮，再失败只发文字。 */
export async function sendFunDigest(
  bot: QQBot,
  db: BotDatabase,
  scene: Scene,
  openid: string,
  now: Date = new Date(),
): Promise<'markdown' | 'plain'> {
  const date = shDay(now.getTime());
  const imageUrl = await guideImageUrl(db).catch(() => '');
  const digest = buildFunDigest(date, imageUrl);
  const buttons = buildGuideButtons();
  try {
    await bot.sendTo(scene, openid, withKeyboard(digest.markdown, buttons, { markdown: true }));
    return 'markdown';
  } catch {
    try {
      await bot.sendTo(scene, openid, withKeyboard(digest.plain, buttons));
      return 'plain';
    } catch {
      await bot.sendTo(scene, openid, { msg_type: 0, content: digest.plain });
      return 'plain';
    }
  }
}

function parseHHMM(spec: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(spec ?? '').trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export type FunDigestStatus = 'disabled' | 'no-groups' | 'bad-time' | 'waiting' | 'due' | 'sent';

export interface FunDigestState {
  status: FunDigestStatus;
  /** 给网页 / 命令显示的一句话 */
  label: string;
  date: string;
  lastDate: string;
  /** 下一次大概什么时候发（可读） */
  nextAt: string;
}

/** 把「当前时间 + 配置 + 上次发送日期」算成可读状态；scheduler 的 tick 与后台共用。 */
export function funDigestState(config: FunDigestSettings | undefined | null, lastDate: string, nowMs = Date.now()): FunDigestState {
  const date = shDay(nowMs);
  const last = String(lastDate ?? '').trim();
  const enabled = config?.enabled === true;
  const time = String(config?.time ?? FUN_DIGEST_DEFAULT_TIME);
  const groups = config?.groups ?? [];
  const target = parseHHMM(time);
  // 新值带时刻（'YYYY-MM-DD HH:mm:ss'），旧值只有日期（'YYYY-MM-DD'）：统一取前 10 位比日期。
  const lastDay = last.slice(0, 10);
  const base = { date, lastDate: last };

  if (!enabled) return { ...base, status: 'disabled', label: '未开启', nextAt: '—' };
  if (groups.length === 0) return { ...base, status: 'no-groups', label: '还没勾选要发送的群', nextAt: '—' };
  if (target === null) return { ...base, status: 'bad-time', label: '发送时间格式不对', nextAt: '—' };
  if (lastDay === date) {
    // 用真实发送时刻展示，别拿配置时间冒充（用户可能刚改过时间）。
    const sentAt = last.length >= 16 ? last.slice(11, 16) : time;
    return { ...base, status: 'sent', label: `今天 ${sentAt} 已发送`, nextAt: `明天 ${time}` };
  }

  const nowLocal = new Date(nowMs + 8 * 3600_000);
  const nowMin = nowLocal.getUTCHours() * 60 + nowLocal.getUTCMinutes();
  if (nowMin >= target) return { ...base, status: 'due', label: `已到 ${time}，马上发送`, nextAt: '片刻后' };
  const wait = target - nowMin;
  const hours = Math.floor(wait / 60);
  const mins = wait % 60;
  const remain = hours ? `${hours} 小时 ${mins} 分` : `${mins} 分`;
  return { ...base, status: 'waiting', label: `今天 ${time} 发送（还有 ${remain}）`, nextAt: `今天 ${time}` };
}

let digestRunning = false;

/**
 * Scheduler tick 调用：到点且今天还没发 → 给每个勾选的群发一条播报。
 * 全部发完后再记「今天已发」（且至少成功一条才记），避免发送失败却占位、当天不补发；
 * 并发由 digestRunning 挡住，不会重发。返回成功发送的群数。
 */
export async function runFunDigestTick(
  bot: QQBot,
  db: BotDatabase,
  log?: Logger,
  nowMs = Date.now(),
): Promise<number> {
  if (digestRunning) return 0;
  digestRunning = true;
  try {
    const config = bot.settings && typeof bot.settings.get === 'function' ? bot.settings.get().funDigest : undefined;
    if (!config) return 0;
    const row = typeof db.getSetting === 'function' ? await db.getSetting(FUN_DIGEST_LAST_KEY).catch(() => null) : null;
    const state = funDigestState(config, row?.value ?? '', nowMs);
    if (state.status !== 'due') return 0;
    let sent = 0;
    for (const group of config.groups) {
      try {
        await sendFunDigest(bot, db, 'group', group, new Date(nowMs));
        sent += 1;
      } catch (error) {
        log?.warn('玩法播报发送失败', { group, error: String(error) });
      }
    }
    // 只有真发出去至少一条才记「今天已发」：全失败就留空，下个 tick 会重试，
    // 避免"显示已发送、群里却啥也没收到"还当天不再补发。写真实发送时刻，便于展示核对。
    if (sent > 0) {
      await db.saveSetting(FUN_DIGEST_LAST_KEY, formatLocal(nowMs, true)).catch(() => '');
    } else {
      log?.warn('每日玩法播报全部发送失败，今天尚未记为已发，下个 tick 会重试', { date: state.date, groups: config.groups.length });
    }
    log?.info('每日玩法播报扫描完成', { date: state.date, groups: config.groups.length, sent });
    return sent;
  } catch (error) {
    log?.warn('每日玩法播报扫描失败', { error: String(error) });
    return 0;
  } finally {
    digestRunning = false;
  }
}

/** 群名（拿不到就显示短 OpenID）：命令与后台共用。 */
async function groupNamesOf(db: BotDatabase): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    if (typeof (db as any).getGroups !== 'function') return map;
    for (const group of await db.getGroups()) {
      const name = String(group.name ?? '').trim() || (group.groupCode ? `群 ${group.groupCode}` : `群 ${group.groupOpenid.slice(0, 8)}…`);
      map.set(group.groupOpenid, name);
    }
  } catch { /* 只是显示用，查不到不影响 */ }
  return map;
}

export function registerFunPushCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '玩法播报',
    aliases: ['玩法日报', '每日玩法'],
    description: '每日玩法播报（管理员）：/玩法播报 开 [HH:MM] · 关 · 现在 · 重置 · 状态；网页后台可勾选发到哪些群',
    adminOnly: true,
    cooldownMs: 1000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const settings = bot.settings;
      if (!settings || typeof settings.get !== 'function') return '当前环境不支持修改播报配置，去网页后台改吧～';
      const current = settings.get().funDigest;
      const arg = rawArgs.trim();
      const [head, ...rest] = arg.split(/\s+/).filter(Boolean);
      const action = (head ?? '').toLowerCase();
      const isOpen = action === '开' || action === 'on' || action === '开启';
      const isClose = action === '关' || action === 'off' || action === '关闭';
      const isNow = action === '现在' || action === '发' || action === 'now' || action === 'send';
      const isReset = action === '重置' || action === 'reset' || action === '重发';
      const timeOnly = /^\d{1,2}:\d{2}$/.test(action);
      const usage = [
        '用法（都是管理员）：',
        `/玩法播报 开 [HH:MM]  把本群加入播报名单并开启（默认 ${FUN_DIGEST_DEFAULT_TIME}）`,
        '/玩法播报 关          把本群从播报名单里去掉',
        '/玩法播报 现在        立刻给本群发一条今日玩法速报',
        '/玩法播报 重置        清除"今天已发"记录，让到点的定时播报重新发一次',
        '/玩法播报             看当前状态',
        '发到哪些群、发到几点，也可以在网页后台「群玩法 → 趣味玩法 → 每日玩法播报」勾选。',
      ].join('\n');

      if (isOpen || timeOnly) {
        if (ctx.scene !== 'group') return '玩法播报只能发到群里，请在要播报的群里发这条命令～';
        const spec = timeOnly ? action : (rest[0] ?? current.time ?? FUN_DIGEST_DEFAULT_TIME);
        if (parseHHMM(spec) === null) return '时间格式不对，例如 /玩法播报 开 12:00';
        const groups = [...new Set([...current.groups, ctx.targetOpenid])];
        const result = await settings.update({ funDigest: { enabled: true, time: spec, groups } }, `群命令 /玩法播报（${ctx.authorName || ctx.userOpenid}）`);
        if (!result.ok) return result.errors.join('；');
        const time = result.value.funDigest.time;
        const names = await groupNamesOf(db);
        return `已开启每日玩法播报：每天 ${time} 发到 ${groups.length} 个群（${groups.map((id) => names.get(id) ?? `群 ${id.slice(0, 8)}…`).join('、')}）。\n发 /玩法播报 现在 可立即发一条，/玩法播报 关 把本群移出名单。`;
      }

      if (isClose) {
        if (ctx.scene !== 'group') return '请在要移出的那个群里发 /玩法播报 关';
        if (!current.groups.includes(ctx.targetOpenid)) return '本群不在每日玩法播报名单里';
        const groups = current.groups.filter((id) => id !== ctx.targetOpenid);
        const result = await settings.update({ funDigest: { groups, enabled: groups.length > 0 && current.enabled } }, `群命令 /玩法播报（${ctx.authorName || ctx.userOpenid}）`);
        if (!result.ok) return result.errors.join('；');
        return groups.length
          ? `已把本群移出播报名单，还剩 ${groups.length} 个群会收到。`
          : '已把本群移出播报名单，现在没有群在收玩法播报了（播报已自动关闭）。';
      }

      if (isNow) {
        if (ctx.scene !== 'group') return '玩法播报只能发到群里';
        await sendFunDigest(bot, db, ctx.scene, ctx.targetOpenid);
        return '已发送今日玩法速报 ✅';
      }

      if (isReset) {
        if (typeof db.saveSetting !== 'function') return '当前环境不支持重置';
        await db.saveSetting(FUN_DIGEST_LAST_KEY, '').catch(() => '');
        return '已清除今天的发送记录。到点后（或当前已过发送时间，下个 30 秒扫描）会重新发一条；也可发 /玩法播报 现在 立刻补发。';
      }

      if (!arg) {
        const row = typeof db.getSetting === 'function' ? await db.getSetting(FUN_DIGEST_LAST_KEY).catch(() => null) : null;
        const state = funDigestState(current, row?.value ?? '');
        const names = await groupNamesOf(db);
        const list = current.groups.length
          ? current.groups.map((id) => names.get(id) ?? `群 ${id.slice(0, 8)}…`).join('、')
          : '（还没选群）';
        return [
          `📣 每日玩法播报：${state.label}`,
          `时间：每天 ${current.time} · 发到 ${current.groups.length} 个群：${list}`,
          `本群：${current.groups.includes(ctx.targetOpenid) ? '在名单里' : '不在名单里'}`,
          '',
          usage,
        ].join('\n');
      }

      return usage;
    },
  });
}