import type { Scene } from '../../types';

export interface GroupConfigRow {
  groupOpenid: string;
  welcomeEnabled: boolean;
  welcomeText: string;
  note: string;
  /** 本群是否允许机器人接闲聊；null 表示跟随全局默认。 */
  chatEnabled: boolean | null;
  updatedAt: string;
}

export interface ScheduleRow {
  id: number;
  scene: Scene;
  openid: string;
  kind: 'at' | 'daily' | 'every';
  spec: string;
  content: string;
  enabled: boolean;
  nextRun: string;
  lastRun: string;
  createdBy: string;
  createdAt: string;
}

/** 后台筛定时任务的条件，全部可选。 */
export interface ScheduleFilter {
  scene?: Scene | '';
  kind?: 'at' | 'daily' | 'every' | '';
  /** true 只看启用，false 只看停用，null / undefined 全看 */
  enabled?: boolean | null;
  /** 按内容分类：morning / night / activity / text */
  contentType?: 'morning' | 'night' | 'activity' | 'text' | '';
  /** 只看某个活动的提醒（content = activity:<id>:<stage>） */
  activityId?: number;
  /** 匹配内容或 openid */
  keyword?: string;
}

/** 定时任务概况（后台统计卡用）。 */
export interface ScheduleOverview {
  total: number;
  enabled: number;
  disabled: number;
  atCount: number;
  dailyCount: number;
  everyCount: number;
  /** 24 小时内待执行 */
  soon: number;
  /** 最近一次将执行的时间 */
  nextAt: string;
}

/** 活动状态：报名中 → 报名截止 → 进行中 → 已结束；取消是终态。 */
export type ActivityStatus = 'open' | 'closed' | 'ongoing' | 'finished' | 'canceled';

/** 报名状态：正常报名 / 候补 / 已到场 / 缺席 / 已取消。 */
export type ActivitySignupStatus = 'signed' | 'waitlist' | 'present' | 'absent' | 'canceled';

/** 群活动：一次副本团、比赛、观影会之类，带报名和提醒。 */
export interface ActivityRow {
  id: number;
  groupOpenid: string;
  title: string;
  description: string;
  /** 开始时间（本地时间字符串 YYYY-MM-DD HH:mm:ss） */
  startAt: string;
  /** 结束时间，空表示按开始后 2 小时估算 */
  endAt: string;
  /** 报名截止时间，空表示到开始为止 */
  signupUntil: string;
  /** 名额上限，0 = 不限 */
  capacity: number;
  status: ActivityStatus;
  /** 提前提醒分钟数，逗号分隔，如 "30,5" */
  remindBefore: string;
  /** 1 = 通知与开始提醒带 @全体成员（需要 Markdown 能力） */
  mentionAll: number;
  /** 通知卡片时间行显隐，3 位依次为 开始 / 结束 / 截止，缺省 '111' 全显示 */
  showDetail?: string;
  /** 报名选项 JSON（SignupOption[]），空表示默认 参赛 / 旁观 / 评委 */
  signupOptions?: string;
  createdBy: string;
  /** 已群发通知次数 */
  notifyCount: number;
  createdAt: string;
}

/** 活动模板：只存相对信息（时长 / 名额 / 提醒），一键复用时再配具体时间。 */
export interface ActivityTemplateRow {
  id: number;
  groupOpenid: string;
  name: string;
  title: string;
  description: string;
  /** 活动时长（分钟） */
  durationMin: number;
  capacity: number;
  remindBefore: string;
  mentionAll: number;
  /** 报名选项 JSON（SignupOption[]） */
  signupOptions?: string;
  createdBy: string;
  useCount: number;
  createdAt: string;
}


/**
 * 图库：早安 / 晚安配图池。
 * `path` 要么是完整 https 外链，要么是本站相对路径（/greetings/xxx.webp），
 * 后者发送时拼上「媒体基址」，所以换域名只改一处设置。
 */
export interface GreetingImageRow {
  id: number;
  /** morning / night / both（both = 早晚都能用） */
  kind: GreetingKind;
  path: string;
  /** 媒体类型：image / video / audio / file（图库不只存图片，视频 / 语音 / 文件也记） */
  mediaType: string;
  /** 原始文件名 / 链接标题（上传时的文件名，外链取路径末段） */
  name: string;
  /** 链接型条目（QQ 附件链接）的预计过期时间（'YYYY-MM-DD HH:mm:ss'）；本地文件为空串 */
  expiresAt: string;
  width: number;
  height: number;
  bytes: number;
  enabled: number;
  useCount: number;
  lastUsedAt: string;
  createdBy: string;
  createdAt: string;
}

export type GreetingKind = 'morning' | 'night' | 'both' | 'media';

/** 消息记录里出现过的图片附件（图库「历史资源」候选）：一条 = 一个图片 url。 */
/** 按 contentType / 文件名把附件归成 image / video / audio / file（图库媒体类型）。 */
export function historyMediaType(contentType: string, name: string): string {
  const ct = String(contentType ?? '').toLowerCase();
  if (ct.startsWith('image/')) return 'image';
  if (ct.startsWith('video/')) return 'video';
  if (ct.startsWith('audio/')) return 'audio';
  const ext = /\.[a-z0-9]+$/i.exec(String(name ?? '').split(/[?#]/)[0] ?? '');
  const e = (ext ? ext[0] : '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|avif|heic)$/.test(e)) return 'image';
  if (/\.(mp4|mov|m4v|webm|mkv|avi|flv)$/.test(e)) return 'video';
  if (/\.(mp3|wav|ogg|m4a|aac|flac|amr|silk)$/.test(e)) return 'audio';
  if (ct) return 'file';
  return 'file';
}

export interface HistoryImageAttachment {
  url: string;
  /** 媒体类型：image / video / audio / file */
  mediaType: string;
  filename: string;
  contentType: string;
  width: number;
  height: number;
  size: number;
  /** 本地缓存的相对路径（/msg-media/xxx.jpg）；收到时预下载成功的才有 */
  local: string;
  /** 来源消息 id / 场景 / 群 / 发送者 / 时间 */
  messageId: string;
  scene: string;
  groupOpenid: string;
  groupName: string;
  authorName: string;
  receivedAt: string;
}


export interface ActivitySignupRow {
  id: number;
  activityId: number;
  openid: string;
  name: string;
  note: string;
  /** 逗号分隔的报名选项标签（多选），空 = 老数据按「参赛」处理 */
  options?: string;
  status: ActivitySignupStatus;
  signedAt: string;
}

/** 单个活动的出勤统计。 */
export interface ActivityStats {
  activity: ActivityRow;
  /** 有效报名（含到场、缺席） */
  signed: number;
  waitlist: number;
  present: number;
  absent: number;
  canceled: number;
  /** 出勤率 0~1，按「到场 / 有效报名」算 */
  rate: number;
}

/** 「MC工具与资源 · 资源导航」的一条资源。 */
export interface McResourceRow {
  id: number;
  title: string;
  url: string;
  description: string;
  category: string;
  /** 搜索标签，逗号分隔 */
  tags: string;
  /** 手填 emoji 图标；留空则自动拉站点 favicon */
  icon: string;
  /** 是否开源项目 */
  oss: boolean;
  /** 排序：小的在前 */
  sort: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 新增 / 修改资源时的输入。 */
export interface McResourceInput {
  title: string;
  url: string;
  description: string;
  category: string;
  tags: string;
  icon: string;
  oss: boolean;
  sort: number;
  enabled: boolean;
}
