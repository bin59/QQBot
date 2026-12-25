import type { BotDatabase } from './db';
import { asObj, payloadData, type MessageContext, type Scene } from './types';

/**
 * 把「@某人 / 昵称 / OpenID / 我 / 本群」统一解析成真正的 OpenID。
 *
 * 群里 @ 别人在文本里也是 `<@openid>`，所以这里既认 `mentions[]`（能拿到昵称、能区分是不是 @ 机器人），
 * 也认裸文本；只填昵称时回库查 `bot_members`，重名会要求改用 @，避免禁言/审批错人。
 */

/** 文本里 `<@OPENID>` 形式的 @，返回第一个。 */
export function mentionOpenidInText(text: string): string {
  const match = /<@([A-Za-z0-9_-]{2,})>/.exec(text);
  return match ? match[1]! : '';
}

/** 去掉文本里的 @ 片段，压缩空白。 */
export function stripMentions(text: string): string {
  return text.replace(/<@[A-Za-z0-9_-]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function mentionList(ctx: MessageContext): unknown[] {
  const data = payloadData(ctx.payload);
  return Array.isArray(data?.mentions) ? data.mentions : [];
}

/** 消息里被 @ 的成员列表（跳过 @机器人 自己）。 */
export function mentionedMembers(ctx: MessageContext): Array<{ openid: string; name: string }> {
  const result: Array<{ openid: string; name: string }> = [];
  for (const raw of mentionList(ctx)) {
    const item = asObj(raw);
    if (item.is_you === true) continue;
    const openid = String(item.member_openid ?? item.id ?? '').trim();
    if (!openid) continue;
    result.push({ openid, name: String(item.member_nickname ?? item.username ?? '') });
  }
  return result;
}

/** 从消息里取第一个被 @ 的成员（跳过 @机器人 自己）。 */
export function mentionedMember(ctx: MessageContext): { openid: string; name: string } | null {
  return mentionedMembers(ctx)[0] ?? null;
}

/** 按 OpenID 在 mentions 里找昵称（发命令时 @ 过就能拿到）。 */
export function mentionName(ctx: MessageContext, openid: string): string {
  for (const raw of mentionList(ctx)) {
    const item = asObj(raw);
    if (!item) continue;
    const id = String(item.member_openid ?? item.id ?? '').trim();
    if (id === openid) return String(item.member_nickname ?? item.username ?? '');
  }
  return '';
}

/** 看着像 OpenID：够长且不含中文/空格。 */
export function looksLikeOpenid(token: string): boolean {
  return /^[A-Za-z0-9_-]{16,}$/.test(token) && !/[\u4e00-\u9fa5]/.test(token);
}

/** `group` / `c2c` / `群` / `私聊` → Scene，认不出来返回 null。 */
export function parseSceneToken(token: string | undefined): Scene | null {
  const value = (token ?? '').trim().toLowerCase();
  if (value === 'group' || value === '群' || value === '群聊') return 'group';
  if (value === 'c2c' || value === '私聊' || value === 'user' || value === '人') return 'c2c';
  return null;
}

/** 展示用名字：有昵称用昵称，没有就短 OpenID（真 ID 32 位，截断；短测试 ID 原样）。 */
export function displayMember(name: string, openid: string): string {
  if (name) return name;
  if (!openid) return '未知成员';
  return openid.length <= 12 ? openid : `${openid.slice(0, 8)}…`;
}

export interface MemberTarget {
  openid: string;
  name: string;
  /** 有值表示没解析出唯一目标，直接把这句话回给对方。 */
  error?: string;
}

export interface ResolveMemberOptions {
  /** 不写目标时怎么处理：自己 / 当前会话 / 报错。默认 none。 */
  empty?: 'self' | 'here' | 'none';
  /** 报错文案里的动作名，例如「禁言」→「要禁言谁？」。 */
  action?: string;
  /** 允许把「本群 / 当前群 / here」解析成当前会话。 */
  allowHere?: boolean;
  /** 允许把「我 / 自己」解析成发命令的人（默认允许）。 */
  allowSelf?: boolean;
  /** 不要回库查昵称（只认 @ 和 OpenID）。 */
  noNickname?: boolean;
}

function hereTarget(ctx: MessageContext): MemberTarget {
  return {
    openid: ctx.targetOpenid,
    name: ctx.scene === 'group' ? '本群' : '当前会话',
  };
}

/**
 * 「@某人 / 昵称 / OpenID / 我 / 本群」→ 成员 OpenID。
 * 解析不出来时 `error` 里带一句可以直接发出去的中文提示。
 */
export async function resolveMemberTarget(
  ctx: MessageContext,
  db: BotDatabase,
  token: string,
  options: ResolveMemberOptions = {},
): Promise<MemberTarget> {
  const { empty = 'none', action = '操作', allowHere = false, allowSelf = true, noNickname = false } = options;
  const raw = (token ?? '').trim();
  const verb = action ? `${action}` : '操作';

  // 1) 空参数
  if (!raw) {
    if (empty === 'self') return { openid: ctx.userOpenid, name: ctx.authorName };
    if (empty === 'here') return hereTarget(ctx);
    return { openid: '', name: '', error: `要${verb}谁？用 @他，或直接写昵称` };
  }

  // 2) 文本里的 <@openid>
  const fromText = mentionOpenidInText(raw);
  if (fromText) return { openid: fromText, name: mentionName(ctx, fromText) };

  // 3) 我 / 自己 / self
  if (allowSelf && (raw === '我' || raw === '自己' || raw.toLowerCase() === 'self' || raw.toLowerCase() === 'me')) {
    return { openid: ctx.userOpenid, name: ctx.authorName };
  }

  // 4) 本群 / 当前会话
  if (allowHere && (raw === '本群' || raw === '当前群' || raw === '当前会话' || raw.toLowerCase() === 'here' || raw === '这里')) {
    return hereTarget(ctx);
  }

  // 5) 纯 OpenID
  if (looksLikeOpenid(raw)) return { openid: raw, name: mentionName(ctx, raw) };

  // 6) 消息里 @ 了人，且参数就是 @ 出来的名字
  const mentioned = mentionedMember(ctx);
  const name = raw.replace(/^@/, '').trim();
  if (mentioned && (!name || mentioned.name === name)) return mentioned;
  if (!name) return { openid: '', name: '', error: `要${verb}谁？用 @他，或直接写昵称` };

  // 7) 昵称回库查（精确优先，模糊兜底）
  if (noNickname) {
    return { openid: '', name, error: `没找到「${name}」，请改用 @他 或填 OpenID` };
  }
  const rows = await db.findMembersByName(name, 5);
  if (rows.length === 0) {
    return { openid: '', name, error: `没找到昵称是「${name}」的群友，可以改成 @他，或先用 /群成员 看看` };
  }
  if (rows.length > 1) {
    const same = rows.filter((row) => row.name === name);
    if (same.length !== 1) {
      return { openid: '', name, error: `有 ${same.length} 位群友都叫「${name}」，请改用 @他 来指定` };
    }
    return { openid: same[0]!.openid, name: same[0]!.name };
  }
  return { openid: rows[0]!.openid, name: rows[0]!.name };
}

export interface SceneTarget {
  scene: Scene;
  openid: string;
  /** 给人看的称呼：本群 / 昵称 / OpenID 前 8 位。 */
  label: string;
  error?: string;
}

/**
 * 解析「scene + 目标」两步写法（`/say`、`/提醒` 用）。
 *
 * - `c2c @某人` / `c2c 昵称` → 私聊那个人
 * - `group 本群` / `group <群OpenID>` → 群聊
 * - 只写目标不写 scene：能解析成成员就私聊他，`本群` 就回当前群
 * - 什么都不写：当前会话
 */
export async function resolveSceneTarget(
  ctx: MessageContext,
  db: BotDatabase,
  sceneToken: string | undefined,
  targetToken: string | undefined,
): Promise<SceneTarget> {
  const scene = parseSceneToken(sceneToken);
  const target = (targetToken ?? '').trim();

  if (scene === 'group') {
    if (!target || target === '本群' || target === '当前群' || target === '这里' || target.toLowerCase() === 'here') {
      if (!ctx.targetOpenid) return { scene: 'group', openid: '', label: '', error: '要发到哪个群？写上群 OpenID' };
      return { scene: 'group', openid: ctx.targetOpenid, label: '本群' };
    }
    // 群目标只可能是群 OpenID，不去成员表里查昵称，免得把群友当成群。
    const openid = mentionOpenidInText(target) || target;
    return { scene: 'group', openid, label: openid.length <= 12 ? `群 ${openid}` : `群 ${openid.slice(0, 8)}…` };
  }

  if (scene === 'c2c') {
    const member = await resolveMemberTarget(ctx, db, target, {
      empty: 'self',
      action: '私聊',
      allowSelf: true,
    });
    if (member.error) return { scene: 'c2c', openid: '', label: '', error: member.error };
    return { scene: 'c2c', openid: member.openid, label: displayMember(member.name, member.openid) };
  }

  // 没写 scene：不写目标 = 当前会话；写了目标就当成「私聊这个人」
  if (!target) {
    return {
      scene: ctx.scene,
      openid: ctx.targetOpenid,
      label: ctx.scene === 'group' ? '本群' : '当前会话',
    };
  }
  if (target === '本群' || target === '当前群' || target === '这里' || target.toLowerCase() === 'here') {
    return {
      scene: ctx.scene,
      openid: ctx.targetOpenid,
      label: ctx.scene === 'group' ? '本群' : '当前会话',
    };
  }
  const member = await resolveMemberTarget(ctx, db, target, { empty: 'self', action: '私聊' });
  if (member.error) return { scene: 'c2c', openid: '', label: '', error: member.error };
  return { scene: 'c2c', openid: member.openid, label: displayMember(member.name, member.openid) };
}
