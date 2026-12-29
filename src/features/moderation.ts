import type { Router } from '../router';
import type { BotDatabase, ModSettingRow } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import { asObj, type MessageContext } from '../types';
import type { QQBot } from '../bot';
import { clampMuteSeconds, formatDateTime, MAX_MUTE_SECONDS, MIN_MUTE_SECONDS } from './mute';
import { displayMember, resolveMemberTarget } from '../target';
import { normalizeText } from '../text';
import { formatAnnouncement, formatGroupState, formatUserInfo } from '../official';
import { formatFloodTier, matchFloodTier, type FloodTier } from '../floodTiers';

const DEFAULT_SETTING: Omit<ModSettingRow, 'groupOpenid' | 'updatedAt'> = {
  enabled: true, rateLimit: 20, repeatLimit: 5, action: 'warn', muteSeconds: 60, blacklistJson: '[]',
};

const settingsCache = new Map<string, { until: number; value: ModSettingRow }>();

export function invalidateModCache(groupOpenid?: string): void {
  if (groupOpenid) settingsCache.delete(groupOpenid);
  else settingsCache.clear();
}

function defaultSetting(groupOpenid: string): ModSettingRow {
  return { ...DEFAULT_SETTING, groupOpenid, updatedAt: '' };
}

async function loadSetting(db: BotDatabase, groupOpenid: string): Promise<ModSettingRow> {
  const cached = settingsCache.get(groupOpenid);
  if (cached && cached.until > Date.now()) return cached.value;
  const value = await db.getModSetting(groupOpenid);
  settingsCache.set(groupOpenid, { until: Date.now() + 15_000, value });
  return value;
}

function parseBlacklist(json: string): string[] {
  try {
    const value = JSON.parse(json);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && Boolean(item)) : [];
  } catch {
    return [];
  }
}

