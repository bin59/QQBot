import type { Router } from '../router';
import type { BotDatabase, McPlatform } from '../db';
import { asObj, type MessageContext } from '../types';
import { normalizeMcPlatform, normalizeMcUuid } from '../db';
import { displayMember, mentionOpenidInText, resolveMemberTarget } from '../target';

function platformLabel(platform: McPlatform): string {
  return platform === 'java' ? 'Java' : '基岩';
}

/** 平台关键词，出现时说明漏了目标，不能当成昵称去查。 */
const PLATFORM_WORDS = new Set(['java', 'je', 'java版', 'bedrock', 'be', '基岩', '基岩版']);

/**
 * 解析名额/代绑的目标：我 / @某人 / 昵称 / 直接 OpenID。
 * 规则与 /禁言、/审批 共用（见 ../target），重名会提示改用 @。
 */
async function resolveTarget(
  ctx: MessageContext,
  db: BotDatabase,
  token: string | undefined,
): Promise<{ openid: string; name: string; error?: string }> {
  const raw = (token ?? '').trim();
  if (!raw || PLATFORM_WORDS.has(raw.toLowerCase())) {
    return { openid: '', name: '', error: '要操作谁？用 我 / @某人 / 昵称 / OpenID' };
  }
  return resolveMemberTarget(ctx, db, raw, { action: '操作', allowSelf: true });
}

/** 从参数里读 java / bedrock 名额，忽略无法解析的项。 */
function parseQuotas(args: string[], fallback: { java: number; bedrock: number }): { java: number; bedrock: number } {
  const result = { ...fallback };
  for (let index = 1; index < args.length; index += 1) {
    const key = args[index]!.toLowerCase();
    if (key === 'java' || key === 'je' || key === 'java版') {
      const value = Number(args[index + 1]);
      if (Number.isInteger(value) && value >= 0 && value <= 99) {
        result.java = value;
        index += 1;
      }
    } else if (key === 'bedrock' || key === 'be' || key === '基岩' || key === '基岩版') {
      const value = Number(args[index + 1]);
      if (Number.isInteger(value) && value >= 0 && value <= 99) {
        result.bedrock = value;
        index += 1;
      }
    }
  }
  return result;
}

