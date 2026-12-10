import type { ButtonSpec } from '../messages';
import type { RichCommandResult } from '../router';

/**
 * 榜单统一渲染：markdown 正文 + 网页式按钮。
 *
 * 按钮走官方 actionType=2（指令按钮）：点一下把 `/命令 页码` 填进输入框并自动发送，
 * 效果就跟网页上的「下一页 / 返回列表」按钮一样，不需要注册 interaction 回调。
 */

export interface RankNav {
  /** 基础命令名（不含 /），翻页时发 `/命令 页码` */
  command: string;
  page: number;
  pages: number;
  /** 跨榜跳转：[按钮标签, 命令名(不含/)]；不传用默认榜单组 */
  jumps?: Array<[string, string]>;
}

/**
 * 常用榜单一键跳转，一行 4 个、两行放完。
 * 标签一律「图标 + 2 字」：QQ 客户端会把 emoji + 3 字以上的标签截成省略号。
 */
export const RANK_JUMPS: Array<[string, string]> = [
  ['🎃南瓜', '南瓜币'],
  ['⏱在线', '在线榜'],
  ['💀阵亡', '阵亡榜'],
  ['⚔击杀', '击杀榜'],
  ['👥玩家', '玩家列表'],
  ['🏆积分', '积分榜'],
  ['🏰公会', '公会 列表'],
  ['🔥战报', '公会战 排行'],
];

const NAV_STYLE = 1 as const;
const EDGE_STYLE = 3 as const;
const JUMP_STYLE = 4 as const;

/** 翻页行 + 跳转行；官方限制 keyboard 最多 5 行、每行最多 5 键 */
export function rankButtons(nav: RankNav): ButtonSpec[][] {
  const rows: ButtonSpec[][] = [];
  if (nav.pages > 1) {
    const row: ButtonSpec[] = [];
    const cmd = nav.command;
    const navButton = (id: string, label: string, page: number, style: 0 | 1 | 3 | 4): ButtonSpec => ({
      id, label, actionType: 2, data: `/${cmd} ${page}`, enter: true, reply: true, style,
    });
    if (nav.page > 1) {
      row.push(navButton('rank_first', '«首页', 1, EDGE_STYLE));
      row.push(navButton('rank_prev', '‹上页', nav.page - 1, NAV_STYLE));
    }
    row.push(navButton('rank_page', `${nav.page}/${nav.pages}`, nav.page, 0));
    if (nav.page < nav.pages) {
      row.push(navButton('rank_next', '下页›', nav.page + 1, NAV_STYLE));
      row.push(navButton('rank_last', '末页»', nav.pages, EDGE_STYLE));
    }
    rows.push(row);
  }

  const jumps = nav.jumps ?? RANK_JUMPS;
  for (let i = 0; i < jumps.length && rows.length < 5; i += 4) {
    rows.push(jumps.slice(i, i + 4).map(([label, command], j) => ({
      id: `jump_${i + j}`,
      label,
      actionType: 2 as const,
      data: `/${command}`,
      enter: true,
      reply: true,
      style: JUMP_STYLE,
    })));
  }
  return rows;
}

/** markdown 榜单正文：标题 / 统计引用 / 条目 / 分隔线 / 按钮引导 */
export function rankMarkdown(title: string, meta: string, lines: string[]): string {
  return ['# ' + title, '', '> ' + meta, '', ...lines, '', '---', '', '> 点下方按钮翻页 / 跳转榜单 👇'].join('\n');
}

/** 单条 markdown 条目：名字加粗、数值用等宽，扫码一眼能分清 */
export function rankLine(badge: string, name: string, detail: string): string {
  return `${badge} **${name}** \`${detail}\``;
}

export interface RankResultOptions {
  /** markdown 标题（含 emoji） */
  title: string;
  /** 统计行，如「共 15 人 · 第 1/2 页」 */
  meta: string;
  /** markdown 条目 */
  lines: string[];
  /** 无 markdown / 无按钮权限时的纯文本降级 */
  plain: string;
  nav: RankNav;
}

export function buildRankResult(options: RankResultOptions): RichCommandResult {
  return {
    markdown: rankMarkdown(options.title, options.meta, options.lines),
    plain: options.plain,
    buttons: rankButtons(options.nav),
  };
}
