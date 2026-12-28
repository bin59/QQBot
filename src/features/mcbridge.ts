/**
 * 自研群服互通插件：把 MCQQBotBridge 插件上报的游戏事件转发到对应 QQ 群，
 * 并把 QQ 群聊天发进游戏；群里的「绑定 #验证码」直接复用机器人自己的
 * bot_mc_bindings 完成绑定（不会改动玩家的 MC 账号或 UUID）。
 *
 * 每台服务器的文案模板、屏蔽词、转发冷却、绑定关键词都在 `RuntimeSettings.mcBridge.servers`
 * （网页后台「服务器 → 群服互通」可改），本文件负责按配置拼文本 / 过滤。
 */
import type { QQBot } from '../bot';
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import { DEFAULT_BRIDGE_TEMPLATES, type McBridgeServerConfig } from '../settings';
import type { MessageContext } from '../types';
import { DEFAULT_LOGIN_CODE_MINUTES, type BridgeGameEvent, type McBridgeHub } from '../mcbridgehub';

/** 模板占位符替换：`{name}` → vars.name；不认识的占位符原样保留。 */
export function fillBridgeTemplate(template: string, vars: Record<string, string>): string {
  return String(template ?? '').replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key] ?? '') : whole));
}

/** 文本里是否包含任意一个屏蔽词（不分大小写）；词表空 = 不拦。 */
export function hitsBlockWords(text: string, words?: string[]): boolean {
  if (!Array.isArray(words) || words.length === 0) return false;
  const lower = String(text ?? '').toLowerCase();
  return words.some((word) => {
    const item = String(word ?? '').trim().toLowerCase();
    return item.length > 0 && lower.includes(item);
  });
}

/** 从群消息里解析「绑定 #123456」（允许全角＃、多余空格、可选 / 前缀与 @ 段）；关键词可配。 */
export function parseBindCodeMessage(content: string, keyword = '绑定'): string | null {
  const text = String(content ?? '')
    .replace(/<@!?[^>]*>/g, ' ')
    .replace(/＃/g, '#')
    .trim();
  const kw = String(keyword || '绑定').trim() || '绑定';
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = text.match(new RegExp(`^\\/?${escaped}\\s*#?\\s*([A-Za-z0-9]{4,12})$`));
  return match ? match[1]! : null;
}

/**
 * 从群消息里解析绑定目标：验证码或游戏名，如「绑定 #123456」「绑定 Steve」「/绑定 Merry_1」。
 * 关键词后可省略空格（绑定Steve），但目标只能是单个词，后面接句子不算。
 */
