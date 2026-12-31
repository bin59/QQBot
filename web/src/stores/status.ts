/**
 * 概览状态：连接状态 / 运行时长 / 各表计数 / 运行配置。
 * 顶部状态点、概览页、参数设置页、运行配置页共用同一份数据，只加载一次。
 */
import { computed, reactive, ref } from 'vue';
import { api } from '@/api/client';
import { showAlert } from '@/stores/session';

export interface BotConfig {
  appId?: string;
  apiBase?: string;
  httpHost?: string;
  httpPort?: number;
  authEnabled?: boolean;
  intentNames?: string[];
  shard?: number | string;
  commandPrefix?: string;
  logLevel?: string;
  db?: { enabled?: boolean; host?: string; port?: number; database?: string; tablePrefix?: string };
  mc?: { defaultJava?: number; defaultBedrock?: number };
  allowedGroups?: string[];
  adminUsers?: string[];
  welcomeEnabled?: boolean;
  dryRun?: boolean;
  [key: string]: unknown;
}

export interface OverviewData {
  connected: boolean;
  uptimeMs: number;
  eventCount: number;
  commandCount: number;
  checkinCount: number;
  countdownCount: number;
  messageCount?: number;
  memberCount?: number;
  logCount?: number;
  mcBindingCount?: number;
  config: BotConfig;
}

export const status = reactive({
  connected: false,
  loaded: false,
  uptimeMs: 0,
  eventCount: 0,
  commandCount: 0,
  checkinCount: 0,
  countdownCount: 0,
  messageCount: 0,
  memberCount: 0,
  logCount: 0,
  mcBindingCount: 0,
  config: {} as BotConfig,
});

let statusSeq = 0;

export async function loadOverview(): Promise<void> {
  const seq = ++statusSeq;
  try {
    const data = await api<OverviewData & { config: BotConfig }>('/api/overview');
    if (seq !== statusSeq) return;
    status.connected = !!data.connected;
    status.uptimeMs = Number(data.uptimeMs) || 0;
    status.eventCount = Number(data.eventCount) || 0;
    status.commandCount = Number(data.commandCount) || 0;
    status.checkinCount = Number(data.checkinCount) || 0;
    status.countdownCount = Number(data.countdownCount) || 0;
    status.messageCount = Number(data.messageCount) || 0;
    status.memberCount = Number(data.memberCount) || 0;
    status.logCount = Number(data.logCount) || 0;
    status.mcBindingCount = Number(data.mcBindingCount) || 0;
    status.config = data.config || {};
    status.loaded = true;
  } catch (error) {
    if (seq === statusSeq) showAlert((error as Error).message, 'err');
  }
}

/** 运行配置（只读，脱敏）→ 「名称 / 值」两列清单，概览与运行配置页共用。 */
export const configItems = computed<[string, string][]>(() => {
  const c = status.config;
  if (!c || !c.appId) return [];
  return [
    ['AppID', String(c.appId)],
    ['接口域名', String(c.apiBase)],
    ['HTTP 监听', `${c.httpHost}:${c.httpPort}`],
    ['访问校验', c.authEnabled ? '已开启' : '未开启'],
    ['事件订阅', (c.intentNames || []).join(', ')],
    ['分片', String(c.shard || '默认')],
    ['命令前缀', String(c.commandPrefix)],
    ['日志级别', String(c.logLevel)],
    ['数据库', c.db && c.db.enabled ? `${c.db.host}:${c.db.port}/${c.db.database}` : '未启用'],
    ['表前缀', c.db ? String(c.db.tablePrefix) : '—'],
    ['MC 默认名额', c.mc ? `Java ${c.mc.defaultJava} / 基岩 ${c.mc.defaultBedrock}` : '—'],
    ['群白名单', (c.allowedGroups || []).length ? (c.allowedGroups || []).join(', ') : '（空，不限制）'],
    ['管理员', (c.adminUsers || []).length ? `${(c.adminUsers || []).length} 人（见 .env 配置）` : '（空）'],
    ['入群欢迎', c.welcomeEnabled ? '开启' : '关闭'],
    ['运行模式', c.dryRun ? 'dry-run' : '正常'],
  ];
});

// ---- 功能模块总览（单一事实来源：GET /api/modules，运行配置页用） ----
export interface ModuleInfo {
  id: string;
  title: string;
  counts: { commands: number; apiPatterns: number; tabs: number; scripts: number; tables: number };
}

export const moduleSummary = ref('');
export const moduleRows = ref<ModuleInfo[]>([]);

export async function loadModules(): Promise<void> {
  try {
    const data = await api<{
      totals?: Record<string, number>;
      modules?: ModuleInfo[];
      errors?: string[];
    }>('/api/modules');
    const t = data.totals || {};
    moduleSummary.value = `共 ${t.modules || 0} 个模块 · ${t.commands || 0} 条命令 · ${t.tabs || 0} 个后台页 · ${t.scripts || 0} 个前端脚本 · ${t.tables || 0} 张表`
      + (data.errors && data.errors.length ? ` · ⚠ ${data.errors.length} 项架构不一致` : ' · ✅ 架构校验通过');
    moduleRows.value = data.modules || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
