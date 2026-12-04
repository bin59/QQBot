export interface GatewayPayload {
  id?: string;
  op: number;
  d?: any;
  s?: number | null;
  t?: string;
}

export interface GroupUser {
  id: string;
  username?: string;
  avatar?: string;
  bot?: boolean;
  member_openid?: string;
  member_role?: 'owner' | 'admin' | 'member' | string;
  member_nickname?: string;
}

export interface C2CUser {
  id: string;
  username?: string;
  avatar?: string;
  bot?: boolean;
  user_openid?: string;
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

interface MessageDataBase {
  id: string;
  content: string;
  timestamp: string;
  message_type?: number;
  attachments?: MessageAttachment[];
  message_scene?: { source?: string; ext?: string[] };
  msg_elements?: Array<{ content?: string; message_type?: number }>;
}

export interface GroupMessageData extends MessageDataBase {
  group_openid: string;
  author: GroupUser;
  mentions?: Array<{ id?: string; member_openid?: string; is_you?: boolean; scope?: string }>;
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
  /** 消息索引 ext.msg_idx，可作为 message_reference.message_id 引用这条消息。 */
  messageRefIdx?: string;
  /** 被引用消息的索引 ext.ref_msg_idx。 */
  quotedRefIdx?: string;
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
  msg_type?: 0 | 2 | 7 | 8; // 0 文本 / 2 Markdown / 7 富媒体 / 8 图文卡片
  content?: string;
  markdown?: { content: string; force_verify_image_resource?: boolean };
  media?: { file_info: string };
  card?: { type: string; content: Record<string, unknown> };
  keyboard?: { id?: string; content?: { rows: Array<{ buttons: KeyboardButton[] }> } };
  msg_id?: string;
  event_id?: string;
  msg_seq?: number;
  message_reference?: { message_id: string };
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
