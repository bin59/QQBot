/**
 * QQ 消息解析与展示工具：从旧 commands.ts / chat.ts 里的跨模块私有函数抽出的纯函数，
 * 供消息记录 / 消息气泡 / 事件 / 日志等 Vue 组件共用。类型来自 /api/messages 返回结构。
 */
import { esc, fmtAttSize } from './format';
import { mediaSignUrl } from './media';

export interface MsgRow {
  id?: number | string;
  eventType?: string;
  scene?: string;
  groupOpenid?: string;
  content?: string;
  authorName?: string;
  receivedAt?: string;
  attachments?: unknown;
  arkData?: unknown;
  [key: string]: unknown;
}

export interface MsgAttachment {
  contentType?: string;
  filename?: string;
  url?: string;
  voiceWav?: string;
  asr?: string;
  local?: string;
  size?: number;
  [key: string]: unknown;
}

export function msgIsServer(m: MsgRow): boolean {
  return String(m.eventType || '') === 'SERVER_RELAY';
}

// ---- 卡片里的日期分隔：同一天只显示一次日期（参考 QQ），消息行只留时分秒 ----
const MSG_WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function msgDayOf(m: MsgRow): string {
  return String(m.receivedAt || '').slice(0, 10);
}
export function msgTimeOf(m: MsgRow): string {
  return String(m.receivedAt || '').slice(11, 19);
}
export function msgDayLabel(day: string): string {
  const parts = String(day || '').split('-');
  if (parts.length !== 3) return day || '';
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return day || '';
  const now = new Date();
  const label = d.getFullYear() === now.getFullYear()
    ? `${Number(parts[1])}月${Number(parts[2])}日`
    : `${parts[0]}年${Number(parts[1])}月${Number(parts[2])}日`;
  const wd = MSG_WEEKDAYS[d.getDay()] || '';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return `今天 · ${label}${wd ? ' ' + wd : ''}`;
  if (diff === 1) return `昨天 · ${label}${wd ? ' ' + wd : ''}`;
  return `${label}${wd ? ' ' + wd : ''}`;
}

// QQ 消息里内嵌的表情标签（如 <faceType=6,faceId="0",ext="...">）：ext 是 base64 的 {"text":"表情描述"}
function msgFaceText(ext: string): string {
  if (!ext) return '';
  try {
    const raw = atob(ext.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const payload = JSON.parse(new TextDecoder('utf-8').decode(bytes)) as { text?: string };
    return String(payload && payload.text ? payload.text : '').trim();
  } catch {
    return '';
  }
}

/** 把内嵌表情标签清洗成 [表情] / [表情:xxx] 文本。 */
export function msgFaceClean(text: string): string {
  return String(text || '').replace(/<faceType=\d+[^>]*>/gi, (tag) => {
    const m = /ext="([^"]*)"/i.exec(tag);
    const desc = m ? msgFaceText(m[1]) : '';
    return desc ? `[表情:${desc}]` : '[表情]';
  });
}

export interface ArkInfo {
  prompt?: string;
  ark_name?: string;
  ark_type?: string | number;
  fields?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 结构化卡片（小程序 / 分享卡片）：ark_data JSON → 对象。 */
export function msgArk(m: MsgRow): ArkInfo | null {
  if (!m.arkData) return null;
  if (typeof m.arkData === 'object') return m.arkData as ArkInfo;
  try {
    const parsed = JSON.parse(String(m.arkData));
    return parsed && typeof parsed === 'object' ? parsed as ArkInfo : null;
  } catch {
    return null;
  }
}

/** 消息附件（图片 / 视频 / 语音 / 文件）：后端存的是 JSON 字符串或数组。 */
export function msgAttachments(m: MsgRow): MsgAttachment[] {
  if (Array.isArray(m.attachments)) return m.attachments as MsgAttachment[];
  try {
    const list = JSON.parse(String(m.attachments || '[]'));
    return Array.isArray(list) ? (list as MsgAttachment[]) : [];
  } catch {
    return [];
  }
}

export function msgAttKind(a: MsgAttachment): 'image' | 'video' | 'voice' | 'file' {
  const type = String(a.contentType || '').toLowerCase();
  const name = String(a.filename || '').toLowerCase();
  if (type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|avif)$/.test(name)) return 'image';
  if (type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/.test(name)) return 'video';
  if (type === 'voice' || type.startsWith('audio/') || /\.(silk|mp3|wav|ogg|m4a)$/.test(name)) return 'voice';
  return 'file';
}

export const MSG_ATT_ICON: Record<string, string> = {
  image: '[图片]', video: '[视频]', voice: '[语音]', file: '[文件]',
};

