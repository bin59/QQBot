
/**
 * Q 群成员名单拉取（qun.qq.com/member.html 那一套接口）。
 *
 * 机器人自己的库只认 OpenID，官方消息事件里也拿不到 QQ 号；而 Q 群管家（qun.qq.com）
 * 的成员管理页是登录态下的网页接口，能给出 **QQ 号 + 群名片 + 入群时间 + 最后发言 + 身份**，
 * 正好补上档案缺的那半截。这里只做「取数 + 解析 + 归一」，不碰数据库、不碰页面。
 *
 * 两条取数路径：
 *   1. 服务端直连：把浏览器里 qun.qq.com 的 Cookie 贴进来，按群号分页拉全员（最省事）。
 *   2. 页面粘贴：把成员页「全选复制」得到的表格文本 / 导出的 CSV / 控制台里 JSON.stringify 的结果贴进来。
 *
 * 接口：POST https://qun.qq.com/cgi-bin/qun_mgr/search_group_members
 *   form: gc=群号&st=起始&end=结束&sort=0&bkn=bkn
 *   Cookie 里要有 uin / skey（p_skey 有更好），bkn 由 skey 算出来。
 */

export interface QunMember {
  /** QQ 号 */
  uin: string;
  /** QQ 昵称 */
  nickname: string;
  /** 群名片（没设就是空） */
  card: string;
  /** 0 成员 / 1 管理员 / 2 群主 */
  role: number;
  /** 入群时间 'YYYY-MM-DD HH:mm:ss'，未知为 null */
  joinAt: string | null;
  /** 群内最后发言时间，未知为 null */
  lastSpeakAt: string | null;
  /** 群等级（活跃等级） */
  level: number;
  /** 群积分 */
  points: number;
}

export interface QunPullResult {
  total: number;
  members: QunMember[];
  /** 群号，回显用 */
  groupCode: string;
  /** 结果为 0 或不完整时，接口原话（ec / count / keys / body 片段） */
  debug: string;
}

export type QunFetch = (input: string, init: Record<string, unknown>) => Promise<{
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}>;

export const ENDPOINT = 'https://qun.qq.com/cgi-bin/qun_mgr/search_group_members';
/** 网页端一页的条数：`st=0&end=40` 是**闭区间**，一次正好 41 个人 */
export const PAGE_SIZE = 41;
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

/** skey → bkn（QQ 网页接口那套老算法：djb2 变种，最后抹掉符号位）。 */


