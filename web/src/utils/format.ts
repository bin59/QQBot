/** 前端通用格式化工具（纯函数，供 Vue SFC / composables 复用）。 */
export function esc(value: unknown): string {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  let s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  if (d) return `${d}天 ${h}小时`;
  if (h) return `${h}小时 ${m}分`;
  if (m) return `${m}分 ${s}秒`;
  return `${s}秒`;
}

export function formatBytes(bytes: number): string {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatTime(value: unknown): string {
  const text = String(value ?? '').replace('T', ' ');
  return text ? text.slice(5, 16) : '—';
}

/** ISO 时间 → 「YYYY-MM-DD HH:mm:ss」展示（去 T / 毫秒 / Z），参数设置页展示自定义时间用。 */
export function fmtSettingTime(text: string | null | undefined): string {
  if (!text) return '';
  return String(text).replace('T', ' ').replace(/\.\d+/, '').replace('Z', '').trim();
}

/** 大模型调用耗时：0 → —，<1s → ms，其余 → x.xs。 */
export function fmtLatency(ms: number): string {
  const value = Number(ms) || 0;
  if (value <= 0) return '—';
  return value < 1000 ? `${value}ms` : `${(value / 1000).toFixed(1)}s`;
}

/** 文件 → base64（去掉 data: 前缀）。 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

export function isVideoFile(file: File | null | undefined): boolean {
  if (!file) return false;
  if (file.type && file.type.indexOf('video/') === 0) return true;
  return /\.(mp4|mov|m4v|webm|mkv|avi|flv|wmv|mpe?g|3gp)$/i.test(file.name || '');
}

export function isAudioFile(file: File | null | undefined): boolean {
  if (!file) return false;
  if (file.type && file.type.indexOf('audio/') === 0) return true;
  return /\.(mp3|wav|ogg|m4a|aac|amr|flac|silk)$/i.test(file.name || '');
}

/** 按文件对象粗判媒体类型（消息卡片发送本地文件用）。 */
export function mediaKindOf(file: File | null | undefined): 'image' | 'video' | 'audio' | 'file' {
  const t = String((file && file.type) || '');
  if (t.indexOf('image/') === 0) return 'image';
  if (t.indexOf('video/') === 0) return 'video';
  if (t.indexOf('audio/') === 0) return 'audio';
  const name = String((file && file.name) || '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp)$/.test(name)) return 'image';
  if (/\.(mp4|mov|m4v|webm|mkv)$/.test(name)) return 'video';
  if (/\.(mp3|wav|ogg|m4a|aac|flac)$/.test(name)) return 'audio';
  return 'file';
}

export const MEDIA_KIND_LABEL: Record<string, string> = {
  image: '图片', video: '视频', audio: '语音', file: '文件',
};

/** 附件字节数 → B / KB / MB（空值返回空串，不显示）。 */
export function fmtAttSize(bytes: unknown): string {
  const n = Number(bytes) || 0;
  if (n <= 0) return '';
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}

/** 直传媒体的大小上限（MB），与后端一致。 */
export const MAX_MEDIA_MB = 5;
