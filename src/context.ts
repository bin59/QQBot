import { payloadData, type GatewayPayload, type GroupMessageData, type C2CMessageData, type MessageContext } from './types';
import { parseExt } from './utils';

/** 把网关 Dispatch 事件转换成统一的消息上下文；非消息事件返回 null。 */
export function toMessageContext(payload: GatewayPayload): MessageContext | null {
  if (!payload.d || typeof payload.d !== 'object') return null;
  const eventId = payload.id ?? '';
  const data = payload.d as unknown as GroupMessageData & C2CMessageData;

  if (payload.t === 'GROUP_AT_MESSAGE_CREATE' || payload.t === 'GROUP_MESSAGE_CREATE') {
    const groupOpenid = data.group_openid;
    const author = data.author;
    if (!groupOpenid || !author?.id) return null;
    const memberOpenid = author.member_openid ?? author.id;
    const msgIdx = parseExt(data.message_scene?.ext, 'msg_idx');
    const mentionAvatars = (data.mentions ?? [])
      .map((m) => ({ openid: String(m.member_openid ?? m.id ?? ''), avatar: String(m.avatar ?? '') }))
      .filter((m) => m.openid && /^https?:\/\//i.test(m.avatar));
    return {
      scene: 'group',
      avatar: author.avatar,
      eventId,
      msgId: data.id,
      targetOpenid: groupOpenid,
      userOpenid: memberOpenid,
      memberOpenid,
      authorName: author.member_nickname ?? author.username ?? memberOpenid,
      role: author.member_role,
      content: (data.content ?? '').trim(),
      rawContent: data.content ?? '',
      timestamp: data.timestamp ?? '',
      attachments: data.attachments ?? [],
      arkData: data.ark_data,
      messageRefIdx: msgIdx,
      quotedRefIdx: parseExt(data.message_scene?.ext, 'ref_msg_idx'),
      nudge: data.nudge,
      mentionAvatars,
      isBot: author.bot === true,
      dedupeKey: `${payload.t}:${data.id}:${msgIdx ?? eventId}`,
      payload,
    };
  }

  if (payload.t === 'C2C_MESSAGE_CREATE') {
    const userOpenid = data.author?.user_openid ?? data.author?.id;
    if (!userOpenid) return null;
    const msgIdx = parseExt(data.message_scene?.ext, 'msg_idx');
    return {
      scene: 'c2c',
      avatar: data.author?.avatar,
      eventId,
      msgId: data.id,
      targetOpenid: userOpenid,
      userOpenid,
      authorName: data.author?.username ?? userOpenid,
      content: (data.content ?? '').trim(),
      rawContent: data.content ?? '',
      timestamp: data.timestamp ?? '',
      attachments: data.attachments ?? [],
      arkData: data.ark_data,
      messageRefIdx: msgIdx,
      quotedRefIdx: parseExt(data.message_scene?.ext, 'ref_msg_idx'),
      nudge: data.nudge,
      isBot: data.author?.bot === true,
      dedupeKey: `${payload.t}:${data.id}:${msgIdx ?? eventId}`,
      payload,
    };
  }

  return null;
}

/** 按 content_type / 文件名区分收到的附件类型。 */
export function attachmentsOf(ctx: MessageContext, kind: 'image' | 'video' | 'audio' | 'file'): MessageContext['attachments'] {
  return ctx.attachments.filter((item) => {
    const type = (item.content_type ?? '').toLowerCase();
    const name = (item.filename ?? '').toLowerCase();
    if (kind === 'image') return type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|avif)$/.test(name);
    if (kind === 'video') return type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/.test(name);
    if (kind === 'audio') return type === 'voice' || type.startsWith('audio/') || /\.(silk|mp3|wav|ogg|m4a)$/.test(name);
    return type === 'file' || type.startsWith('application/') || (!type && !name);
  });
}

/** 语音附件（官方会同时给出 wav 链接与 ASR 文本）。 */
export function voiceOf(ctx: MessageContext): MessageContext['attachments'][number] | undefined {
  return attachmentsOf(ctx, 'audio')[0];
}