export function registerMcBindCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '绑定',
    aliases: ['bind', 'mcbind'],
    description: '绑定 MC 角色：/绑定 java|bedrock 角色名 [UUID]',
    cooldownMs: 1500,
    handler: async ({ ctx, args }) => {
      const platform = normalizeMcPlatform(args[0] ?? '');
      if (!platform) return '用法: /绑定 java|bedrock 角色名 [UUID]';
      const name = args[1];
      if (!name) return `请填角色名，例如: /绑定 ${platform} Steve`;
      const result = await db.addMcBinding(ctx.userOpenid, platform, name, normalizeMcUuid(args[2]), ctx.userOpenid);
      return result.message;
    },
  });

  router.register({
    name: '解绑',
    aliases: ['unbind'],
    description: '解绑自己的 MC 角色：/解绑 java|bedrock 角色名',
    cooldownMs: 1500,
    handler: async ({ ctx, args }) => {
      const platform = normalizeMcPlatform(args[0] ?? '');
      const name = args[1];
      if (!platform || !name) return '用法: /解绑 java|bedrock 角色名';
      const removed = await db.removeMcBinding(ctx.userOpenid, platform, name);
      return removed > 0 ? `已解绑 ${platformLabel(platform)} 角色「${name}」` : '没找到这个绑定';
    },
  });

  router.register({
    name: '我的绑定',
    aliases: ['mybind', 'bindings'],
    description: '查看自己的绑定与名额',
    cooldownMs: 800,
    handler: async ({ ctx }) => {
      const quota = await db.getMcQuota(ctx.userOpenid);
      const bindings = await db.getMcBindings(ctx.userOpenid, 100);
      const javaUsed = bindings.filter((item) => item.platform === 'java').length;
      const bedrockUsed = bindings.filter((item) => item.platform === 'bedrock').length;
      const header = `名额：Java ${javaUsed}/${quota.javaLimit}，基岩 ${bedrockUsed}/${quota.bedrockLimit}`;
      if (bindings.length === 0) return `${header}\n你还没绑定角色。用法: /绑定 java 角色名`;
      const lines = bindings.map((item) => {
        const suffix = item.uuid ? `（${item.uuid}）` : '';
        return `- [${platformLabel(item.platform)}] ${item.playerName}${suffix}`;
      });
      return [header, ...lines].join('\n');
    },
  });

  router.register({
    name: '绑定列表',
    aliases: ['bindlist'],
    description: '查看全部绑定（管理员）',
    adminOnly: true,
    handler: async ({ args }) => {
      const filter = args[0] ? (mentionOpenidInText(args[0]) || args[0]) : undefined;
      const bindings = await db.getMcBindings(filter, 200);
      if (bindings.length === 0) return filter ? '这个 QQ 没有绑定记录' : '还没有任何绑定记录';
      const shown = bindings.slice(0, 40);
      const lines = shown.map((item) => {
        const suffix = item.uuid ? ` ${item.uuid}` : '';
        const who = displayMember(String(asObj(item).memberName ?? ''), item.qqOpenid);
        return `#${item.id} ${who} [${platformLabel(item.platform)}] ${item.playerName}${suffix}`;
      });
      if (bindings.length > shown.length) lines.push(`…还有 ${bindings.length - shown.length} 条`);
      return lines.join('\n');
    },
  });

  router.register({
    name: '名额',
    aliases: ['quota', 'bindquota'],
    description: '设置/查看 QQ 绑定名额（管理员）：/名额 我 java 3 bedrock 2',
    adminOnly: true,
    handler: async ({ ctx, args, rawArgs }) => {
      const resolved = await resolveTarget(ctx, db, args[0]);
      const target = resolved.openid;
      if (!target) {
        // 只写 /名额 时查自己
        if (!args[0] || PLATFORM_WORDS.has((args[0] ?? '').toLowerCase())) {
          const self = ctx.userOpenid;
          const quota = await db.getMcQuota(self);
          return [`${ctx.authorName} 的名额`, `Java: ${quota.javaLimit}`, `基岩: ${quota.bedrockLimit}`].join('\n');
        }
        return resolved.error ?? '用法: /名额 我|@某人|OpenID java 数量 [bedrock 数量]';
      }
      const current = await db.getMcQuota(target);
      // 只给目标没写名额时是查询，否则写入。
      if (args.length <= 1) {
        return [
          `${displayMember(resolved.name, target)} 的名额`,
          `Java 名额: ${current.javaLimit}`,
          `基岩名额: ${current.bedrockLimit}`,
          current.note ? `备注: ${current.note}` : '',
        ].filter(Boolean).join('\n');
      }
      const next = parseQuotas(args, { java: current.javaLimit, bedrock: current.bedrockLimit });
      await db.setMcQuota(target, next.java, next.bedrock, `由 ${ctx.userOpenid} 设置`);
      const bindings = await db.getMcBindings(target, 200);
      const javaUsed = bindings.filter((item) => item.platform === 'java').length;
      const bedrockUsed = bindings.filter((item) => item.platform === 'bedrock').length;
      return [
        `已设置 ${displayMember(resolved.name, target)} 的名额`,
        `Java: ${javaUsed}/${next.java}（当前/上限）`,
        `基岩: ${bedrockUsed}/${next.bedrock}（当前/上限）`,
        next.java < javaUsed || next.bedrock < bedrockUsed ? '⚠ 当前绑定数已超过新上限，请先解绑多余角色' : '',
      ].filter(Boolean).join('\n');
    },
  });

  router.register({
    name: '代绑',
    aliases: ['adminbind'],
    description: '管理员给指定 QQ 绑定角色：/代绑 @某人 java 角色名 [UUID]',
    adminOnly: true,
    handler: async ({ ctx, args, rawArgs }) => {
      const resolved = await resolveTarget(ctx, db, args[0]);
      const target = resolved.openid;
      const platform = normalizeMcPlatform(args[1] ?? '');
      const name = args[2];
      if (!target || !platform || !name) {
        return resolved.error ?? '用法: /代绑 我|@某人|昵称|OpenID java|bedrock 角色名 [UUID]';
      }
      const result = await db.addMcBinding(
        target,
        platform,
        name,
        normalizeMcUuid(args[3]),
        ctx.userOpenid,
        '管理员代绑',
      );
      return result.message;
    },
  });

  router.register({
    name: '强制解绑',
    aliases: ['adminunbind'],
    description: '管理员解绑指定 QQ：/强制解绑 @某人 java 角色名',
    adminOnly: true,
    handler: async ({ ctx, args, rawArgs }) => {
      const resolved = await resolveTarget(ctx, db, args[0]);
      const target = resolved.openid;
      const platform = normalizeMcPlatform(args[1] ?? '');
      const name = args[2];
      if (!target || !platform || !name) {
        return resolved.error ?? '用法: /强制解绑 我|@某人|昵称|OpenID java|bedrock 角色名';
      }
      const removed = await db.removeMcBinding(target, platform, name);
      return removed > 0
        ? `已解绑 ${displayMember(resolved.name, target)} 的 ${platformLabel(platform)} 角色「${name}」`
        : '没找到这个绑定';
    },
  });
}
