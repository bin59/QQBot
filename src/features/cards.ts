import { asObj, type MessageContext } from '../types';
import type { Plugin } from '../plugins';

/**
 * QQ 官方把小程序/卡片消息渲染成一段多行文本塞进 `content`，形如：
 *
 * [卡片消息] 小程序
 * 摘要: [QQ小程序]酒狐--Cherish you
 * title: 酒狐--Cherish you
 * preview: https://qq.ugcimg.cn/...（封面）
 * source: 哔哩哔哩
 * source_logo: https://open.gtimg.cn/...
 *
 * 注意：官方**不提供**小程序跳转链接，只有标题和封面，所以只能按标题反查。
 */
export interface CardInfo {
  /** 卡片类型，目前见到的只有小程序。 */
  kind: 'mini_program' | 'card';
  /** 来源 App，比如「哔哩哔哩」。 */
  source: string;
  /** 卡片主标题。 */
  title: string;
  /** 摘要里去掉「[QQ小程序]」前缀后的文本。 */
  summary: string;
  /** 封面图（QQ 转存后的链接，可能有时效）。 */
  preview: string;
  /** 来源 App 图标。 */
  logo: string;
  /** 原始文本，排查时用。 */
  raw: string;
  /** 其余没归类的字段，原样保留。 */
  fields: Record<string, string>;
}

const SUMMARY_PREFIX = /^\[[^\]]{1,20}\]\s*/;

/** 判断一条消息是不是官方渲染出来的卡片文本。 */
export function isCardContent(content: string): boolean {
  return /^\[卡片消息\]/.test(String(content ?? '').trim());
}

/** 解析卡片文本；不是卡片返回 null。纯函数，方便测试。 */
export function parseCardContent(content: string): CardInfo | null {
  const raw = String(content ?? '').replace(/\r\n?/g, '\n').trim();
  if (!isCardContent(raw)) return null;

  const lines = raw.split('\n');
  const header = lines.shift() ?? '';
  const kind: CardInfo['kind'] = /小程序/.test(header) ? 'mini_program' : 'card';

  // 逐行取 `key: value`；key 可能是中文（摘要/标题），也可能带冒号的值（URL），只按第一个冒号切
  const KEY_ALIAS: Record<string, string> = {
    摘要: 'summary', 标题: 'title', 来源: 'source', 封面: 'preview', 描述: 'desc', 链接: 'url',
  };
  const fields: Record<string, string> = {};
  let pendingKey = '';
  for (const line of lines) {
    const match = /^\s*([\p{L}_][\p{L}\p{N}_-]*)\s*[:：]\s*(.*)$/u.exec(line);
    if (match) {
      const rawKey = match[1]!.toLowerCase();
      pendingKey = KEY_ALIAS[rawKey] ?? rawKey;
      fields[pendingKey] = match[2]!.trim();
    } else if (pendingKey && line.trim()) {
      // 上一行太长被折断了，接回去
      fields[pendingKey] += `\n${line.trim()}`;
    }
  }

  const pick = (...keys: string[]): string => {
    for (const key of keys) {
      const value = fields[key];
      if (value) return value.trim();
    }
    return '';
  };

  const title = pick('title', 'desc', 'description') || pick('summary').replace(SUMMARY_PREFIX, '');
  const summary = pick('summary', 'desc').replace(SUMMARY_PREFIX, '');
  const preview = pick('preview', 'pic', 'image', 'cover');
  const logo = pick('source_logo', 'logo', 'icon');
  const source = pick('source', 'app', 'from');

  const rest: Record<string, string> = { ...fields };
  for (const key of ['title', 'summary', 'preview', 'source_logo', 'source']) delete rest[key];

  return { kind, source, title, summary, preview, logo, raw, fields: rest };
}

/** 卡片来源是不是 B 站（来源名或多数字段里出现关键词）。 */
export function isBilibiliCard(card: CardInfo): boolean {
  const text = `${card.source} ${card.raw}`.toLowerCase();
  return /哔哩哔哩|bilibili|b23\.tv|b站/.test(text);
}

// ---------------- 按标题反查 B 站 ----------------

export interface BiliVideo {
  bvid: string;
  title: string;
  author: string;
  /** 播放量。 */
  play: number;
  /** 弹幕数。 */
  danmaku: number;
  /** 时长，如 `03:21`。 */
  duration: string;
  /** 封面。 */
  pic: string;
  url: string;
}

