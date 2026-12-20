/**
 * 自研群服互通插件：把 EasyBot 插件上报的游戏事件转发到对应 QQ 群，
 * 并把 QQ 群聊天发进游戏；群里的「绑定 #验证码」直接复用机器人自己的
 * bot_mc_bindings 完成绑定（不会改动玩家的 MC 账号或 UUID）。
 */
import type { QQBot } from '../bot';
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';
import type { Plugin } from '../plugins';
import type { McBridgeServerConfig } from '../settings';
import type { MessageContext } from '../types';
import type { BridgeGameEvent, McBridgeHub } from '../mcbridgehub';

/** 从群消息里解析「绑定 #123456」（允许全角＃、多余空格、可选 / 前缀与 @ 段）。 */
export function parseBindCodeMessage(content: string): string | null {
  const text = String(content ?? '')
    .replace(/<@!?[^>]*>/g, ' ')
    .replace(/＃/g, '#')
    .trim();
  const match = text.match(/^\/?绑定\s*#?\s*([A-Za-z0-9]{4,12})$/);
  return match ? match[1]! : null;
}

function platformLabel(platform: 'java' | 'bedrock'): string {
  return platform === 'java' ? 'Java' : '基岩';
}

/** 把游戏事件格式化成发到 QQ 群的文本；返回 null 表示该事件不转发。 */
export function formatBridgeEvent(cfg: McBridgeServerConfig, event: BridgeGameEvent): string | null {
  const prefix = `【${cfg.name}】`;
  if (event.kind === 'chat') {
    if (!cfg.relayGameToQQ) return null;
    return `${prefix}${event.player}：${event.message}`;
  }
  if (event.kind === 'join') {
    if (!cfg.relayJoinLeave) return null;
    return `${prefix}${event.player} 加入了服务器`;
  }
  if (event.kind === 'leave') {
    if (!cfg.relayJoinLeave) return null;
    return `${prefix}${event.player} 离开了服务器`;
  }
  if (event.kind === 'death') {
    if (!cfg.relayDeath) return null;
    const text = String(event.message ?? '').trim();
    return `${prefix}${text || `${event.player} 死了`}`;
  }
  return null;
}

export function createMcBridgePlugin(hub: McBridgeHub, db: BotDatabase, logger: Logger): Plugin {
  let botRef: QQBot | null = null;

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
      .catch((error: unknown) => {
        logger.warn('群服互通：群消息发送失败', { server: cfg.id, error: String(error) });
      });
  }

  return {
    name: 'mcbridge',
    version: '1.0.0',
    setup(bot: QQBot) {
      botRef = bot;
      hub.setEventHandler(handleEvent);
    },
    async onMessage(ctx: MessageContext, bot: QQBot): Promise<boolean> {
      // 只处理已配置的群
      const mapped = configs().filter((item) => item.groupOpenid === ctx.targetOpenid);
      if (ctx.scene !== 'group' || mapped.length === 0) return false;

      const code = parseBindCodeMessage(ctx.content);
      if (code) {
        const pending = hub.takeBindCode(code);
        if (!pending) {
          await bot.reply(ctx, '验证码不存在或已过期，请在游戏内重新输入 /easybot bind 获取新的验证码。');
          return true;
        }
        const cfg = configs().find((item) => item.id === pending.serverId);
        if (!cfg) {
          await bot.reply(ctx, '这个验证码对应的服务器已从后台移除，请找管理员处理。');
          return true;
        }
        if (!cfg.allowBind) {
          await bot.reply(ctx, `【${cfg.name}】当前未开启游戏内绑定。`);
          return true;
        }
        if (cfg.groupOpenid !== ctx.targetOpenid) {
          await bot.reply(ctx, `这个验证码要在【${cfg.name}】绑定的 QQ 群（不是本群）发送，请回对应的群再试。`);
          return true;
        }
        const memberName = ctx.authorName || ctx.userOpenid;
        const uuid = pending.uuid || hub.playerUuid(pending.serverId, pending.playerName);
        const result = await db.addMcBinding(
          ctx.userOpenid,
          cfg.platform,
          pending.playerName,
          uuid,
          ctx.userOpenid,
          `群服互通:${cfg.id}`,
        );
        if (!result.ok) {
          await bot.reply(ctx, `绑定失败：${result.message}`);
          return true;
        }
        const label = platformLabel(cfg.platform);
        const extra = uuid ? `（UUID ${uuid}）` : '';
        await bot.reply(ctx, `绑定成功：【${cfg.name}】${label} 角色「${pending.playerName}」${extra} 已绑定到 ${memberName}。`);
        hub.notifyBindSuccess(pending.serverId, pending.playerName, ctx.userOpenid, memberName);
        logger.info('群服互通：绑定成功', {
          server: cfg.id,
          player: pending.playerName,
          platform: cfg.platform,
          openid: ctx.userOpenid,
        });
        return true;
      }

      // QQ 群聊天转发到游戏（命令、空消息不转；游戏内显示不需要 @ 机器人）
      const text = ctx.content.trim();
      const prefix = bot.config.commandPrefix;
      if (!text || (prefix && text.startsWith(prefix))) return false;
      const relay = mapped.filter((item) => item.relayQQToGame);
      if (relay.length === 0) return false;
      const display = text.replace(/\s+/g, ' ').slice(0, 200);
      const line = `[QQ] ${ctx.authorName}：${display}`;
      for (const cfg of relay) {
        const sent = hub.sendToChat(cfg.id, line);
        if (!sent) {
          logger.debug('群服互通：目标服务器未连接，跳过 QQ 消息转发', { server: cfg.id });
        }
      }
      return false;
    },
  };
}