export function parseBindTarget(content: string, keyword = '绑定'): string | null {
  const text = String(content ?? '')
    .replace(/<@!?[^>]*>/g, ' ')
    .replace(/＃/g, '#')
    .replace(/　/g, ' ')
    .trim();
  const kw = String(keyword || '绑定').trim() || '绑定';
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = text.match(new RegExp(`^\\/?${escaped}\\s*#?\\s*([A-Za-z0-9_.#]{2,20})$`));
  if (!match) return null;
  return match[1]!.replace(/^#/, '');
}

function platformLabel(platform: 'java' | 'bedrock'): string {
  return platform === 'java' ? 'Java' : '基岩';
}

/** 是否是这台服务器的游戏管理员（群内可执行任意 MC 指令）。 */
export function isMcAdmin(cfg: Pick<McBridgeServerConfig, 'mcAdmins'>, openid: string, memberOpenid?: string): boolean {
  const admins = cfg.mcAdmins ?? [];
  if (admins.length === 0) return false;
  return admins.includes(openid) || (!!memberOpenid && admins.includes(memberOpenid));
}

/** 普通群友可用指令白名单：首词命中（或整条以白名单项开头，支持 "time query" 这类多词项）就放行。 */
export function isMcPublicCommand(publicCommands: string[] | undefined, raw: string): boolean {
  const allowed = publicCommands ?? [];
  if (allowed.length === 0) return false;
  const norm = String(raw ?? '').trim().replace(/^\//, '').replace(/\s+/g, ' ').toLowerCase();
  if (!norm) return false;
  return allowed.some((item) => {
    const key = String(item ?? '').trim().replace(/^\//, '').replace(/\s+/g, ' ').toLowerCase();
    return !!key && (norm === key || norm.startsWith(key + ' '));
  });
}

/**
 * 解析群内 MC 指令：消息（先去掉开头 @机器人 段）以 prefix 开头就返回去掉前缀后的内容（可能为空），否则 null。
 */
export function parseGroupMcCommand(content: string, prefix: string): string | null {
  const text = String(content ?? '').replace(/^(?:\s*<@!?[^>]*>\s*)+/, '').trim();
  const p = String(prefix ?? '').trim() || '!';
  if (!text.startsWith(p)) return null;
  return text.slice(p.length).trim();
}

export type GroupMcResolution =
  | { ok: true; command: string; label: string; permission: 'all' | 'admin'; raw: boolean }
  | { ok: false; error: string };

/**
 * 群内发送的 MC 指令怎么执行：
 *   1. 命中自定义指令 → 按该指令配置的权限（all / admin）放行，支持 {args} 占位剩余参数；
 *   2. 命中「普通群友可用指令」白名单（默认 list、help）→ 所有群友都可直接执行，权限交给 MC 服务器自己校验；
 *   3. 命中白名单以外：游戏管理员 → 把后面整段当 MC 指令直接执行；普通群友 → 拒绝并提示可用指令。
 */
export function resolveGroupMcCommand(
  cfg: Pick<McBridgeServerConfig, 'mcCommands' | 'mcCommandPrefix'> & { mcPublicCommands?: string[] },
  rest: string,
  admin: boolean,
): GroupMcResolution {
  const prefix = cfg.mcCommandPrefix || '!';
  const raw = String(rest ?? '').trim();
  if (!raw) {
    return { ok: false, error: `用法：${prefix}指令（如 ${prefix}list）；普通群友可发普通群友可用指令与「普通权限」自定义指令，游戏管理员可发任意 MC 指令。` };
  }
  const parts = raw.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const name = parts?.[1] ?? raw;
  const args = (parts?.[2] ?? '').trim();
  const custom = (cfg.mcCommands ?? []).find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (custom) {
    if (custom.permission === 'admin' && !admin) {
      return { ok: false, error: `自定义指令「${custom.name}」仅游戏管理员可用。` };
    }
    const command = custom.command.replace(/\{args\}/g, args).trim().replace(/^\//, '');
    if (!command) return { ok: false, error: `自定义指令「${custom.name}」还没填执行内容，请管理员到后台补全。` };
    return { ok: true, command, label: custom.name, permission: custom.permission, raw: false };
  }
  if (isMcPublicCommand(cfg.mcPublicCommands, raw)) {
    return { ok: true, command: raw.replace(/^\//, ''), label: name, permission: 'all', raw: true };
  }
  if (admin) {
    return { ok: true, command: raw.replace(/^\//, ''), label: name, permission: 'admin', raw: true };
  }
  const usable = [
    ...(cfg.mcPublicCommands ?? []).map((item) => `${prefix}${item}`),
    ...(cfg.mcCommands ?? []).filter((item) => item.permission !== 'admin').map((item) => `${prefix}${item.name}`),
  ];
  return {
    ok: false,
    error: usable.length
      ? `没有自定义指令「${name}」，普通群友可用：${usable.join('、')}。`
      : `没有自定义指令「${name}」，当前没有对普通群友开放的指令，只有游戏管理员可以直接执行 MC 指令。`,
  };
}

/**
 * 绑定时把角色记到哪个平台（服务器勾了多个平台时自动认）：
 *   1. 这个角色名在某个平台已有绑定（同一个人重绑）→ 沿用那个平台；
 *   2. 角色名以 `.` 开头（Floodgate / Geyser 的基岩前缀）→ 基岩；否则 Java（如果这台的平台列表里允许）；
 *   3. 都不符合 → 用列表里第一个。
 */
export function pickBindPlatform(
  platforms: Array<'java' | 'bedrock'> | undefined,
  playerName: string,
  existing: Array<'java' | 'bedrock'> = [],
): 'java' | 'bedrock' {
  const allow: Array<'java' | 'bedrock'> = platforms && platforms.length ? platforms : ['java'];
  for (const item of existing) if (allow.includes(item)) return item;
  const guess: 'java' | 'bedrock' = String(playerName ?? '').startsWith('.') ? 'bedrock' : 'java';
  if (allow.includes(guess)) return guess;
  return allow[0]!;
}

/** 把游戏事件格式化成发到 QQ 群的文本；返回 null 表示该事件不转发（开关关了 / 命中屏蔽词）。 */
export function formatBridgeEvent(cfg: McBridgeServerConfig, event: BridgeGameEvent): string | null {
  if (cfg.enabled === false) return null;
  const server = cfg.name;
  if (event.kind === 'chat') {
    if (!cfg.relayGameToQQ) return null;
    if (hitsBlockWords(event.message, cfg.gameBlockWords)) return null;
    return fillBridgeTemplate(cfg.relayGameFormat || DEFAULT_BRIDGE_TEMPLATES.relayGameFormat, {
      server, player: event.player, message: event.message,
    }).slice(0, 2000);
  }
  if (event.kind === 'join') {
    if (!cfg.relayJoinLeave) return null;
    return fillBridgeTemplate(cfg.joinFormat || DEFAULT_BRIDGE_TEMPLATES.joinFormat, {
      server, player: event.player,
    }).slice(0, 2000);
  }
  if (event.kind === 'leave') {
    if (!cfg.relayJoinLeave) return null;
    return fillBridgeTemplate(cfg.leaveFormat || DEFAULT_BRIDGE_TEMPLATES.leaveFormat, {
      server, player: event.player,
    }).slice(0, 2000);
  }
  if (event.kind === 'death') {
    if (!cfg.relayDeath) return null;
    const message = String(event.message ?? '').trim() || `${event.player} 死了`;
    if (hitsBlockWords(message, cfg.gameBlockWords)) return null;
    return fillBridgeTemplate(cfg.deathFormat || DEFAULT_BRIDGE_TEMPLATES.deathFormat, {
      server, player: event.player, killer: event.killer ?? '', message,
    }).slice(0, 2000);
  }
  return null;
}

export function createMcBridgePlugin(hub: McBridgeHub, db: BotDatabase, logger: Logger): Plugin {
  let botRef: QQBot | null = null;
  /** QQ→游戏 的转发冷却：`${serverId}:${openid}` → 上次转进游戏的时间 */
  const qqCooldown = new Map<string, number>();

  function configs(): McBridgeServerConfig[] {
    return botRef?.settings.get().mcBridge?.servers ?? [];
  }

  function handleEvent(event: BridgeGameEvent): void {
    const bot = botRef;
    if (!bot) return;
    const cfg = configs().find((item) => item.id === event.serverId);
    if (!cfg) return;
    const text = formatBridgeEvent(cfg, event);
    if (!text) return;
    void bot.sendTo('group', cfg.groupOpenid, { msg_type: 0, content: text.slice(0, 2000) })
      .then(() => {
        // 自己转发的服务器消息也记进消息记录（服务器分类卡片）；写库失败不影响发送
        try {
          if (typeof db.insertServerMessage === 'function') {
            void db.insertServerMessage({
              serverId: cfg.id, serverName: cfg.name, groupOpenid: cfg.groupOpenid, content: text.slice(0, 2000),
            }).catch((error: unknown) => {
              logger.warn('群服互通：服务器消息入库失败', { server: cfg.id, error: String(error) });
            });
          }
        } catch (error) {
          logger.warn('群服互通：服务器消息入库失败', { server: cfg.id, error: String(error) });
        }
      })
      .catch((error: unknown) => {
        logger.warn('群服互通：群消息发送失败', { server: cfg.id, error: String(error) });
      });
  }

  /** 群里的 MC 指令（前缀开头）：发给同群所有前缀匹配的服务器，按各台的游戏管理员 / 普通群友可用指令 / 自定义指令权限执行，结果汇总回群。 */
  async function handleGroupMcCommand(ctx: MessageContext, bot: QQBot, mapped: McBridgeServerConfig[]): Promise<boolean> {
    const enabled = mapped.filter((item) => item.mcCommandsEnabled !== false);
    if (enabled.length === 0) return false;
    const hits: Array<{ cfg: McBridgeServerConfig; rest: string; prefix: string }> = [];
    for (const cfg of enabled) {
      const prefix = cfg.mcCommandPrefix || '!';
      const rest = parseGroupMcCommand(ctx.content, prefix);
      if (rest !== null) hits.push({ cfg, rest, prefix });
    }
    if (hits.length === 0) return false;
    const runnable = hits.filter((hit) => hit.rest !== '');
    if (runnable.length === 0) {
      const { cfg, prefix } = hits[0]!;
      await bot.reply(ctx, `【${cfg.name}】用法：${prefix}指令（如 ${prefix}list）；普通群友可发普通群友可用指令与「普通权限」自定义指令，游戏管理员可发任意 MC 指令。`);
      return true;
    }
    const adminOf = (cfg: McBridgeServerConfig) => isMcAdmin(cfg, ctx.userOpenid, ctx.memberOpenid);
    const playerNameOf = async (cfg: McBridgeServerConfig): Promise<string> => {
      try {
        if (typeof db.getMcBindings !== 'function') return '';
        const rows = await db.getMcBindings(ctx.userOpenid, 20);
        // 优先用这台服务器绑定的角色（绑定记录 note 里记了来源服务器）
        const origin = `群服互通:${cfg.id}`;
        const byOrigin = rows.find((row) => String(row.note || '') === origin);
        if (byOrigin) return byOrigin.playerName;
        const allowed = cfg.platforms && cfg.platforms.length ? cfg.platforms : ['java', 'bedrock'];
        const hit = rows.find((row) => allowed.includes(row.platform));
        return hit ? hit.playerName : '';
      } catch {
        return '';
      }
    };
    const evaluated = runnable.map(({ cfg, rest, prefix }) => {
      const admin = adminOf(cfg);
      return { cfg, prefix, admin, resolved: resolveGroupMcCommand(cfg, rest, admin) };
    });
    const allowed = evaluated.filter((item) => item.resolved.ok);
    if (allowed.length === 0) {
      // 所有匹配的服务器都不让发（没权限 / 没配这条指令）：只回第一台的错误提示
      const first = evaluated[0]!;
      const error = first.resolved.ok ? '' : first.resolved.error;
      await bot.reply(ctx, `【${first.cfg.name}】${error}`);
      return true;
    }
    const perLimit = allowed.length > 1 ? 600 : 800;
    const segments = await Promise.all(allowed.map(async ({ cfg, prefix, admin, resolved }) => {
      if (!resolved.ok) return '';
      const playerName = await playerNameOf(cfg);
      const outcome = await hub.runCommand(cfg.id, resolved.command, playerName);
      if (!outcome) return `【${cfg.name}】服务器插件未连接或指令执行超时，请稍后再试。`;
      const output = outcome.text
        .replace(/§[0-9a-fk-or]/gi, '')
        .split(/\r?\n/)
        .map((line) => line.trimEnd())
        .join('\n')
        .trim()
        .slice(0, perLimit);
      const head = `【${cfg.name}】${prefix}${resolved.label} → /${resolved.command}`;
      logger.info('群服互通：群内执行 MC 指令', {
        server: cfg.id,
        command: resolved.command,
        label: resolved.label,
        admin,
        openid: ctx.userOpenid,
      });
      if (outcome.success) return output ? `${head}\n${output}` : `${head}\n（已执行，无输出）`;
      return `${head}\n执行失败：${output || '插件未返回原因'}`;
    }));
    const full = segments.filter(Boolean).join('\n\n');
    await bot.reply(ctx, full.length > 1500 ? `${full.slice(0, 1500)}\n…（输出过长已截断）` : full);
    return true;
  }

  return {
    name: 'mcbridge',
    version: '1.0.0',
    setup(bot: QQBot) {
      botRef = bot;
      hub.setEventHandler(handleEvent);
    },
    async onMessage(ctx: MessageContext, bot: QQBot): Promise<boolean> {
      // 官方戳一戳（message_type=104）：content 是「昵称戳了戳你」，昵称以命令前缀开头
      // （如基岩 .xxx）时会被误判成群指令，直接跳过交由最前面的 poke 插件处理
      const msgData = ctx.payload?.d as { message_type?: number } | undefined;
      if (msgData?.message_type === 104 || ctx.nudge) return false;
      // 只处理已配置（且没被停用）的群
      const mapped = configs().filter((item) => item.groupOpenid === ctx.targetOpenid && item.enabled !== false);
      if (ctx.scene !== 'group' || mapped.length === 0) return false;

      // 绑定：每台服务器可配自己的绑定关键词（默认「绑定」）
      //   ① 「绑定 #123456」：游戏内绑定指令拿到的验证码
      //   ② 「绑定 游戏名」：刚尝试进服（哪怕被强制绑定踢出）的玩家，可直接在群里绑
      let target: string | null = null;
      let targetServer: McBridgeServerConfig | null = null;
      for (const item of mapped) {
        const parsed = parseBindTarget(ctx.content, item.bindKeyword || '绑定');
        if (parsed) {
          target = parsed;
          targetServer = item;
          break;
        }
      }
      if (target) {
        const pending = /^\d{4,12}$/.test(target) ? hub.takeBindCode(target) : null;
        let cfg: McBridgeServerConfig | null = null;
        let playerName = '';
        let uuid = '';
        if (pending) {
          cfg = configs().find((item) => item.id === pending.serverId) ?? null;
          if (!cfg) {
            await bot.reply(ctx, '这个验证码对应的服务器已从后台移除，请找管理员处理。');
            return true;
          }
          playerName = pending.playerName;
          uuid = pending.uuid || hub.playerUuid(pending.serverId, pending.playerName);
        } else {
          let recent: { name: string; uuid: string; code: string } | null = null;
          for (const item of mapped) {
            recent = hub.findRecentLogin(item.id, target);
            if (recent) {
              cfg = item;
              break;
            }
          }
          if (!cfg || !recent) {
            if (/^\d{4,12}$/.test(target)) {
              await bot.reply(ctx, '验证码不存在或已过期（绑定码有效期可在后台「群服互通」按服务器设置），重新进一次服务器即可刷新。');
              return true;
            }
            const entries = mapped.flatMap((item) => hub.recentLoginEntries(item.id).slice(0, 5));
            const ttlMin = entries[0]?.ttlMin ?? DEFAULT_LOGIN_CODE_MINUTES;
            const hint = entries.length
              ? `最近尝试进服的玩家（绑定码 ${ttlMin} 分钟内有效，过期重新进服刷新）：${entries.map((e) => `「${e.name}」→ 绑定 ${e.code}`).join('、')}。`
              : '';
            await bot.reply(ctx, `没找到绑定码或最近尝试进服的玩家「${target}」。请先让角色进一次服务器（未绑定会被踢出，踢出提示里有 4 位数字绑定码，${ttlMin} 分钟内有效），再到群里发送「绑定 数字」或「绑定 角色名」；${hint}`);
            return true;
          }
          playerName = recent.name;
          uuid = recent.uuid || hub.playerUuid(cfg.id, recent.name);
        }
        if (!cfg.allowBind) {
          await bot.reply(ctx, `【${cfg.name}】当前未开启游戏内绑定。`);
          return true;
        }
        if (cfg.groupOpenid !== ctx.targetOpenid) {
          await bot.reply(ctx, `这个绑定要在【${cfg.name}】绑定的 QQ 群（不是本群）发送，请回对应的群再试。`);
          return true;
        }
        if (!playerName) {
          await bot.reply(ctx, '没有解析出玩家名，请在群里发送「绑定 角色名」或「绑定 #验证码」。');
          return true;
        }
        const memberName = ctx.authorName || ctx.userOpenid;
        // 群档案里存了 QQ 号就带给插件，绑定成功提示可以按旧习惯显示「#account（QQ号）」而不是拿 openid
        let accountQq = '';
        try {
          if (typeof db.getMember === 'function') {
            const member = await db.getMember(ctx.userOpenid, 'group');
            accountQq = String(member?.qqUin ?? '').trim();
          }
        } catch {
          /* 拿不到 QQ 号就用群昵称兜底 */
        }
        // 这台服务器勾了多个平台（Java 基岩互通服）时，按「已有绑定 → 名字前缀 → 第一个平台」自动认
        const existingPlatforms: Array<'java' | 'bedrock'> = [];
        if (typeof db.getMcBindingByPlayer === 'function') {
          for (const item of ['java', 'bedrock'] as const) {
            try {
              if (await db.getMcBindingByPlayer(item, playerName)) existingPlatforms.push(item);
            } catch { /* 查不到就按没有处理 */ }
          }
        }
        const bindPlatform = pickBindPlatform(cfg.platforms, playerName, existingPlatforms);
        const result = await db.addMcBinding(
          ctx.userOpenid,
          bindPlatform,
          playerName,
          uuid,
          ctx.userOpenid,
          `群服互通:${cfg.id}`,
        );
        if (!result.ok) {
          await bot.reply(ctx, `绑定失败：${result.message}`);
          return true;
        }
        if (typeof db.bindMcPlayerOwner === 'function') {
          await db.bindMcPlayerOwner(bindPlatform, playerName, ctx.userOpenid, uuid).catch((error: unknown) => {
            logger.warn('群服互通：更新玩家绑定归属失败', { player: playerName, error: String(error) });
          });
        }
        const label = platformLabel(bindPlatform);
        const uuidNote = uuid ? `（UUID ${uuid}）` : '';
        const reply = fillBridgeTemplate(cfg.bindSuccessReply || DEFAULT_BRIDGE_TEMPLATES.bindSuccessReply, {
          server: cfg.name, player: playerName, member: memberName, platform: label, uuid, uuidNote,
        }).slice(0, 500);
        await bot.reply(ctx, reply || `绑定成功：【${cfg.name}】${label} 角色「${playerName}」已绑定到 ${memberName}。`);
        hub.notifyBindSuccess(cfg.id, playerName, ctx.userOpenid, memberName, accountQq);
        logger.info('群服互通：绑定成功', {
          server: cfg.id,
          player: playerName,
          platform: bindPlatform,
          openid: ctx.userOpenid,
        });
        return true;
      }

      // 群内 MC 指令（前缀开头）：命中就在这里回群，不再当聊天转发
      if (await handleGroupMcCommand(ctx, bot, mapped)) return true;

      // QQ 群聊天转发到游戏（命令、空消息不转；游戏内显示不需要 @ 机器人）
      const text = ctx.content.trim();
      const prefix = bot.config.commandPrefix;
      if (!text || (prefix && text.startsWith(prefix))) return false;
      const relay = mapped.filter((item) => item.relayQQToGame);
      if (relay.length === 0) return false;
      const display = text.replace(/\s+/g, ' ').slice(0, 200);
      const now = Date.now();
      for (const cfg of relay) {
        // 屏蔽词：命中任意一个就不转进游戏
        if (hitsBlockWords(display, cfg.qqBlockWords)) {
          logger.debug('群服互通：QQ 消息命中屏蔽词，跳过转发', { server: cfg.id });
          continue;
        }
        // 同一人转发冷却：短时间内连发只转第一条
        const gapMs = Math.max(0, Number(cfg.qqCooldownSec) || 0) * 1000;
        const key = `${cfg.id}:${ctx.userOpenid}`;
        if (gapMs > 0 && now - (qqCooldown.get(key) ?? 0) < gapMs) continue;
        const line = fillBridgeTemplate(cfg.relayQQFormat || DEFAULT_BRIDGE_TEMPLATES.relayQQFormat, {
          server: cfg.name, name: ctx.authorName || ctx.userOpenid, content: display, message: display,
        });
        const sent = hub.sendToChat(cfg.id, line);
        if (sent) qqCooldown.set(key, now);
        else logger.debug('群服互通：目标服务器未连接，跳过 QQ 消息转发', { server: cfg.id });
      }
      return false;
    },
  };
}