/** 搜索接口会把关键词用 <em> 包起来，还带 HTML 实体。 */
function cleanText(input: unknown): string {
  return String(input ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 比较标题相似度：去掉空格、标点、emoji 后再看包含关系与字符重合。 */
export function titleScore(a: string, b: string): number {
  const norm = (text: string): string =>
    cleanText(text)
      .toLowerCase()
      .replace(/[\s\p{P}\p{S}\p{Emoji_Presentation}]/gu, '');
  const left = norm(a);
  const right = norm(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) {
    return 0.85 + 0.1 * (Math.min(left.length, right.length) / Math.max(left.length, right.length));
  }
  // 字符二元组重合度，够用来挑最像的那条
  const grams = (text: string): Map<string, number> => {
    const map = new Map<string, number>();
    for (let i = 0; i < text.length - 1; i += 1) {
      const gram = text.slice(i, i + 2);
      map.set(gram, (map.get(gram) ?? 0) + 1);
    }
    return map;
  };
  const ga = grams(left);
  const gb = grams(right);
  let hit = 0;
  let total = 0;
  for (const [gram, count] of ga) {
    total += count;
    hit += Math.min(count, gb.get(gram) ?? 0);
  }
  for (const count of gb.values()) total += count;
  return total === 0 ? 0 : (hit * 2) / total;
}

/** 按标题搜 B 站视频；失败返回空数组，不抛错。 */
export async function searchBilibiliVideo(keyword: string, limit = 3): Promise<BiliVideo[]> {
  const word = keyword.trim();
  if (!word) return [];
  const params = new URLSearchParams({ search_type: 'video', keyword: word, page: '1' });
  try {
    const response = await fetch(`https://api.bilibili.com/x/web-interface/search/type?${params}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        Referer: 'https://www.bilibili.com/',
        Accept: 'application/json, text/plain, */*',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return [];
    const data = await response.json() as Record<string, unknown>;
    if (data.code !== 0 || !Array.isArray(asObj(data.data).result)) return [];
    return (asObj(data.data).result as unknown[])
      .map(asObj)
      .filter((item) => item.bvid)
      .map((item) => ({
        bvid: String(item.bvid),
        title: cleanText(item.title),
        author: cleanText(item.author),
        play: Number(item.play) || 0,
        danmaku: Number(item.video_review) || 0,
        duration: cleanText(item.duration),
        pic: String(item.pic ?? '').replace(/^http:/, 'https:'),
        url: `https://www.bilibili.com/video/${item.bvid}`,
      }))
      .slice(0, Math.max(1, limit));
  } catch {
    return [];
  }
}

