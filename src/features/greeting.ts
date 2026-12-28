import type { Router } from '../router';
import type { BotDatabase, GreetingImageRow, GreetingKind } from '../db';
import { fitImageSize } from '../imageSize';
import { isOfficialMaterialUrl } from '../materials';

/**
 * 图库（早安 / 晚安配图池）。
 *
 * 关键约束：QQ 的 markdown 插图是「平台自己去下载这个 URL」，
 * 所以图片必须能被公网访问 —— 本机 127.0.0.1 的地址发出去只会变成裂图。
 * 因此库里存的要么是外链（https://…）、官方素材引用（qqbot-media://image/v1/…），
 * 要么是本站相对路径（/greetings/xxx.webp），
 * 发送时拼上「媒体基址」（bot_settings 里的 media_base）。
 * 换域名、加反代都只改这一处设置，不用动图片记录。
 */

export const MEDIA_BASE_SETTING = 'media_base';

/** 读媒体基址的内存缓存时长：图库每个请求都要读，5 秒内复用；setMediaBase 写入后立即失效。 */
export const MEDIA_BASE_CACHE_MS = 5000;
interface MediaBaseCacheEntry {
  value: string;
  expiresAt: number;
}
let mediaBaseCache = new WeakMap<BotDatabase, MediaBaseCacheEntry>();

/** 清浏览器基址缓存：不传 db 清空全部（测试用）；写入路径用 setMediaBase 内部失效即可。 */
export function clearMediaBaseCache(db?: BotDatabase): void {
  if (db) mediaBaseCache.delete(db);
  else mediaBaseCache = new WeakMap<BotDatabase, MediaBaseCacheEntry>();
}

function normalizeMediaBase(raw: unknown): string {
  return String(raw ?? '').trim().replace(/\/+$/, '');
}

/** 读媒体基址：去掉末尾斜杠；没配返回空串（此时相对路径的图发不出去）。 */
export async function getMediaBase(db: BotDatabase): Promise<string> {
  const now = Date.now();
  const cached = mediaBaseCache.get(db);
  if (cached && cached.expiresAt > now) return cached.value;
  const row = await db.getSetting(MEDIA_BASE_SETTING);
  const value = normalizeMediaBase(row?.value);
  mediaBaseCache.set(db, { value, expiresAt: now + MEDIA_BASE_CACHE_MS });
  return value;
}

/** 写媒体基址：只接受 http(s)，末尾斜杠自动去掉。返回规范化后的值。 */
export async function setMediaBase(db: BotDatabase, base: string): Promise<string> {
  const value = normalizeMediaBase(base);
  if (value && !/^https?:\/\//i.test(value)) {
    throw new Error('媒体基址要以 http:// 或 https:// 开头');
  }
  await db.saveSetting(MEDIA_BASE_SETTING, value);
  mediaBaseCache.delete(db);
  return value;
}

/** 绝对 URL / 官方 qqbot-media:// 引用直接用；相对路径拼基址；拼不出来返回空串（调用方回退纯文案）。 */
export function resolveMediaUrl(path: string, base: string): string {
  const raw = String(path ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || isOfficialMaterialUrl(raw)) return raw;
  const root = String(base ?? '').replace(/\/+$/, '');
  if (!root) return '';
  return `${root}/${raw.replace(/^\/+/, '')}`;
}

export interface GreetingPick {
  id: number;
  url: string;
  width: number;
  height: number;
  /** markdown 里显示的尺寸（已等比缩放到 600×800 框内） */
  markdownWidth: number;
  markdownHeight: number;
}

/**
 * 取下一张图并算出 markdown 尺寸。
 * 注意：db.pickGreetingImage 取用即记账，所以即便下面因为基址缺失返回 null，
 * 这张图的轮转位置也会前进一格 —— 影响只是「这张排在后面」，不会重复轰炸。
 */
export async function pickGreeting(
  db: BotDatabase,
  kind: Exclude<GreetingKind, 'both' | 'media'>,
): Promise<GreetingPick | null> {
  const base = await getMediaBase(db);
  const row: GreetingImageRow | null = await db.pickGreetingImage(kind);
  if (!row) return null;
  const url = resolveMediaUrl(row.path, base);
  if (!url || !/^(https?:\/\/|qqbot-media:\/\/)/i.test(url)) return null;
  const size = fitImageSize(row.width, row.height);
  return {
    id: row.id, url, width: row.width, height: row.height,
    markdownWidth: size.width, markdownHeight: size.height,
  };
}

/** 官方插图语法：`![alt #宽 #高](url)`，宽高两个都要，否则会压扁或报错。 */
export function imageMarkdown(alt: string, pick: GreetingPick): string {
  const label = String(alt ?? '').replace(/[[\]]/g, '').slice(0, 20) || '配图';
  return `![${label} #${pick.markdownWidth}px #${pick.markdownHeight}px](${pick.url})`;
}

function simpleHash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

/**
 * 只看不取：/早安、/晚安 手动预览时用，按种子确定性挑一张，不推进轮转计数，
 * 免得有人手点几下就把定时任务的顺序打乱。
 */
export async function peekGreeting(
  db: BotDatabase,
  kind: Exclude<GreetingKind, 'both' | 'media'>,
  seed = '',
): Promise<GreetingPick | null> {
  const base = await getMediaBase(db);
  const rows = await db.listGreetingImages(kind);
  const usable: GreetingPick[] = [];
  for (const row of rows) {
    if (!row.enabled) continue;
    const url = resolveMediaUrl(row.path, base);
    if (!url || !/^(https?:\/\/|qqbot-media:\/\/)/i.test(url)) continue;
    const size = fitImageSize(row.width, row.height);
    usable.push({
      id: row.id, url, width: row.width, height: row.height,
      markdownWidth: size.width, markdownHeight: size.height,
    });
  }
  if (!usable.length) return null;
  return usable[simpleHash(`${kind}|${seed}`) % usable.length]!;
}

/** 图库概况文案（群里 /图库 用，也给后台复用）。 */export function describeGreetingStats(stats: {
  total: number; enabled: number; morning: number; night: number; both: number; used: number;
}): string {
  if (stats.total === 0) return '图库还是空的，去后台「图库」传几张，早安晚安就会自动配图。';
  return [
    `图库共 ${stats.total} 张（通用 ${stats.both} · 早安 ${stats.morning} · 晚安 ${stats.night}）`,
    `启用 ${stats.enabled} 张 · 已用过 ${stats.used} 张`,
    '每发一次换一张，按「最少使用优先」轮，不会连着重样。',
  ].join('\n');
}

/** 群里看一眼图库家底（加图还是在网页后台，群里不塞上传）。 */
export function registerGreetingCommands(router: Router, db: BotDatabase): void {
  router.register({
    name: '图库',
    aliases: ['配图', 'greetimg'],
    description: '看早安/晚安图库有多少张、用过几张',
    cooldownMs: 1500,
    handler: async () => {
      const stats = await db.greetingImageStats();
      const base = await getMediaBase(db);
      return [
        describeGreetingStats(stats),
        '',
        base
          ? `媒体基址：${base}`
          : '⚠️ 还没配媒体基址，本地上传的图发不出去（QQ 要能公网访问的 https 链接）',
        '加图：机器人后台 → 图库（支持 jpg / png / webp / gif，自动等比缩放）',
      ].join('\n');
    },
  });
}
