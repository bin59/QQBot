export interface GatewayPayload {
  id?: string;
  op: number;
  /** 网关原始事件体：不同 op / 事件类型结构不同，按场景收窄 */
  d?: unknown;
  s?: number | null;
  t?: string;
}

/** 把任意 JSON 字段安全收窄成对象（undefined / 非对象返回空对象）。 */
export function asObj(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

/** 把网关事件体安全收窄成对象（心跳 ack 等非对象事件返回空对象）。 */
export function payloadData(payload: { d?: unknown }): Record<string, unknown> {
  return asObj(payload.d);
}

export interface GroupUser {
  id: string;
  username?: string;
  avatar?: string;
  bot?: boolean;
  member_openid?: string;
  member_role?: 'owner' | 'admin' | 'member' | string;
  member_nickname?: string;
  /** 20261116：绑定三方应用时的跨应用统一标识。 */
  union_openid?: string;
}

export interface C2CUser {
  id: string;
  username?: string;
  avatar?: string;
  bot?: boolean;
  user_openid?: string;
  /** 20261116：绑定三方应用时的跨应用统一标识。 */
  union_openid?: string;
}

export interface MessageAttachment {
  url?: string;
  filename?: string;
  content_type?: string;
  size?: number;
  width?: number;
  height?: number;
  /** 官方在语音附件上额外给出转写后的 WAV 链接与 ASR 参考文本。 */
  voice_wav_url?: string;
  asr_refer_text?: string;
}

/** 结构化卡片（message_type=3）：小红书/小程序/视频分享等卡片，fields 里常见 title / desc / jump_url / preview */
export interface MessageArkData {
  prompt?: string;
  ark_type?: string;
  ark_name?: string;
  fields?: Record<string, unknown>;
  [key: string]: unknown;
}

interface MessageDataBase {
  id: string;
  content: string;
  timestamp: string;
  message_type?: number;
  attachments?: MessageAttachment[];
  message_scene?: { source?: string; ext?: string[] };
  msg_elements?: Array<{ content?: string; message_type?: number }>;
  /** 20261225：结构化卡片消息（小程序 / 分享卡片等）数据 */
  ark_data?: MessageArkData;
  /** 20261228：戳一戳（message_type=104）的 nudge 信息 */
  nudge?: PokeNudge;
}

export interface PokeNudge {
  from?: { id?: string; user_openid?: string; member_openid?: string; username?: string; member_nickname?: string };
  to?: { id?: string; user_openid?: string; member_openid?: string; username?: string; member_nickname?: string; bot?: boolean; is_you?: boolean };
  action?: string;
}

export interface GroupMessageData extends MessageDataBase {
  group_openid: string;
  /** 20261116：跨应用关联群 openid（绑定三方应用时有效）。 */
  union_group_openid?: string;
  author: GroupUser;
  mentions?: Array<{ id?: string; member_openid?: string; user_openid?: string; avatar?: string; is_you?: boolean; scope?: string }>;
}

export interface C2CMessageData extends MessageDataBase {
  author: C2CUser;
}

export type Scene = 'group' | 'c2c';

export interface MessageContext {
  scene: Scene;
  eventId: string;
  msgId: string;
  targetOpenid: string;
  userOpenid: string;
  memberOpenid?: string;
  authorName: string;
  role?: string;
  content: string;
  rawContent: string;
  timestamp: string;
  attachments: MessageAttachment[];
  /** 结构化卡片（小程序 / 分享卡片）数据；普通文本消息为 undefined */
  arkData?: MessageArkData;
  /** 消息索引 ext.msg_idx，可作为 message_reference.message_id 引用这条消息。 */
  messageRefIdx?: string;
  /** 被引用消息的索引 ext.ref_msg_idx。 */
  quotedRefIdx?: string;
  /** 官方事件自带的头像原图 URL（thirdqq.qlogo.cn），空表示未知 */
  avatar?: string;
  /** 消息里 @ 到的成员头像（openid → avatar），用于补齐群友档案 */
  mentionAvatars?: Array<{ openid: string; avatar: string }>;
  /** 戳一戳（message_type=104）的 nudge 信息；普通消息为 undefined */
  nudge?: PokeNudge;
  isBot: boolean;
  dedupeKey: string;
  payload: GatewayPayload;
}

export interface KeyboardButton {
  id: string;
  group_id?: string;
  render_data: { label: string; visited_label?: string; style?: number };
  action: {
    type: number;
    data?: string;
    permission?: { type: number; specify_user_ids?: string[] };
    enter?: boolean;
    reply?: boolean;
  };
}

export interface OutgoingMessage {
  msg_type?: 0 | 2 | 6 | 7 | 8; // 0 文本 / 2 Markdown / 6 输入中 / 7 富媒体 / 8 图文卡片
  content?: string;
  markdown?: { content: string; force_verify_image_resource?: boolean };
  media?: { file_info: string };
  card?: { type: string; content: Record<string, unknown> };
  keyboard?: { id?: string; content?: { rows: Array<{ buttons: KeyboardButton[] }> } };
  msg_id?: string;
  event_id?: string;
  msg_seq?: number;
  message_reference?: { message_id: string };
  /** 20261218：单聊文本 / Markdown 的自动建议，最多 3 条、每条最多 20 个汉字。 */
  suggest_prompt?: Array<{ text: string }>;
  /** 20260110：单聊互动召回消息，与 msg_id / event_id 互斥。 */
  is_wakeup?: boolean;
  /** msg_type=6 输入中状态。 */
  input_notify?: { input_type: number; input_second: number };
}

export interface SendResult {
  id?: string;
  timestamp?: string;
  ext_info?: { ref_idx?: string };
  err_code?: number;
  message?: string;
  trace_id?: string;
}

export interface GatewayInfo {
  url: string;
  shards?: number;
  session_start_limit?: {
    total?: number;
    remaining?: number;
    reset_after?: number;
    max_concurrency?: number;
  };
}