/** 1.2 万这种写法，比裸数字好读。 */
export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1).replace(/\.0$/, '')} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(1).replace(/\.0$/, '')} 万`;
  return String(Math.floor(value));
}

/** 搜索用的标题清洗：B 站标题里的 `--`、破折号、竖线会被当成词，先换成空格。 */
export function searchKeyword(title: string): string {
  return String(title ?? '')
    .replace(/[-—_~|｜·•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 按标题搜 B 站；原样搜不到时用清洗后的关键词再试一次。 */
export async function findBilibiliVideos(
  title: string,
  search: (keyword: string, limit?: number) => Promise<BiliVideo[]> = searchBilibiliVideo,
  limit = 3,
): Promise<BiliVideo[]> {
  const first = await search(title, limit);
  const firstScore = first[0] ? titleScore(title, first[0].title) : 0;
  if (first.length > 0 && firstScore >= 0.35) return first;

  const alternative = searchKeyword(title);
  if (!alternative || alternative === title.trim()) return first;
  const second = await search(alternative, limit);
  if (second.length === 0) return first;
  const secondScore = titleScore(title, second[0]!.title);
  return secondScore > firstScore ? second : first;
}

// ---------------- 最近卡片缓存（供「引用卡片 + /解析」用） ----------------

interface CachedCard {
  info: CardInfo;
  at: number;
}

const CACHE_LIMIT = 30;
const cache = new Map<string, CachedCard>();

/** 收到卡片消息时记一份，引用回复时才找得到原文。 */
export function rememberCard(ctx: MessageContext): CardInfo | null {
  const info = parseCardContent(ctx.content);
  if (!info) return null;
  const entry: CachedCard = { info, at: Date.now() };
  if (ctx.messageRefIdx) cache.set(`ref:${ctx.messageRefIdx}`, entry);
  if (ctx.msgId) cache.set(`id:${ctx.msgId}`, entry);
  // Map 是插入有序的，超量就删最早的
  while (cache.size > CACHE_LIMIT * 2) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    cache.delete(oldest);
  }
  return info;
}

/** 用被引用消息的 ref_idx 找卡片。 */
export function findCardByRef(refIdx?: string): CardInfo | null {
  if (!refIdx) return null;
  return cache.get(`ref:${refIdx}`)?.info ?? null;
}

/** 最近一张卡片（机器人重启后为空）。 */
export function lastCard(): CardInfo | null {
  let latest: CachedCard | null = null;
  for (const entry of cache.values()) {
    if (!latest || entry.at >= latest.at) latest = entry;
  }
  return latest?.info ?? null;
}

/** 测试用：清空缓存。 */
export function clearCardCache(): void {
  cache.clear();
}

// ---------------- 命令 ----------------

interface CardRouter {
  register(command: {
    name: string;
    aliases?: string[];
    description: string;
    cooldownMs?: number;
    handler: (context: { ctx: MessageContext; rawArgs: string }) => Promise<string> | string;
  }): void;
}

/** 把一条视频排成一行：标题 · UP · 播放 · 时长。 */
function videoLine(video: BiliVideo, index: number): string {
  const parts = [video.author, `播放 ${formatCount(video.play)}`];
  if (video.duration) parts.push(video.duration);
  return `${index}. ${video.title} · ${parts.join(' · ')}\n   ${video.url}`;
}

/** 收到卡片消息时留一份，供「引用卡片 + /解析」找回原文；不消费消息。 */
export function createCardPlugin(): Plugin {
  return {
    name: 'cards',
    version: '1.0.0',
    onMessage: (ctx) => {
      if (isCardContent(ctx.content)) rememberCard(ctx);
      return false;
    },
  };
}

/** `/解析`：引用卡片消息后直接解析；也可以 `/解析 标题` 按标题搜。 */
export function registerCardCommands(
  router: CardRouter,
  search: (keyword: string, limit?: number) => Promise<BiliVideo[]> = searchBilibiliVideo,
): void {
  router.register({
    name: '解析',
    aliases: ['卡片解析', 'b站', 'parse'],
    description: '解析小程序卡片：引用那张卡片发 /解析；或 /解析 <标题> 按标题搜 B 站',
    cooldownMs: 3000,
    handler: async ({ ctx, rawArgs }) => {
      const keyword = String(rawArgs ?? '').trim();
      const card = keyword ? null : (findCardByRef(ctx.quotedRefIdx) ?? lastCard());

      if (!keyword && !card) {
        return '引用一张卡片（小程序分享）发 /解析，或直接 /解析 <标题> 去 B 站搜。';
      }

      const title = keyword || card!.title || card!.summary;
      if (!title) return '这张卡片没有标题，解析不出来。';

      const head: string[] = [];
      if (card) {
        const source = card.source ? `（${card.source}）` : '';
        head.push(`卡片：${card.title || card.summary || '（无标题）'}${source}`);
        if (!card.title && card.summary) head.push(`摘要：${card.summary}`);
      }

      if (card && !isBilibiliCard(card) && !keyword) {
        const lines = [...head, '这不是 B 站卡片，官方也没给跳转链接，只能看到这些。'];
        if (card.preview) lines.push(`封面：${card.preview}`);
        return lines.join('\n');
      }

      const videos = await findBilibiliVideos(title, search, 3);
      if (videos.length === 0) {
        return [...head, '按标题没搜到 B 站视频（可能是新视频、被限流，或标题太泛）。'].join('\n');
      }

      const best = titleScore(title, videos[0]!.title);
      const lines = [...head];
      if (best < 0.35) {
        lines.push(`按「${title}」没找到完全对得上的，下面这些是搜索结果：`);
      } else {
        lines.push(`B 站匹配：`);
      }
      lines.push(...videos.map((video, index) => videoLine(video, index + 1)));
      if (!keyword && card) lines.push('（官方卡片不带跳转链接，这是按标题反查的结果）');
      return lines.join('\n');
    },
  });
}