/** 防刷屏插件：频率 / 连续重复 / 触发关键词 / 黑名单。官方不允许撤回他人消息，动作只有 warn / silent / mute。 */
export function createModerationPlugin(db: BotDatabase, logger: Logger): Plugin {
  const rateBuckets = new Map<string, number[]>();
  const repeats = new Map<string, { text: string; count: number; last: number }>();

  return {
    name: 'moderation',
    async onMessage(ctx: MessageContext, bot) {
      if (ctx.scene !== 'group' || ctx.isBot || !ctx.userOpenid) return false;
      // 命令不算刷屏（含「@机器人 /签到」这种前面带 @ 的写法）
      const prefix = bot.config.commandPrefix;
      if (prefix && normalizeText(ctx.content).startsWith(prefix)) return false;
      try {
        const setting = await loadSetting(db, ctx.targetOpenid);
        if (!setting.enabled) return false;

        const now = Date.now();
        const userKey = `${ctx.targetOpenid}:${ctx.userOpenid}`;
        const muteRule = bot.settings?.get?.().repeat;
        const ruleOn = muteRule?.enabled === true;
        const tiers: FloodTier[] = ruleOn ? (muteRule?.floodTiers ?? []) : [];
        const maxWindowMs = Math.max(60_000, ...tiers.map((tier) => tier.minutes * 60_000));
        // 记录最近一个最大窗口内的消息时间，分段规则按各自窗口再过滤
        const times = (rateBuckets.get(userKey) ?? []).filter((time) => now - time < maxWindowMs);
        times.push(now);
        rateBuckets.set(userKey, times);
        const oneMinCount = times.reduce((sum, time) => sum + (now - time < 60_000 ? 1 : 0), 0);
        const floodTier = matchFloodTier(times, tiers, now);

        const repeatKey = userKey;
        const previous = repeats.get(repeatKey);
        const repeat = previous && previous.text === ctx.content && now - previous.last < 30_000
          ? { text: ctx.content, count: previous.count + 1, last: now }
          : { text: ctx.content, count: 1, last: now };
        repeats.set(repeatKey, repeat);

        // 连续重复 / 分段刷屏 / 触发关键词：全局参数优先，直接禁言，不受本群 warn/silent 设置影响。
        const repeatHit = ruleOn && repeat.count >= muteRule.repeatCount;
        const keywordHit = ruleOn
          ? (muteRule.keywords ?? []).find((word) => ctx.content.toLowerCase().includes(word.toLowerCase()))
          : undefined;
        const repeatWarn = repeat.count > setting.repeatLimit;

        const reasons: string[] = [];
        if (oneMinCount > setting.rateLimit) reasons.push(`1 分钟发 ${oneMinCount} 条`);
        if (floodTier) reasons.push(`分段刷屏：${formatFloodTier(floodTier)}`);
        if (repeatHit || repeatWarn) reasons.push(`连续重复 ${repeat.count} 次`);
        if (keywordHit) reasons.push(`触发关键词「${keywordHit}」`);
        const hit = parseBlacklist(setting.blacklistJson).find((word) => ctx.content.includes(word));
        if (hit) reasons.push(`黑名单词「${hit}」`);
        if (reasons.length === 0) return false;
        const forcedMute = repeatHit || Boolean(keywordHit) || Boolean(floodTier);

        // 处罚后重新计数，禁言失败时也不会连着几条都命中
        if (forcedMute) {
          repeats.delete(repeatKey);
          rateBuckets.delete(userKey);
        }

        const reason = reasons.join('；');
        const muted = setting.action === 'mute' || forcedMute;
        void db.insertViolation({
          groupOpenid: ctx.targetOpenid, userOpenid: ctx.userOpenid, reason,
          action: muted ? 'mute' : setting.action,
        }).catch(() => {});

        if (muted) {
          const seconds = clampMuteSeconds(
            floodTier ? floodTier.muteSeconds
              : forcedMute ? (muteRule?.muteSeconds ?? setting.muteSeconds) : setting.muteSeconds,
          );
          const expireMs = now + seconds * 1000;
          const expire = new Date(expireMs).toISOString();
          await bot.api.setGroupMemberMute(ctx.targetOpenid, [{
            op: 'add', member_openid: ctx.userOpenid, mute_expire_at: expire,
          }]);
          // 自动禁言也写审计，/禁言列表 和网页后台才看得到
          await db.insertMute({
            groupOpenid: ctx.targetOpenid,
            memberOpenid: ctx.userOpenid,
            memberName: ctx.authorName,
            action: 'mute',
            seconds,
            reason: `防刷屏：${reason}`.slice(0, 100),
            operatorOpenid: 'system',
            operatorName: '防刷屏',
            expireAt: formatDateTime(expireMs),
          }).catch(() => {});
          await bot.reply(ctx, `${ctx.authorName} 触发防刷屏（${reason}），禁言 ${seconds} 秒。`);
          return true;
        }
        if (setting.action === 'warn') {
          await bot.reply(ctx, `${ctx.authorName} 慢一点咕～（${reason}）`);
          return false;
        }
        // silent：只记违规，不给提示也不阻断后续命令
        logger.info('防刷屏静默拦截', { group: ctx.targetOpenid, user: ctx.userOpenid, reason });
        return false;
      } catch (error) {
        logger.warn('防刷屏处理失败', { error: String(error) });
        return false;
      }
    },
  };
}

function requireGroup(ctx: MessageContext): string {
  return ctx.scene === 'group' ? ctx.targetOpenid : '';
}