// 附件链接的预计过期时间：QQ 附件 rkey 解不出准确时间，按收到消息时间 + 2 小时估算（与后端一致）
export function msgAttExpiry(receivedAt: string): { text: string; expired: boolean } {
  const text = String(receivedAt || '').trim().replace(' ', 'T');
  const ms = Date.parse(text);
  if (!isFinite(ms)) return { text: '', expired: false };
  const at = new Date(ms + 120 * 60 * 1000);
  const mm = String(at.getMonth() + 1).padStart(2, '0');
  const dd = String(at.getDate()).padStart(2, '0');
  const hh = String(at.getHours()).padStart(2, '0');
  const mi = String(at.getMinutes()).padStart(2, '0');
  return { text: `${mm}-${dd} ${hh}:${mi}`, expired: at.getTime() < Date.now() };
}

/** 卡片上的「有效期至 …」标记（按 QQ 附件常见 2 小时有效期估算）。 */
export function msgAttExpiryText(receivedAt: string): string {
  const exp = msgAttExpiry(receivedAt);
  if (!exp.text) return '';
  return exp.expired ? '链接已过期' : `有效期至 ${exp.text}`;
}

/** 附件的查看 / 下载代理链接（带短时签名，token 不进 URL）。 */
export function msgAttProxyUrl(mid: string | number | undefined, idx: number, mode: 'view' | 'download'): string {
  return mediaSignUrl('/api/messages/attachment', { id: mid, index: idx, mode });
}

export interface MsgAttView {
  kind: 'image' | 'video' | 'voice' | 'file';
  name: string;
  /** image 用：缩略图 / 原图地址 */
  src?: string;
  view?: string;
  download?: string;
  size?: string;
  asr?: string;
}

/** 消息记录 · 会话卡片定义（/api/messages/conversations 返回结构）。 */
export interface Conv {
  key: string;
  scene: 'group' | 'c2c' | 'server';
  openid: string;
  title: string;
  total?: number;
}

/** 消息记录 · 单张会话卡片的加载状态。 */
export interface ConvState {
  page: number; // 0 起始
  limit: number;
  total: number;
  rows: MsgRow[];
  loading: boolean;
  error: string;
}

/** 附件列表 → 结构化视图（Vue 模板 v-for 渲染用，替代旧 msgAttHtml 的 HTML 拼接）。 */
export function msgAttViews(list: MsgAttachment[] | null | undefined, messageId?: string | number): MsgAttView[] {
  if (!list || !list.length) return [];
  const mid = String(messageId || '');
  return list.map((a, idx) => {
    const kind = msgAttKind(a);
    const link = kind === 'voice' ? (a.voiceWav || a.url || '') : (a.url || a.voiceWav || '');
    const view = mid ? msgAttProxyUrl(mid, idx, 'view') : link;
    const download = mid ? msgAttProxyUrl(mid, idx, 'download') : link;
    const name = String(a.filename || '');
    return {
      kind,
      name: name || (kind === 'image' ? '图片' : kind === 'video' ? '视频' : kind === 'voice' ? '语音' : '文件'),
      src: kind === 'image' ? (a.local || link || '') : '',
      view: kind === 'image' ? (a.local || link || '') : view,
      download,
      size: a.size ? fmtAttSize(a.size) : '',
      asr: a.asr ? String(a.asr).slice(0, 120) : '',
    } satisfies MsgAttView;
  });
}

/** 卡片展示用的事件类型小标签（MESSAGE_CREATE 与服务器转发不显示）。 */
export function msgEventTag(m: MsgRow): string {
  const t = String(m.eventType || '');
  return t && !/MESSAGE_CREATE$/i.test(t) && !msgIsServer(m) ? t.slice(0, 18) : '';
}

/** 图库卡片缩略图的数据描述（替代旧 galThumbHtml 的 HTML 拼接，模板里 v-if 分支渲染）。 */
export interface GalThumb {
  type: 'image' | 'video' | 'audio' | 'file';
  src?: string;
  icon?: string;
  label?: string;
}

export function galThumbOf(row: Record<string, unknown>): GalThumb {
  const mt = String(row.mediaType || 'image');
  const raw = String(row.url || row.path || '');
  if (mt === 'image') {
    const src = row.isOfficial && !row.previewUrl ? '' : String(row.previewUrl || row.url || row.path || '');
    if (!src) return { type: 'image', icon: '📦', label: '官方素材' };
    return { type: 'image', src: esc(src) };
  }
  if (mt === 'video') return { type: 'video', src: esc(raw) };
  const name = String(row.name || '').split('/').pop();
  return {
    type: mt === 'audio' ? 'audio' : 'file',
    icon: mt === 'audio' ? '🎵' : '📎',
    label: name || (mt === 'audio' ? '语音' : '文件'),
  };
}