export function registerModerationCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '防刷',
    aliases: ['antispam'],
    description: '管理员：/防刷 开|关 [频率] [重复] [warn|silent|mute] [禁言秒]',
    adminOnly: true,
    handler: async ({ ctx, rawArgs }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const current = await db.getModSetting(groupOpenid);
      const parts = rawArgs.trim().split(/\s+/).filter(Boolean);
      const setting: ModSettingRow = { ...current };
      if (parts.length > 0) {
        if (parts[0] === '开') setting.enabled = true;
        else if (parts[0] === '关') setting.enabled = false;
        else if (!['开', '关'].includes(parts[0]!)) return '用法: /防刷 开|关 [频率] [重复] [warn|silent|mute] [禁言秒]';
      }
      if (parts[1] !== undefined) {
        const value = Number(parts[1]);
        if (!Number.isInteger(value) || value < 1 || value > 200) return '频率要在 1-200 之间';
        setting.rateLimit = value;
      }
      if (parts[2] !== undefined) {
        const value = Number(parts[2]);
        if (!Number.isInteger(value) || value < 1 || value > 50) return '重复次数要在 1-50 之间';
        setting.repeatLimit = value;
      }
      if (parts[3] !== undefined) {
        if (!['warn', 'silent', 'mute'].includes(parts[3]!)) return '动作只能是 warn / silent / mute';
        setting.action = parts[3] as ModSettingRow['action'];
      }
      if (parts[4] !== undefined) {
        const value = Number(parts[4]);
        if (!Number.isInteger(value) || value < MIN_MUTE_SECONDS || value > MAX_MUTE_SECONDS) {
          return `禁言秒数要在 ${MIN_MUTE_SECONDS} ~ ${MAX_MUTE_SECONDS} 秒之间（最长 30 天，QQ 官方上限）`;
        }
        setting.muteSeconds = value;
      }
      await db.setModSetting(setting);
      invalidateModCache(groupOpenid);
      return `防刷已${setting.enabled ? '开启' : '关闭'}：${setting.rateLimit} 条/分钟，重复 ${setting.repeatLimit} 次，动作 ${setting.action}`;
    },
  });

  router.register({
    name: '黑名单',
    description: '管理员：/黑名单 加|删|列表 [词]',
    adminOnly: true,
    handler: async ({ ctx, rawArgs }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const setting = await db.getModSetting(groupOpenid);
      const [action, ...rest] = rawArgs.trim().split(/\s+/);
      const word = rest.join(' ').trim();
      const list = parseBlacklist(setting.blacklistJson);
      if (action === '列表') return list.length ? `黑名单：${list.join('、')}` : '黑名单为空';
      if (action !== '加' && action !== '删') return '用法: /黑名单 加|删|列表 [词]';
      if (!word) return '词不能为空';
      const next = action === '加' ? [...new Set([...list, word])] : list.filter((item) => item !== word);
      await db.setModSetting({ ...setting, blacklistJson: JSON.stringify(next) });
      invalidateModCache(groupOpenid);
      return action === '加' ? `已加入黑名单：${word}` : `已移出黑名单：${word}`;
    },
  });

  router.register({
    name: '违规记录',
    aliases: ['violations'],
    description: '管理员：查看本群防刷屏违规记录',
    adminOnly: true,
    handler: async ({ ctx }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const rows = await db.getViolations(groupOpenid, 20);
      if (rows.length === 0) return '本群还没有违规记录';
      return rows.map((row) => `#${row.id} ${row.userOpenid.slice(0, 8)}… ${row.reason} → ${row.action}`).join('\n');
    },
  });

  router.register({
    name: '群信息',
    description: '管理员：查看本群资料与机器人状态（含群主、管理员权限）',
    adminOnly: true,
    handler: async ({ ctx, bot }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      try {
        const [info, state] = await Promise.all([
          bot.api.getGroupInfo(groupOpenid),
          bot.api.getGroupBotState(groupOpenid),
        ]);
        return formatGroupState(info, state);
      } catch (error) {
        return `查询失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  // 20261211 官方新增：查询群公告列表（公告 + 入群须知，游标分页，需白名单机器人）
  router.register({
    name: '群公告',
    aliases: ['公告列表'],
    description: '管理员：/群公告 [数量] 查看群公告与入群须知',
    adminOnly: true,
    handler: async ({ ctx, bot, args }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const limit = Math.min(50, Math.max(1, Number(args[0] ?? 10) || 10));
      try {
        const data = await bot.api.getGroupAnnounces(groupOpenid, undefined, limit);
        const list = Array.isArray(data.announces) ? data.announces : [];
        if (list.length === 0) return '本群没有公告或入群须知';
        const lines = list.map((item: unknown, index: number) => formatAnnouncement(asObj(item), index));
        if (data.next_cursor) lines.push('还有更多，可用网页后台翻页查看');
        return lines.join('\n');
      } catch (error) {
        return `拉取失败: ${error instanceof Error ? error.message : String(error)}（官方错误码 11253 表示需平台白名单）`;
      }
    },
  });

  // 20261116 官方新增：获取用户基本信息
  router.register({
    name: '我的资料',
    aliases: ['用户资料', 'whoami'],
    description: '/我的资料 [openid] 查官方用户资料（昵称 / 头像 / 主动推送开关）',
    handler: async ({ ctx, bot, args }) => {
      const openid = String(args[0] ?? ctx.userOpenid ?? '').trim();
      if (!openid) return '用法: /我的资料 [openid]，不填就查你自己';
      try {
        const info = await bot.api.getUserInfo(openid);
        const avatar = String(info.avatar ?? '').trim();
        if (avatar) {
          await bot.db.setMemberAvatar(openid, avatar).catch(() => {});
          return `![头像 #100px #100px](${avatar})\n${formatUserInfo(info)}`;
        }
        return formatUserInfo(info);
      } catch (error) {
        return `查询失败: ${error instanceof Error ? error.message : String(error)}（官方错误码 40184001 = 无好友关系）`;
      }
    },
  });

  router.register({
    name: '头像',
    aliases: ['刷新头像', 'avatar'],
    description: '/头像 [openid] 刷新并查看自己的头像（需与机器人有好友关系）',
    handler: async ({ ctx, bot, args }) => {
      const openid = String(args[0] ?? ctx.userOpenid ?? '').trim();
      if (!openid) return '用法: /头像 [openid]';
      try {
        const info = await bot.api.getUserInfo(openid);
        const avatar = String(info.avatar ?? '').trim();
        if (!avatar) return '官方没有返回头像，可能还没设置或暂无好友关系';
        const saved = await bot.db.setMemberAvatar(openid, avatar).catch(() => false);
        return `![头像 #100px #100px](${avatar})\n已刷新头像${saved ? '并更新群友档案' : ''}：${avatar}`;
      } catch (error) {
        return `头像获取失败: ${error instanceof Error ? error.message : String(error)}（40184001 = 需先与机器人成为好友）`;
      }
    },
  });

  router.register({
    name: '入群申请',
    aliases: ['申请列表'],
    description: '管理员：拉取待审批的入群申请',
    adminOnly: true,
    handler: async ({ ctx, bot }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      try {
        const data = await bot.api.getGroupJoinRequests(groupOpenid, undefined, 20);
        const list = data.list ?? data.requests ?? [];
        if (!Array.isArray(list) || list.length === 0) return '没有待审批的申请';
        return [
          ...list.map((raw: unknown, index: number) => {
            const item = asObj(raw);
            const who = item.username || item.nickname || `第 ${index + 1} 位`;
            const rid = item.join_request_id ? `（申请ID ${item.join_request_id}）` : '';
            const at = item.apply_at ? ` · ${item.apply_at}` : '';
            return `${index + 1}. ${who}${rid}${at}`;
          }),
          '审批：/审批 @他 approve  或  /审批 昵称 decline',
        ].join('\n');
      } catch (error) {
        return `拉取失败: ${error instanceof Error ? error.message : String(error)}（机器人需是群管理员）`;
      }
    },
  });

  router.register({
    name: '审批',
    description: '管理员：/审批 @群友 approve|decline [申请ID]，也认昵称或 OpenID',
    adminOnly: true,
    handler: async ({ ctx, bot, args }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const [memberToken, op, joinRequestId] = args;
      if (!memberToken || (op !== 'approve' && op !== 'decline')) {
        return '用法: /审批 @群友 approve|decline [申请ID]（也支持昵称或 OpenID）';
      }
      const target = await resolveMemberTarget(ctx, db, memberToken, { action: '审批' });
      if (target.error || !target.openid) {
        return target.error ?? '要审批谁？用 @他，或直接写昵称';
      }
      const who = displayMember(target.name, target.openid);
      try {
        await bot.api.approveGroupJoinRequest(groupOpenid, target.openid, {
          op, ...(joinRequestId ? { join_request_id: joinRequestId } : {}),
        });
        return `已${op === 'approve' ? '通过' : '拒绝'} ${who} 的申请`;
      } catch (error) {
        return `审批失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '群成员',
    description: '管理员：/群成员 [数量] 拉取群成员列表',
    adminOnly: true,
    handler: async ({ ctx, bot, args }) => {
      const groupOpenid = requireGroup(ctx);
      if (!groupOpenid) return '这条命令只能在群里用';
      const limit = Math.min(100, Math.max(1, Number(args[0] ?? 20) || 20));
      try {
        const data = await bot.api.getGroupMembers(groupOpenid);
        const list = data.members ?? data.list ?? [];
        if (!Array.isArray(list)) return `接口返回异常: ${JSON.stringify(data).slice(0, 200)}`;
        const rows = list.slice(0, limit).map((raw: unknown) => {
          const item = asObj(raw);
          return `${item.username || item.nickname || '（未设置昵称）'}`;
        });
        if (rows.length === 0) return '没有成员数据';
        return ['群成员（要用到成员的命令可以直接 @他 或写昵称）：',
          ...rows.map((name, index) => `${index + 1}. ${name}`)].join('\n');
      } catch (error) {
        return `拉取失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });
}
