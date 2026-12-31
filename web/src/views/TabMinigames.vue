<!-- 小游戏中心：总览 / 赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 成就 / 钓鱼 / 抽卡 / 成语 / 真心话 / 塔罗 / 骰子 / 海龟汤 / 戳一戳 / 心动物语 / 运势（原 play.ts） -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';

interface GroupRow { groupOpenid: string; name?: string; displayName?: string; }
interface UsageRow { command: string; count: number; }

// ---------- 子页签 ----------
const MG_TITLES: Record<string, string> = {
  overview: '总览', race: '赛马押注', wheel: '幸运转盘', bomb: '数字炸弹',
  vote: '群投票', pet: '群宠物', bond: '结缘', achievement: '成就徽章',
  fish: '钓鱼', gacha: '抽卡', idiom: '成语接龙', truth: '真心话',
  tarot: '每日塔罗', dice: '骰子猜拳', soup: '海龟汤', poke: '戳一戳',
  love: '心动物语', fortune: '运势抽签',
};
const MG_ENTRIES = [
  { sub: 'race', icon: '🐎', title: '赛马押注', cmd: '/赛马 · /押注' },
  { sub: 'wheel', icon: '🎡', title: '幸运转盘', cmd: '/转盘' },
  { sub: 'bomb', icon: '💣', title: '数字炸弹', cmd: '/数字炸弹' },
  { sub: 'vote', icon: '🗳', title: '群投票', cmd: '/投票' },
  { sub: 'pet', icon: '🐾', title: '群宠物', cmd: '/宠物 · /喂宠物' },
  { sub: 'bond', icon: '💞', title: '结缘', cmd: '/结缘' },
  { sub: 'achievement', icon: '🏅', title: '成就徽章', cmd: '/成就' },
  { sub: 'fish', icon: '🎣', title: '钓鱼', cmd: '/钓鱼' },
  { sub: 'gacha', icon: '🃏', title: '抽卡', cmd: '/抽卡' },
  { sub: 'idiom', icon: '📖', title: '成语接龙', cmd: '/成语' },
  { sub: 'truth', icon: '💬', title: '真心话', cmd: '/真心话' },
  { sub: 'tarot', icon: '🔮', title: '每日塔罗', cmd: '/塔罗' },
  { sub: 'dice', icon: '🎲', title: '骰子猜拳', cmd: '/骰子 · /猜拳 · /硬币' },
  { sub: 'soup', icon: '🕵️', title: '海龟汤', cmd: '/海龟汤' },
  { sub: 'poke', icon: '👆', title: '戳一戳', cmd: '官方 nudge' },
  { sub: 'love', icon: '💞', title: '心动物语', cmd: '/心动物语' },
  { sub: 'fortune', icon: '🌙', title: '运势抽签', cmd: '/运势 · /抽签' },
];
const MG_CMD_MAP: Record<string, string[]> = {
  race: ['赛马', '押注'], wheel: ['转盘'], bomb: ['数字炸弹'], vote: ['投票'],
  pet: ['宠物', '喂宠物'], bond: ['结缘'], achievement: ['成就'],
  fish: ['钓鱼'], gacha: ['抽卡'], idiom: ['成语'], truth: ['真心话'],
  tarot: ['塔罗'], dice: ['骰子', '猜拳', '硬币', '随机数'],
  soup: ['海龟汤'], poke: ['戳一戳'], love: ['心动物语'], fortune: ['运势', '抽签', '一言'],
};

function mgSavedSub(): string {
  try {
    const saved = localStorage.getItem('qqbot.mgSub');
    if (saved && MG_TITLES[saved]) return saved;
  } catch { /* ignore */ }
  const deep = new URLSearchParams(window.location.search).get('mgsub');
  return deep && MG_TITLES[deep] ? deep : 'overview';
}

const mg = reactive({
  sub: mgSavedSub(),
  catalog: null as any,
  counts: {} as Record<string, number>,
  usage: [] as UsageRow[],
  over: null as any,
});
const mgStatus = computed(() => `${MG_ENTRIES.length} 个小游戏 · 数据来自 MySQL`);

function mgUsageCount(cmds: string[]): number {
  let total = 0;
  for (const row of mg.usage || []) if (cmds.indexOf(row.command) >= 0) total += Number(row.count) || 0;
  return total;
}
function mgUsageText(cmds: string[]): string {
  const n = mgUsageCount(cmds);
  return n ? `近期调用 ${n} 次` : '近期暂无调用';
}
function entryUsage(sub: string): string {
  return mgUsageText(MG_CMD_MAP[sub] || []);
}
function switchSub(sub: string): void {
  if (!MG_TITLES[sub]) sub = 'overview';
  mg.sub = sub;
  try { localStorage.setItem('qqbot.mgSub', sub); } catch { /* ignore */ }
  loadMiniGamesSub(sub);
}

// ---------- 总览：玩法播报配置 ----------
const funCfg = reactive({
  digestEnabled: true,
  digestTime: '12:00',
  guideTitle: '',
  guideIntro: '',
  fishLimit: '' as string | number,
  gachaCost: '' as string | number,
  gachaLimit: '' as string | number,
  groups: [] as GroupRow[],
  picked: [] as string[],
  hint: '',
  digestState: '—',
});
function groupLabel(g: GroupRow): string {
  return g.displayName || g.name || `群 ${g.groupOpenid.slice(-6)}`;
}
async function loadFunDigestConfig(): Promise<void> {
  try {
    const settingsRes = await api<any>('/api/settings');
    const cfg = (settingsRes.settings && settingsRes.settings.funDigest) || {};
    const guide = (settingsRes.settings && settingsRes.settings.guide) || {};
    funCfg.digestEnabled = Boolean(cfg.enabled);
    funCfg.digestTime = cfg.time || '12:00';
    funCfg.guideTitle = guide.title || '';
    funCfg.guideIntro = guide.intro || '';
    const games = (settingsRes.settings && settingsRes.settings.games) || {};
    if (games.fishDailyLimit !== undefined) funCfg.fishLimit = games.fishDailyLimit;
    if (games.gachaCost !== undefined) funCfg.gachaCost = games.gachaCost;
    if (games.gachaDailyLimit !== undefined) funCfg.gachaLimit = games.gachaDailyLimit;
    funCfg.picked = (cfg.groups || []).slice();
    const data = await api<{ groups?: GroupRow[] }>('/api/groups');
    funCfg.groups = data.groups || [];
    if (!funCfg.picked.length && cfg.groups && cfg.groups.length) funCfg.picked = cfg.groups.slice();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function readGames(): Record<string, number> {
  const out: Record<string, number> = {};
  if (funCfg.fishLimit !== '' && out.fishDailyLimit === undefined) out.fishDailyLimit = Number(funCfg.fishLimit);
  if (funCfg.gachaCost !== '' && out.gachaCost === undefined) out.gachaCost = Number(funCfg.gachaCost);
  if (funCfg.gachaLimit !== '' && out.gachaDailyLimit === undefined) out.gachaDailyLimit = Number(funCfg.gachaLimit);
  return out;
}
async function saveFunConfig(): Promise<void> {
  const payload = {
    funDigest: {
      enabled: funCfg.digestEnabled,
      time: funCfg.digestTime.trim(),
      groups: funCfg.picked.slice(),
    },
    guide: {
      title: funCfg.guideTitle.trim(),
      intro: funCfg.guideIntro.trim(),
    },
    games: readGames(),
  };
  try {
    await api('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
    funCfg.hint = `已保存：${payload.funDigest.enabled ? `每天 ${payload.funDigest.time} 发到 ${payload.funDigest.groups.length} 个群` : '播报已关闭'} · 钓鱼/抽卡参数已生效`;
    void loadFunCore();
  } catch (error) {
    funCfg.hint = (error as Error).message;
    showAlert((error as Error).message, 'err');
  }
}
async function sendFunDigestNow(): Promise<void> {
  const picked = funCfg.picked.slice();
  if (!picked.length) { showAlert('先在下面勾选要发送的群（记得点保存）', 'err'); return; }
  try {
    const result = await api<{ sent: number; failed?: string[] }>('/api/fun/digest/send', { method: 'POST', body: JSON.stringify({ groups: picked }) });
    funCfg.hint = `已发送到 ${result.sent} 个群${result.failed && result.failed.length ? `，失败 ${result.failed.length} 个` : ''}`;
    void loadFunCore();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 总览：核心统计 ----------
const over = computed<any>(() => mg.over || {});
const overStats = computed<any>(() => over.value.stats || {});
async function loadFunCore(): Promise<void> {
  try {
    const data = await api<any>('/api/fun/overview');
    mg.over = data;
    const digest = data.digest || {};
    let label = digest.label || '—';
    if (digest.lastDate) label += ` · 上次发送 ${digest.lastDate}`;
    funCfg.digestState = label;
    await Promise.all([loadFunRaceBets(), loadFunVotes(), loadFunPets(), loadFunBonds(), loadFunWheel()]);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 目录 ----------
async function loadMiniGamesCatalog(): Promise<void> {
  try {
    const data = await api<any>('/api/minigames/overview');
    mg.catalog = data.catalog || {};
    mg.counts = data.counts || {};
    mg.usage = data.usage || [];
    const games = (data.settings && data.settings.games) || {};
    if (games.fishDailyLimit !== undefined) funCfg.fishLimit = games.fishDailyLimit;
    if (games.gachaCost !== undefined) funCfg.gachaCost = games.gachaCost;
    if (games.gachaDailyLimit !== undefined) funCfg.gachaLimit = games.gachaDailyLimit;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 赛马 ----------
const race = reactive({
  info: null as any,
  bets: [] as any[],
  horses: [] as any[],
});
async function loadFunRaceBets(): Promise<void> {
  try {
    const data = await api<any>('/api/fun/race');
    race.horses = data.horses || [];
    race.bets = data.bets || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
const raceInfo = computed(() => over.value.race || {});
function horseOf(horseId: number): any {
  return race.horses.find((h) => Number(h.id) === Number(horseId)) || {};
}

// ---------- 转盘 ----------
const wheel = reactive({ rows: [] as any[] });
async function loadFunWheel(): Promise<void> {
  try {
    const data = await api<{ rows?: any[] }>('/api/fun/wheel?limit=50');
    wheel.rows = data.rows || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
const wheelInfo = computed<any>(() => (mg.catalog && mg.catalog.wheel) || over.value.wheel || null);
const wheelPrizes = computed<any[]>(() => (wheelInfo.value && wheelInfo.value.prizes) || []);

// ---------- 炸弹 / 投票 / 宠物 / 结缘 ----------
const bombs = ref<any[]>([]);
const votes = ref<any[]>([]);
const pets = ref<any[]>([]);
const bonds = ref<any[]>([]);
async function loadMgBombs(): Promise<void> {
  try {
    const data = await api<{ rows?: any[] }>('/api/fun/bombs');
    bombs.value = data.rows || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadFunVotes(): Promise<void> {
  try {
    const data = await api<{ rows?: any[] }>('/api/fun/votes?limit=10');
    votes.value = data.rows || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadFunPets(): Promise<void> {
  try {
    const data = await api<{ rows?: any[] }>('/api/fun/pets?limit=100');
    pets.value = data.rows || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadFunBonds(): Promise<void> {
  try {
    const data = await api<{ rows?: any[] }>('/api/fun/bonds?limit=100');
    bonds.value = data.rows || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
const petInfo = computed<any>(() => over.value.pet || {});
const petHint = computed(() => petInfo.value
  ? `每群一只，喂一次 +${petInfo.value.feedExp ?? 5} 经验，冷却 ${petInfo.value.cooldownSec ?? 60} 秒 · 形态：${((petInfo.value.forms || []).join(' → ')) || '—'}`
  : '');
const achievements = computed<any[]>(() => over.value.achievements || []);

// ---------- 目录渲染型子页 ----------
const fishCat = computed<any>(() => (mg.catalog && mg.catalog.fish) || null);
const fishStat = computed(() => fishCat.value ? `钓鱼档案 ${mg.counts.game_stats || 0} 人 · ${mgUsageText(['钓鱼'])}` : '');
const gachaCat = computed<any>(() => (mg.catalog && mg.catalog.gacha) || null);
const gachaStat = computed(() => `累计 ${mg.counts.gacha_logs || 0} 次 · ${mgUsageText(['抽卡'])}`);
const idiomCat = computed<any>(() => (mg.catalog && mg.catalog.idiom) || null);
const truthCat = computed<any>(() => (mg.catalog && mg.catalog.truth) || null);
const tarotCat = computed<any>(() => (mg.catalog && mg.catalog.tarot) || null);
const diceUsage = computed<UsageRow[]>(() => (mg.usage || []).filter((row) => ['骰子', '猜拳', '硬币', '随机数'].indexOf(row.command) >= 0));

// ---------- 海龟汤 ----------
function num(v: unknown): string {
  return String(Math.max(0, Math.trunc(Number(v) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
const soup = reactive({
  cfg: {
    enabled: true,
    aiJudge: true,
    maxQuestions: 30,
    maxHints: 3,
    rewardPoints: 15,
    cooldownSec: 3,
  },
  stateText: '—',
  hint: '',
  stats: {} as any,
  lib: {} as any,
  aiReady: true,
  blockedInput: '',
  blockedRows: [] as any[],
  blockedSummary: '—',
  blockedHint: '',
  libCount: '—',
  libStatHint: '—',
  available: '—',
  blockedStatHint: '—',
  games: [] as any[],
  gamesStatus: '',
  gamesDay: '',
  gamesHint: '',
  libRows: [] as any[],
  libQ: '',
  libPage: 1,
  libSize: 20,
  libTotal: 0,
  libError: '',
  puzzle: null as any,
  searchId: '',
});
function soupStatusLabel(status: string): { text: string; cls: string } {
  if (status === 'playing') return { text: '进行中', cls: 'green' };
  if (status === 'solved') return { text: '已猜中', cls: 'orange' };
  if (status === 'revealed') return { text: '已揭底', cls: '' };
  if (status === 'abandoned') return { text: '已放弃', cls: 'ghost' };
  return { text: status || '—', cls: '' };
}
function soupSceneLabel(sceneKey: string): string {
  const key = String(sceneKey || '');
  if (key.startsWith('group:')) return key.slice(6);
  if (key.startsWith('c2c:')) return `私聊 · ${key.slice(4, 12)}…`;
  return key || '—';
}
async function loadSoup(): Promise<void> {
  try {
    const data = await api<any>('/api/soup/overview');
    const s = data.settings || {};
    soup.cfg.enabled = s.enabled !== false;
    soup.cfg.aiJudge = s.aiJudge !== false;
    soup.cfg.maxQuestions = s.maxQuestions ?? 30;
    soup.cfg.maxHints = s.maxHints ?? 3;
    soup.cfg.rewardPoints = s.rewardPoints ?? 15;
    soup.cfg.cooldownSec = s.cooldownSec ?? 3;
    soup.stats = data.stats || {};
    soup.lib = data.library || {};
    soup.aiReady = Boolean(data.aiReady);
    soup.stateText = (s.enabled === false ? '已关闭' : '开启中') + (data.aiReady ? '' : ' · 没配大模型（裁判 / 猜底只能走本地判断）');
    soup.libStatHint = `${Object.keys(soup.lib.bySource || {}).length || 0} 个开源题库 · 简单 ${soup.lib.byDifficulty?.['1'] ? num(soup.lib.byDifficulty['1']) : 0} / 中等 ${soup.lib.byDifficulty?.['2'] ? num(soup.lib.byDifficulty['2']) : 0} / 烧脑 ${soup.lib.byDifficulty?.['3'] ? num(soup.lib.byDifficulty['3']) : 0}`;
    soup.libCount = num(soup.lib.total || 0);
    soup.hint = '';
    soup.blockedInput = (s && s.blocked ? s.blocked : []).join(', ');
    const blockedIds = s && s.blocked ? s.blocked : [];
    const blockedCount = (data.blocked && data.blocked.count) || blockedIds.length;
    const available = (data.blocked && data.blocked.available !== undefined) ? data.blocked.available : (Number(soup.lib.total || 0) - blockedCount);
    soup.available = num(available);
    soup.blockedStatHint = `已屏蔽 ${num(blockedCount)} 道 · 题库 ${num(soup.lib.total || 0)} 道`;
    soup.blockedSummary = `已屏蔽 ${num(blockedCount)} 道 · 可用 ${num(available)} 道（上限 ${num((data.blocked && data.blocked.max) || 5000)}）`;
    void loadSoupBlockedList();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadSoupBlockedList(): Promise<void> {
  try {
    const data = await api<{ rows?: any[]; total?: number }>('/api/soup/blocked?limit=200');
    soup.blockedRows = data.rows || [];
  } catch { /* 列表加载失败不影响配置 */ }
}
function soupBlockedHint(text: string, isErr?: boolean): void {
  soup.blockedHint = text || '';
  if (isErr) showAlert(text, 'err');
}
async function saveSoupBlocked(): Promise<void> {
  const text = String(soup.blockedInput || '').trim();
  if (!text) { soupBlockedHint('要屏蔽哪些题？先填题号再保存（全部解禁要点右边的按钮）', true); return; }
  try {
    const data = await api<any>('/api/soup/block', { method: 'POST', body: JSON.stringify({ ids: text }) });
    await loadSoup();
    await loadSoupLibrary();
    soupBlockedHint(`已保存 ✅ 现在共屏蔽 ${num(data.blockedCount)} 道，可用 ${num(data.available)} 道（新增 ${data.added || 0} 道）`);
  } catch (error) {
    soupBlockedHint((error as Error).message, true);
  }
}
async function clearSoupBlocked(): Promise<void> {
  if (!await uiConfirm('把屏蔽 / 下架的题号全部解禁？（所有题都会重新能被抽到）')) return;
  try {
    const data = await api<any>('/api/soup/unblock', { method: 'POST', body: JSON.stringify({ all: true }) });
    await loadSoup();
    await loadSoupLibrary();
    soupBlockedHint(`已全部解禁 ✅ 可用 ${num(data.available)} 道`);
  } catch (error) {
    soupBlockedHint((error as Error).message, true);
  }
}
async function toggleSoupBlock(id: number, unblock: boolean): Promise<void> {
  try {
    const data = await api<any>(unblock ? '/api/soup/unblock' : '/api/soup/block', {
      method: 'POST',
      body: JSON.stringify({ ids: [Number(id)] }),
    });
    await loadSoup();
    await loadSoupLibrary();
    soupBlockedHint(`${unblock ? '已解禁 #' : '已屏蔽 #'}${id} · 现在共屏蔽 ${num(data.blockedCount)} 道`);
  } catch (error) {
    soupBlockedHint((error as Error).message, true);
  }
}
async function saveSoupConfig(): Promise<void> {
  const payload = {
    soup: {
      enabled: soup.cfg.enabled,
      aiJudge: soup.cfg.aiJudge,
      maxQuestions: Number(soup.cfg.maxQuestions) || 0,
      maxHints: Number(soup.cfg.maxHints) || 0,
      rewardPoints: Number(soup.cfg.rewardPoints) || 0,
      cooldownSec: Number(soup.cfg.cooldownSec) || 0,
    },
  };
  try {
    await api('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
    await loadSoup();
    soup.hint = '已保存 ✅ 立即生效';
  } catch (error) {
    soup.hint = (error as Error).message;
    showAlert((error as Error).message, 'err');
  }
}
async function loadSoupGames(): Promise<void> {
  try {
    const params = new URLSearchParams();
    if (soup.gamesStatus) params.set('status', soup.gamesStatus);
    if (soup.gamesDay) params.set('day', soup.gamesDay);
    params.set('limit', '30');
    const data = await api<any>(`/api/soup/games?${params.toString()}`);
    soup.games = data.rows || [];
    soup.gamesHint = `共 ${num(data.total || 0)} 局，显示最近 ${(data.rows || []).length} 局`;
  } catch (error) {
    soup.games = [];
    soup.gamesHint = (error as Error).message;
  }
}
async function showSoupPuzzle(id: number | string): Promise<void> {
  try {
    const row = await api<any>(`/api/soup/puzzle?id=${encodeURIComponent(id)}`);
    soup.puzzle = row;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function closeSoupPuzzle(): void {
  soup.puzzle = null;
}
async function togglePuzzleBlock(): Promise<void> {
  const row = soup.puzzle;
  if (!row) return;
  await toggleSoupBlock(row.id, Boolean(row.blocked));
  closeSoupPuzzle();
}
async function loadSoupLibrary(): Promise<void> {
  const params = new URLSearchParams();
  params.set('limit', String(soup.libSize));
  params.set('offset', String((soup.libPage - 1) * soup.libSize));
  if (soup.libQ) params.set('q', soup.libQ);
  try {
    const data = await api<any>(`/api/soup/search?${params.toString()}`);
    soup.libTotal = Number(data.total || 0);
    soup.libRows = data.rows || [];
    soup.libError = '';
    const pages = Math.max(1, Math.ceil(soup.libTotal / soup.libSize));
    if (soup.libPage > pages) soup.libPage = pages;
  } catch (error) {
    soup.libRows = [];
    soup.libError = (error as Error).message;
  }
}
function searchSoupLibrary(): void {
  soup.libQ = soup.libQ.trim();
  soup.libPage = 1;
  void loadSoupLibrary();
}
function searchSoupById(): void {
  const id = Number(String(soup.searchId || '').trim());
  if (!Number.isFinite(id) || id < 1) { showAlert('填正确的题号（1 ~ 题库总数）', 'err'); return; }
  void showSoupPuzzle(Math.trunc(id));
}
function reloadSoup(): void {
  void loadSoup();
  void loadSoupGames();
  void loadSoupLibrary();
}

// ---------- 戳一戳 ----------
const poke = reactive({
  settings: null as any,
  stats: null as any,
  categories: [] as any[],
  streaks: [] as any[],
  groups: [] as GroupRow[],
  disabledCategories: [] as string[],
  cfg: {
    enabled: true,
    cooldownSec: 5,
    streakWindowSec: 30,
    groupRateLimit: 12,
    streakEnabled: true,
    rareEnabled: true,
    streakMuteEnabled: true,
    streakMuteCount: 10,
    streakMuteSeconds: 180,
  },
  pickedGroups: [] as string[],
  stateText: '—',
  saveHint: '',
  lib: { rows: [] as any[], total: 0, page: 1, size: 20, cat: '', status: '', q: '', active: 0, hint: '' },
  blocked: [] as any[],
  previewName: '',
  previewCount: 1,
  previewResult: null as any,
  customInput: '',
  customHint: '最多 200 条',
});
const pokePickedGroupsSet = computed(() => new Set(poke.pickedGroups));
const pokeGroupsAll = computed<any[]>(() => {
  const picked = new Set(poke.pickedGroups);
  const known = new Set(poke.groups.map((g) => g.groupOpenid));
  const extra = [...picked].filter((id) => !known.has(id))
    .map((id) => ({ groupOpenid: id, displayName: `未知群 ${id.slice(-6)}` }));
  return poke.groups.concat(extra);
});
function pokeGroupsHint(): string {
  return poke.pickedGroups.length ? `已选 ${poke.pickedGroups.length} 个群` : '未勾选 = 所有群生效';
}
const pokeStatTotal = computed(() => poke.stats ? String(poke.stats.total - poke.stats.custom) : '—');
const pokeStatActiveHint = computed(() => poke.stats ? `可用 ${poke.stats.active} 条 · 屏蔽 ${poke.stats.blocked} 条` : '—');
const pokeStatEnabled = computed(() => poke.stats ? String(poke.stats.active) : '—');
const pokeStatCategoriesHint = computed(() => {
  if (!poke.stats) return '—';
  const enabledCats = poke.categories.filter((c: any) => c.enabled).length;
  return `启用 ${enabledCats} / ${poke.categories.length} 个分类`;
});
const pokeStatCustom = computed(() => poke.stats ? String(poke.stats.custom) : '—');
const pokeStatBlockedHint = computed(() => poke.stats ? `屏蔽 ${poke.stats.blocked} 条` : '—');
const pokeStatStreak = computed(() => poke.stats ? String(poke.stats.streak) : '—');
const pokeStatCooldownHint = computed(() => {
  const s = poke.settings;
  if (!s) return '—';
  return `冷却 ${s.cooldownSec} 秒 · 生效群 ${s.groups && s.groups.length ? `${s.groups.length} 个` : '所有群'}`;
});
function togglePokeCat(key: string): void {
  const set = new Set(poke.disabledCategories);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  poke.disabledCategories = Array.from(set);
}
async function ensurePokeGroups(): Promise<void> {
  try {
    const data = await api<{ groups?: GroupRow[] }>('/api/groups');
    poke.groups = data.groups || [];
  } catch { /* 群列表拉取失败时保留已有勾选 */ }
}
async function loadPoke(): Promise<void> {
  try {
    const data = await api<any>('/api/poke/overview');
    poke.settings = data.settings;
    poke.stats = data.stats;
    poke.categories = data.categories || [];
    poke.streaks = data.streaks || [];
    const s = poke.settings;
    if (s) {
      poke.cfg.enabled = Boolean(s.enabled);
      poke.cfg.cooldownSec = s.cooldownSec;
      poke.cfg.streakWindowSec = s.streakWindowSec;
      poke.cfg.groupRateLimit = s.groupRateLimit;
      poke.cfg.streakEnabled = Boolean(s.streakEnabled);
      poke.cfg.rareEnabled = Boolean(s.rareEnabled);
      poke.cfg.streakMuteEnabled = Boolean(s.streakMuteEnabled);
      poke.cfg.streakMuteCount = s.streakMuteCount;
      poke.cfg.streakMuteSeconds = s.streakMuteSeconds;
      poke.pickedGroups = (s.groups || []).slice();
      poke.disabledCategories = (s.disabledCategories || []).slice();
    }
    poke.stateText = poke.stats ? `${poke.stats.active} 条可用 · ${poke.stats.streak} 条连戳彩蛋` : '—';
    await ensurePokeGroups();
    await Promise.all([loadPokeLibrary(), loadPokeBlocked()]);
  } catch (error) {
    showAlert(`加载戳一戳配置失败：${(error as Error).message}`, 'err');
  }
}
async function loadPokeLibrary(): Promise<void> {
  const params = new URLSearchParams({
    category: poke.lib.cat,
    status: poke.lib.status,
    q: poke.lib.q.trim(),
    limit: String(poke.lib.size),
    offset: String((poke.lib.page - 1) * poke.lib.size),
  });
  try {
    const data = await api<any>(`/api/poke/lines?${params.toString()}`);
    poke.lib.rows = data.rows || [];
    poke.lib.total = data.total || 0;
    poke.lib.size = data.limit || poke.lib.size;
    poke.lib.active = data.active || 0;
    poke.lib.hint = `共 ${poke.lib.total} 条 · 当前可用 ${data.active || 0} 条`;
    const pages = Math.max(1, Math.ceil(poke.lib.total / poke.lib.size));
    if (poke.lib.page > pages) poke.lib.page = pages;
  } catch (error) {
    showAlert(`读取文案库失败：${(error as Error).message}`, 'err');
  }
}
async function togglePokeLine(row: any): Promise<void> {
  try {
    await api(`/api/poke/${row.blocked ? 'unblock' : 'block'}`, {
      method: 'POST',
      body: JSON.stringify({ texts: [row.text] }),
    });
    showAlert(row.blocked ? '已解禁这条文案' : '已屏蔽这条文案');
    await loadPoke();
  } catch (error) {
    showAlert(`操作失败：${(error as Error).message}`, 'err');
  }
}
async function loadPokeBlocked(): Promise<void> {
  try {
    const data = await api<{ rows?: any[] }>('/api/poke/lines?status=blocked&limit=500');
    poke.blocked = data.rows || [];
  } catch (error) {
    showAlert(`读取屏蔽清单失败：${(error as Error).message}`, 'err');
  }
}
async function unblockPokeLine(text: string): Promise<void> {
  try {
    await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ texts: [text] }) });
    showAlert('已解禁');
    await loadPoke();
  } catch (error) {
    showAlert(`解禁失败：${(error as Error).message}`, 'err');
  }
}
async function clearPokeBlocked(): Promise<void> {
  if (!await uiConfirm('确认解禁全部被屏蔽的戳一戳文案吗？')) return;
  try {
    await api('/api/poke/unblock', { method: 'POST', body: JSON.stringify({ all: true }) });
    showAlert('已全部解禁');
    await loadPoke();
  } catch (error) {
    showAlert(`解禁失败：${(error as Error).message}`, 'err');
  }
}
async function savePoke(): Promise<void> {
  const body = {
    enabled: poke.cfg.enabled,
    cooldownSec: Number(poke.cfg.cooldownSec) || 5,
    streakWindowSec: Number(poke.cfg.streakWindowSec) || 30,
    groupRateLimit: Number(poke.cfg.groupRateLimit) || 12,
    streakEnabled: poke.cfg.streakEnabled,
    rareEnabled: poke.cfg.rareEnabled,
    streakMuteEnabled: poke.cfg.streakMuteEnabled,
    streakMuteCount: Number(poke.cfg.streakMuteCount) || 10,
    streakMuteSeconds: Number(poke.cfg.streakMuteSeconds) || 180,
    groups: Array.from(new Set(poke.pickedGroups)),
    disabledCategories: poke.disabledCategories.slice(),
  };
  try {
    const data = await api<any>('/api/poke/settings', { method: 'POST', body: JSON.stringify(body) });
    poke.settings = data.settings;
    poke.stats = data.stats;
    poke.categories = data.categories || poke.categories;
    poke.stateText = poke.stats ? `${poke.stats.active} 条可用 · ${poke.stats.streak} 条连戳彩蛋` : '—';
    poke.saveHint = '已保存，立即生效';
    showAlert('戳一戳配置已保存');
    await Promise.all([loadPokeLibrary(), loadPokeBlocked()]);
  } catch (error) {
    poke.saveHint = (error as Error).message;
    showAlert(`保存失败：${(error as Error).message}`, 'err');
  }
}
async function resetPoke(): Promise<void> {
  if (!await uiConfirm('确认把戳一戳配置恢复为默认吗？自定义文案与屏蔽清单也会清空。')) return;
  try {
    await api('/api/poke/reset', { method: 'POST', body: '{}' });
    poke.saveHint = '';
    showAlert('已恢复默认配置');
    await loadPoke();
  } catch (error) {
    showAlert(`恢复失败：${(error as Error).message}`, 'err');
  }
}
async function previewPoke(): Promise<void> {
  try {
    const params = new URLSearchParams({
      name: poke.previewName.trim(),
      count: String(poke.previewCount || 1),
    });
    const data = await api<any>(`/api/poke/preview?${params.toString()}`);
    poke.previewResult = data.reply || null;
  } catch (error) {
    showAlert(`预览失败：${(error as Error).message}`, 'err');
  }
}
async function addPokeCustom(): Promise<void> {
  const text = poke.customInput.trim();
  if (!text) { showAlert('先写点文案吧', 'err'); return; }
  try {
    const data = await api<any>('/api/poke/custom/add', { method: 'POST', body: JSON.stringify({ text }) });
    poke.customInput = '';
    poke.customHint = `新增 ${data.added} 条${data.duplicate ? '（有重复已跳过）' : ''}`;
    showAlert('自定义文案已添加');
    await loadPoke();
  } catch (error) {
    showAlert(`添加失败：${(error as Error).message}`, 'err');
  }
}
// 文案库搜索防抖
let pokeSearchTimer: ReturnType<typeof setTimeout> | null = null;
watch(() => poke.lib.q, () => {
  if (pokeSearchTimer) clearTimeout(pokeSearchTimer);
  pokeSearchTimer = setTimeout(() => { poke.lib.page = 1; void loadPokeLibrary(); }, 300);
});
watch(() => [poke.lib.cat, poke.lib.status], () => { poke.lib.page = 1; void loadPokeLibrary(); });

// ---------- 运势 ----------
const FT_LEVEL_CLASS: Record<string, string> = { 大吉: 'green', 中吉: 'green', 小吉: 'orange', 平: '', 小凶: 'orange', 大凶: 'red' };
function ftLevelClass(name: string): string {
  return FT_LEVEL_CLASS[name] || '';
}
const fortune = reactive({
  dateHint: '—',
  stats: {} as any,
  library: {} as any,
  sources: [] as any[],
  colors: [] as any[],
  levels: [] as any[],
  board: { rows: [] as any[], total: 0, overall: 0, kw: '', limit: '50', hint: '加载中…' },
  lookupInput: '',
  lookupMenu: [] as any[],
  lookupMenuOpen: false,
  lookupActive: -1,
  lookupCard: null as any,
  lookupName: '',
});
const ftLibraryChips = computed(() => {
  const lib = fortune.library;
  return [
    ['今日一句（金句）', lib.sayings], ['观音灵签', lib.guanyinSigns], ['每日三签', lib.dailySigns],
    ['分项运势文案', lib.dailyCatTexts], ['黄历宜词', lib.almanacYi], ['黄历忌词', lib.almanacJi],
    ['现代宜', lib.modernYi], ['现代忌', lib.modernJi], ['今日建议', lib.advices],
    ['幸运颜色', lib.colors], ['幸运方位', lib.directions], ['幸运物', lib.items],
    ['黄金时段', lib.hours], ['等级点评', lib.levels],
  ].map(([label, value]) => ({ label: String(label), value: Number(value ?? 0) }));
});
const ftLevelHint = computed(() => {
  const stats = fortune.stats;
  let hint = `今日签文：观音灵签 ${stats.guanyinCount ?? 0} 人 · 每日三签 ${stats.dailySignCount ?? 0} 人`;
  if (fortune.colors.length) {
    hint += ` · 今日最多人抽到的幸运色：${fortune.colors.map((c: any) => `${c.color}（${c.count} 人）`).join('、')}`;
  }
  return hint;
});
const ftGoodPercent = computed(() => fortune.stats.goodPercent ?? 0);
async function loadFortune(): Promise<void> {
  try {
    const data = await api<any>('/api/fortune/overview');
    fortune.stats = data.stats || {};
    fortune.library = data.library || {};
    fortune.levels = data.levels || [];
    fortune.sources = data.sources || [];
    fortune.colors = data.colors || [];
    fortune.dateHint = `东八区 ${data.date || ''}`;
    await loadFortuneBoard();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadFortuneBoard(): Promise<void> {
  try {
    const params = new URLSearchParams();
    params.set('limit', fortune.board.limit);
    const keyword = fortune.board.kw.trim();
    if (keyword) params.set('q', keyword);
    const data = await api<any>(`/api/fortune/board?${params.toString()}`);
    fortune.board.rows = data.rows || [];
    fortune.board.total = data.total ?? 0;
    fortune.board.overall = data.overall ?? 0;
    fortune.board.hint = `匹配 ${data.total ?? 0} 人（档案共 ${data.overall ?? 0} 人），展示前 ${(data.rows || []).length} 名`;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
// 群友查询：成员候选 + 键盘导航
let fortuneMembers: { openid: string; name: string }[] | null = null;
let ftSearchTimer: ReturnType<typeof setTimeout> | null = null;
async function loadFortuneMembers(): Promise<void> {
  if (fortuneMembers) return;
  try {
    const data = await api<{ members?: any[] }>('/api/members?limit=500&sort=messages');
    const seen = new Set<string>();
    fortuneMembers = (data.members || [])
      .map((m) => ({ openid: m.openid, name: String(m.name || '').trim() }))
      .filter((m) => m.name && !seen.has(m.name) && (seen.add(m.name), true));
  } catch { /* 候选拉取失败不阻塞手动输入 */ }
}
function onFtLookupInput(): void {
  if (ftSearchTimer) clearTimeout(ftSearchTimer);
  ftSearchTimer = setTimeout(async () => {
    await loadFortuneMembers();
    const q = fortune.lookupInput.trim().toLowerCase();
    if (!q) { fortune.lookupMenu = []; fortune.lookupMenuOpen = false; return; }
    fortune.lookupMenu = (fortuneMembers || []).filter((m) => m.name.toLowerCase().includes(q) || m.openid.toLowerCase().includes(q)).slice(0, 8);
    fortune.lookupMenuOpen = fortune.lookupMenu.length > 0;
    fortune.lookupActive = fortune.lookupMenu.length ? 0 : -1;
  }, 200);
}
function pickFtMember(item: { openid: string; name: string }): void {
  fortune.lookupInput = item.name;
  fortune.lookupMenuOpen = false;
  void loadFortuneMember(item.openid, item.name);
}
function onFtLookupKeydown(event: KeyboardEvent): void {
  if (!fortune.lookupMenuOpen) {
    if (event.key === 'Enter') {
      const name = fortune.lookupInput.trim();
      if (name) void loadFortuneMember('', name);
    }
    return;
  }
  if (event.key === 'ArrowDown') {
    fortune.lookupActive = Math.min(fortune.lookupMenu.length - 1, fortune.lookupActive + 1);
    event.preventDefault();
  } else if (event.key === 'ArrowUp') {
    fortune.lookupActive = Math.max(0, fortune.lookupActive - 1);
    event.preventDefault();
  } else if (event.key === 'Enter') {
    const item = fortune.lookupMenu[fortune.lookupActive];
    if (item) pickFtMember(item);
  } else if (event.key === 'Escape') {
    fortune.lookupMenuOpen = false;
  }
}
async function loadFortuneMember(openid: string, fallbackName: string): Promise<void> {
  try {
    const data = await api<any>(`/api/fortune/member?openid=${encodeURIComponent(openid)}`);
    if (!data.name || data.name === '群友') data.name = fallbackName || data.name || '群友';
    fortune.lookupCard = data;
    fortune.lookupName = data.name;
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---------- 子页加载调度 ----------
function loadMiniGamesSub(sub: string): void {
  if (sub === 'overview') return;
  if (sub === 'race') { void loadFunRaceBets(); return; }
  if (sub === 'wheel') { void loadFunWheel(); return; }
  if (sub === 'bomb') { void loadMgBombs(); return; }
  if (sub === 'vote') { void loadFunVotes(); return; }
  if (sub === 'pet') { void loadFunPets(); return; }
  if (sub === 'bond') { void loadFunBonds(); return; }
  if (sub === 'soup') { reloadSoup(); return; }
  if (sub === 'poke') { void loadPoke(); return; }
  if (sub === 'fortune') { void loadFortune(); return; }
}
async function loadMiniGames(): Promise<void> {
  try { localStorage.setItem('qqbot.mgSub', mg.sub); } catch { /* ignore */ }
  await Promise.all([loadFunCore(), loadMiniGamesCatalog(), loadFunDigestConfig()]);
  loadMiniGamesSub(mg.sub);
}

// ---------- 运势榜防抖 ----------
let ftBoardTimer: ReturnType<typeof setTimeout> | null = null;
watch(() => fortune.board.kw, () => {
  if (ftBoardTimer) clearTimeout(ftBoardTimer);
  ftBoardTimer = setTimeout(() => void loadFortuneBoard(), 220);
});
watch(() => fortune.board.limit, () => void loadFortuneBoard());

onMounted(loadMiniGames);
</script>

<template>
  <section class="tab">
    <div class="sv-head">
      <nav class="sv-tabs" role="tablist" aria-label="小游戏导航">
        <button
          v-for="(title, sub) in MG_TITLES"
          :key="sub"
          class="sv-tab"
          :class="{ active: mg.sub === sub }"
          role="tab"
          @click="switchSub(sub)"
        >{{ title }}</button>
      </nav>
      <span class="sv-status">{{ mgStatus }}</span>
    </div>

    <!-- 总览 -->
    <div v-show="mg.sub === 'overview'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🎲 小游戏总览</h2>
        <div class="btn-row">
          <span class="hint">{{ over.day || '—' }}</span>
          <button class="btn sm" @click="loadMiniGames">↻ 刷新</button>
        </div>
      </div>
      <div class="card" style="margin-top: 10px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">每日玩法播报</h3>
          <span class="hint">{{ funCfg.digestState }}</span>
        </div>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>开关</label>
            <select :value="funCfg.digestEnabled ? '1' : '0'" @change="funCfg.digestEnabled = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启</option>
              <option value="0">关闭</option>
            </select>
          </div>
          <div class="field">
            <label>每天发送时间（HH:MM，东八区）</label>
            <input v-model="funCfg.digestTime" maxlength="5" placeholder="12:00">
          </div>
        </div>
        <div class="field" style="margin-top: 8px">
          <label>发到哪些群（可多选）</label>
          <div class="si-groups">
            <span v-if="!funCfg.groups.length" class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再试</span>
            <template v-else>
              <label v-for="g in funCfg.groups" :key="g.groupOpenid">
                <input v-model="funCfg.picked" type="checkbox" :value="g.groupOpenid"> {{ groupLabel(g) }}
              </label>
            </template>
          </div>
          <div class="hint">到点后每天只发一次：一张「今日玩法速报」卡片（今日推荐玩法 + 今日赛马 + 分类按钮）。一个都不勾就不发。</div>
        </div>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>@机器人 欢迎卡 · 标题</label>
            <input v-model="funCfg.guideTitle" maxlength="40" placeholder="🎃猫娘机器人">
          </div>
          <div class="field">
            <label>@机器人 欢迎卡 · 介绍</label>
            <input v-model="funCfg.guideIntro" maxlength="300" placeholder="南瓜国际服ai助手，陪你玩转群聊的猫娘助手～">
          </div>
        </div>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>每日钓鱼次数（参数）</label>
            <input v-model="funCfg.fishLimit" type="number" min="1" max="100" step="1">
          </div>
          <div class="field">
            <label>每次抽卡消耗积分</label>
            <input v-model="funCfg.gachaCost" type="number" min="0" max="1000" step="1">
          </div>
          <div class="field">
            <label>每日抽卡次数</label>
            <input v-model="funCfg.gachaLimit" type="number" min="1" max="100" step="1">
          </div>
        </div>
        <div class="btn-row" style="margin-top: 10px">
          <button class="btn primary" type="button" @click="saveFunConfig">保存配置</button>
          <button class="btn sm" type="button" @click="sendFunDigestNow">立即发送播报</button>
          <button class="btn sm" type="button" @click="loadMiniGames">↻ 重新读取</button>
          <span class="hint">{{ funCfg.hint }}</span>
        </div>
      </div>
      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>成就解锁</h3>
          <div class="stat">{{ overStats.unlocked ?? 0 }} 次</div>
          <div class="hint">{{ overStats.achievers ?? 0 }} 位群友戴过徽章</div>
        </div>
        <div class="card">
          <h3>今日赛马押注</h3>
          <div class="stat">{{ overStats.raceBetsToday ?? 0 }} 注</div>
          <div class="hint">总押注 {{ overStats.raceStakeToday ?? 0 }} 分 · 未结算 {{ overStats.raceUnsettledToday ?? 0 }} 注 · 已中 {{ overStats.raceWonToday ?? 0 }} 注</div>
        </div>
        <div class="card">
          <h3>转盘 今日 / 累计</h3>
          <div class="stat">{{ overStats.wheelToday ?? 0 }} / {{ overStats.wheelTotal ?? 0 }}</div>
          <div class="hint">5 积分一次，每人每天 3 次</div>
        </div>
        <div class="card">
          <h3>群投票</h3>
          <div class="stat">{{ overStats.openVotes ?? 0 }} 进行中</div>
          <div class="hint">累计 {{ overStats.totalVotes ?? 0 }} 场 · {{ overStats.ballots ?? 0 }} 票</div>
        </div>
        <div class="card">
          <h3>群宠物</h3>
          <div class="stat">{{ overStats.pets ?? 0 }}</div>
          <div class="hint">每群一只，喂一次 +5 经验</div>
        </div>
        <div class="card">
          <h3>结缘</h3>
          <div class="stat">{{ overStats.bonds ?? 0 }}</div>
          <div class="hint">炸弹进行中 {{ overStats.activeBombs ?? 0 }} 局</div>
        </div>
      </div>
      <h2 style="margin: 18px 0 10px">全部小游戏入口</h2>
      <div class="mg-entry-grid">
        <button v-for="entry in MG_ENTRIES" :key="entry.sub" type="button" class="mg-entry" @click="switchSub(entry.sub)">
          <span class="mg-ico">{{ entry.icon }}</span>
          <span class="mg-body"><b>{{ entry.title }}</b><span class="hint">{{ entry.cmd }}</span></span>
          <span class="mg-stat">{{ entryUsage(entry.sub) }}</span>
        </button>
      </div>
      <div class="hint" style="margin-top: 10px">
        点上面子页签或入口卡片可查看 / 配置每个小游戏；赛马结果按日期哈希生成（同一天固定），20:00 后 /赛马 自动开奖派奖。积分统一走签到账户，群里发 /玩法 [分类] 看分类命令，只 @机器人 还会弹欢迎卡。
      </div>
    </div>

    <!-- 赛马押注 -->
    <div v-show="mg.sub === 'race'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🐎 今日赛马</h2>
        <span class="hint">押注 {{ raceInfo.stakeMin ?? 5 }}~{{ raceInfo.stakeMax ?? 200 }} 分，每人每天一注 · {{ raceInfo.closeHour ?? 20 }}:00 开奖</span>
      </div>
      <div class="card" style="margin-top: 10px">
        <div class="btn-row" style="justify-content: space-between; padding: 0 0 8px">
          <b>今日共 {{ raceInfo.bets ?? 0 }} 注 · {{ raceInfo.totalStake ?? 0 }} 分</b>
          <span class="hint">{{ raceInfo.bettingOpen ? `押注中 · ${raceInfo.closeHour ?? 20}:00 开奖` : '已开奖' }}</span>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 8px">
          <div v-for="horse in raceInfo.horses || []" :key="horse.id" class="card" style="flex: 1 1 150px; margin: 0; padding: 10px">
            <div>
              <b>{{ horse.emoji }} {{ horse.name }}</b>
              <span v-if="horse.id === Number(raceInfo.winner || 0)" class="tag green">冠军</span>
            </div>
            <div class="hint">赔率 ×{{ horse.odds }} · {{ horse.bets }} 注 / {{ horse.stake }} 分</div>
          </div>
        </div>
        <div v-if="raceInfo.line" class="hint" style="margin-top: 8px">🏁 {{ raceInfo.line }}</div>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead><tr><th>群友</th><th>押的马</th><th>下注</th><th>赔率</th><th>状态</th><th>派奖</th><th>时间</th></tr></thead>
          <tbody>
            <tr v-if="!race.bets.length"><td colspan="7">今天还没有人押注</td></tr>
            <template v-else>
              <tr v-for="(row, i) in race.bets" :key="i">
                <td>{{ row.name || row.openid }}</td>
                <td>{{ (horseOf(row.horse).emoji || '') }} {{ horseOf(row.horse).name || `#${row.horse}` }}</td>
                <td>{{ row.stake }}</td>
                <td>×{{ row.odds }}</td>
                <td>
                  <span v-if="!row.settled" class="tag">待开奖</span>
                  <span v-else-if="row.won" class="tag green">赢</span>
                  <span v-else class="tag red">输</span>
                </td>
                <td>{{ row.payout || 0 }}</td>
                <td class="mono">{{ row.createdAt || '' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 幸运转盘 -->
    <div v-show="mg.sub === 'wheel'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🎡 幸运转盘</h2>
        <span class="hint">花积分转一次，每天限次，奖池权重见下</span>
      </div>
      <div v-if="wheelInfo" class="card" style="margin-top: 10px">
        <div class="hint">每次 {{ wheelInfo.cost ?? 5 }} 积分 · 每人每天 {{ wheelInfo.dailyLimit ?? 3 }} 次 · 群内发 /转盘</div>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px">
          <div v-for="(p, i) in wheelPrizes" :key="i" class="card" style="flex: 1 1 130px; margin: 0; padding: 8px">
            <b>{{ p.label }}</b>
            <div class="hint">权重 {{ p.weight }}{{ p.points ? ` · 积分 +${p.points}` : '' }}{{ p.petExp ? ` · 宠经验 +${p.petExp}` : '' }}</div>
          </div>
        </div>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead><tr><th>群友</th><th>奖品</th><th>积分变化</th><th>日期</th><th>时间</th></tr></thead>
          <tbody>
            <tr v-if="!wheel.rows.length"><td colspan="5">还没有人转过转盘，群里发 /转盘 试试手气</td></tr>
            <template v-else>
              <tr v-for="(row, i) in wheel.rows" :key="i">
                <td>{{ row.name || row.openid }}</td>
                <td>{{ row.prize }}</td>
                <td>{{ Number(row.delta || 0) > 0 ? '+' : '' }}{{ row.delta }}</td>
                <td class="mono">{{ row.day || '' }}</td>
                <td class="mono">{{ row.createdAt || '' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 数字炸弹 -->
    <div v-show="mg.sub === 'bomb'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">💣 数字炸弹</h2>
        <span class="hint">群里 /数字炸弹 [上限] 开局，猜中炸弹就结束</span>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead><tr><th>群</th><th>当前范围</th><th>已猜次数</th><th>开局人</th></tr></thead>
          <tbody>
            <tr v-if="!bombs.length"><td colspan="4">当前没有进行中的数字炸弹，群里发 /数字炸弹 [上限] 开局</td></tr>
            <template v-else>
              <tr v-for="(row, i) in bombs" :key="i">
                <td>{{ row.group }}</td>
                <td class="mono">{{ row.low }} ~ {{ row.high }}</td>
                <td>{{ row.guesses }}</td>
                <td>{{ row.startedBy || '—' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 群投票 -->
    <div v-show="mg.sub === 'vote'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🗳 群投票</h2>
        <span class="hint">群内 /投票 标题 | 选项1 | 选项2 开一场</span>
      </div>
      <div class="card" style="margin-top: 10px">
        <div v-if="!votes.length" class="hint">暂无投票，群里发 /投票 标题 | 选项1 | 选项2 就能开一场</div>
        <template v-else>
          <div v-for="(row, i) in votes" :key="i" style="padding: 10px 0; border-bottom: 1px solid var(--border)">
            <div class="btn-row" style="justify-content: space-between">
              <b>{{ row.title }}</b>
              <span class="tag" :class="{ green: !row.closed }">{{ row.closed ? '已结束' : '进行中' }}</span>
            </div>
            <div class="hint">{{ row.group }} · 发起人 {{ row.createdBy || '—' }} · {{ row.createdAt || '' }} · 共 {{ row.total }} 票</div>
            <div v-for="(opt, oi) in row.options || []" :key="oi" style="margin-top: 8px">
              <div class="btn-row" style="justify-content: space-between">
                <span>{{ opt.label }}</span>
                <span class="hint">{{ opt.count }} 票 · {{ opt.percent }}%</span>
              </div>
              <div class="gwar-progress"><i :style="{ width: `${opt.percent}%` }"></i></div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- 群宠物 -->
    <div v-show="mg.sub === 'pet'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🐾 群宠物</h2>
        <span class="hint">{{ petHint }}</span>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead><tr><th>群</th><th>宠物</th><th>形态 / 等级</th><th>经验</th><th>被喂次数</th><th>最近喂的人</th><th>最近喂</th></tr></thead>
          <tbody>
            <tr v-if="!pets.length"><td colspan="7">还没有群领养宠物，群里发 /宠物 就能领一只</td></tr>
            <template v-else>
              <tr v-for="(row, i) in pets" :key="i">
                <td>{{ row.group }}</td>
                <td>{{ row.name || '—' }}</td>
                <td>Lv.{{ row.level }} {{ row.form || '' }}</td>
                <td>{{ row.exp }}</td>
                <td>{{ row.feeds }}</td>
                <td>{{ row.lastFedBy || '—' }}</td>
                <td class="mono">{{ row.lastFedAt || '—' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 结缘 -->
    <div v-show="mg.sub === 'bond'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">💞 结缘</h2>
        <span class="hint">双向好感合计 ≥30，群内 /结缘 @群友</span>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead><tr><th>#</th><th>一方</th><th>另一方</th><th>结缘时间</th></tr></thead>
          <tbody>
            <tr v-if="!bonds.length"><td colspan="4">还没有人结缘，双向好感合计 30 分后发 /结缘 @群友</td></tr>
            <template v-else>
              <tr v-for="(row, i) in bonds" :key="i">
                <td>{{ i + 1 }}</td>
                <td>{{ row.aName }}</td>
                <td>{{ row.bName }}</td>
                <td class="mono">{{ row.createdAt || '—' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 成就徽章 -->
    <div v-show="mg.sub === 'achievement'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🏅 成就徽章墙</h2>
        <span class="hint">群内 /成就 查看自己的徽章</span>
      </div>
      <div class="card" style="margin-top: 10px">
        <div style="display: flex; flex-wrap: wrap; gap: 8px">
          <div v-for="(ach, i) in achievements" :key="i" class="card" style="flex: 1 1 170px; margin: 0; padding: 10px">
            <div>
              <b>{{ ach.icon }} {{ ach.name }}</b>
              <span v-if="ach.unlocked" class="tag green">{{ ach.unlocked }} 人</span>
              <span v-else class="tag">无人</span>
            </div>
            <div class="hint">{{ ach.desc }}</div>
            <div class="hint">奖励 +{{ ach.reward }} 积分</div>
          </div>
        </div>
        <div v-if="petInfo && petInfo.forms && petInfo.forms.length" class="hint" style="margin-top: 8px">
          群宠形态：{{ petInfo.forms.join(' → ') }}；每喂一次 +{{ petInfo.feedExp ?? 5 }} 经验，冷却 {{ petInfo.cooldownSec ?? 60 }} 秒。
        </div>
      </div>
    </div>

    <!-- 钓鱼 -->
    <div v-show="mg.sub === 'fish'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🎣 钓鱼</h2>
        <span class="hint">钓一条鱼攒积分，每天 0 点重置次数 · {{ fishStat }}</span>
      </div>
      <div class="card" style="margin-top: 10px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">玩法配置</h3>
          <span class="hint">改完立即生效（钓鱼次数与抽卡参数共用保存）</span>
        </div>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>每日钓鱼次数</label>
            <input v-model="funCfg.fishLimit" type="number" min="1" max="100" step="1">
          </div>
        </div>
        <div class="btn-row" style="margin-top: 8px">
          <button class="btn sm primary" type="button" @click="saveFunConfig">保存游戏参数</button>
          <span class="hint">群内发 /钓鱼 开钓；积分直接进统一签到账户</span>
        </div>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead><tr><th>鱼</th><th>稀有度</th><th>积分</th></tr></thead>
          <tbody>
            <tr v-if="!fishCat || !(fishCat.list || []).length"><td colspan="3">加载中…</td></tr>
            <template v-else>
              <tr v-for="(fish, i) in fishCat.list" :key="i">
                <td>{{ fish.name }}</td>
                <td>{{ fish.rarity }}</td>
                <td class="mono">+{{ fish.score }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 抽卡 -->
    <div v-show="mg.sub === 'gacha'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🃏 抽卡</h2>
        <div class="btn-row"><span class="hint">{{ gachaStat }}</span></div>
      </div>
      <div class="card" style="margin-top: 10px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">玩法配置</h3>
          <span class="hint">改完立即生效</span>
        </div>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>每次抽卡消耗积分</label>
            <input v-model="funCfg.gachaCost" type="number" min="0" max="1000" step="1">
          </div>
          <div class="field">
            <label>每日抽卡次数</label>
            <input v-model="funCfg.gachaLimit" type="number" min="1" max="100" step="1">
          </div>
        </div>
        <div class="btn-row" style="margin-top: 8px">
          <button class="btn sm primary" type="button" @click="saveFunConfig">保存游戏参数</button>
          <span class="hint">群内发 /抽卡 抽一张，卡池固定 20 张</span>
        </div>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3>稀有度权重</h3>
        <div class="hint">
          <span v-for="(r, i) in (gachaCat && gachaCat.rarities) || []" :key="i" class="tag" style="margin-right: 6px">{{ r.rarity }} {{ (r.weight / 10).toFixed(1) }}%</span>
        </div>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3>卡池一览</h3>
        <div class="mg-card-grid">
          <div v-if="!gachaCat || !(gachaCat.cards || []).length" class="hint">加载中…</div>
          <template v-else>
            <div v-for="(card, i) in gachaCat.cards" :key="i" class="mg-mini-card">
              <span class="tag" :class="{ green: card.rarity === 'SSR' }">{{ card.rarity }}</span> {{ card.name }}
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- 成语接龙 -->
    <div v-show="mg.sub === 'idiom'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">📖 成语接龙</h2>
        <span class="hint">题库 {{ (idiomCat && idiomCat.list || []).length }} 条 · {{ mgUsageText(['成语']) }}</span>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3>玩法与题库</h3>
        <div class="hint">群内发 /成语 &lt;四字&gt; 接龙，按末字接下一成语，接不上或重复即结束；积分进统一账户。</div>
        <div class="mg-word-grid" style="margin-top: 8px">
          <span v-for="(word, i) in (idiomCat && idiomCat.list) || []" :key="i" class="mg-word">{{ word }}</span>
        </div>
      </div>
    </div>

    <!-- 真心话 -->
    <div v-show="mg.sub === 'truth'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">💬 真心话</h2>
        <span class="hint">题库 {{ (truthCat && truthCat.list || []).length }} 题 · {{ mgUsageText(['真心话']) }}</span>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3>玩法与题库</h3>
        <div class="hint">群内发 /真心话 随机抽一题，适合破冰暖场。</div>
        <div class="mg-question-list" style="margin-top: 8px">
          <div v-for="(q, i) in (truthCat && truthCat.list) || []" :key="i" class="mg-question">
            <span class="hint">{{ i + 1 }}.</span> {{ q }}
          </div>
        </div>
      </div>
    </div>

    <!-- 每日塔罗 -->
    <div v-show="mg.sub === 'tarot'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🔮 每日塔罗</h2>
        <div class="btn-row"><span class="hint">22 张大阿尔卡那，同一人同一天固定</span></div>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3>牌库一览（正位 / 逆位）</h3>
        <div class="mg-card-grid" style="margin-top: 8px">
          <div v-if="!tarotCat || !(tarotCat.cards || []).length" class="hint">加载中…</div>
          <template v-else>
            <div v-for="card in tarotCat.cards" :key="card.id" class="mg-mini-card">
              <b>{{ String(card.id).padStart(2, '0') }}. {{ card.name }}</b>
              <div class="hint">{{ card.keywords }}</div>
              <div class="hint">正：{{ card.upright }}</div>
              <div class="hint">逆：{{ card.reversedText }}</div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- 骰子猜拳硬币 -->
    <div v-show="mg.sub === 'dice'" class="sv-pane">
      <div class="act-toolbar" style="justify-content: space-between">
        <h2 style="margin: 0">🎲 骰子 · 猜拳 · 硬币</h2>
        <span class="hint">纯随机小玩法，无需配置</span>
      </div>
      <div class="grid" style="margin-top: 10px">
        <div class="card"><h3>🎲 /骰子 3d6</h3><div class="hint">掷骰子，支持「次数d面数」，直接发 /骰子 掷 1d6。</div></div>
        <div class="card"><h3>✊ /猜拳</h3><div class="hint">石头剪刀布，和机器人猜一轮。</div></div>
        <div class="card"><h3>🪙 /硬币</h3><div class="hint">抛硬币看正反面，选择困难时扔一下。</div></div>
        <div class="card"><h3>🔢 /随机数</h3><div class="hint">群内抽数字、分队伍用。</div></div>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3>近期调用热度</h3>
        <div class="hint">
          <template v-if="diceUsage.length">
            <span v-for="(row, i) in diceUsage" :key="i" class="tag" style="margin-right: 6px">/{{ row.command }} ×{{ row.count }}</span>
          </template>
          <template v-else>近期还没有骰子 / 猜拳 / 硬币 / 随机数的调用记录。</template>
        </div>
      </div>
    </div>

    <!-- 海龟汤 -->
    <div v-show="mg.sub === 'soup'" class="sv-pane">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">🕵️ 海龟汤 · 情境推理</h2>
        <div class="btn-row">
          <span class="hint">{{ soup.stateText }}</span>
          <button class="btn sm" @click="reloadSoup">刷新</button>
        </div>
      </div>

      <div class="card" style="margin-top: 10px">
        <h3 style="margin: 0 0 6px">玩法配置</h3>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>开关</label>
            <select :value="soup.cfg.enabled ? '1' : '0'" @change="soup.cfg.enabled = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启（群里可以玩 /海龟汤）</option>
              <option value="0">关闭</option>
            </select>
          </div>
          <div class="field">
            <label>AI 裁判（回答 是 / 不是 / 无关，判猜底）</label>
            <select :value="soup.cfg.aiJudge ? '1' : '0'" @change="soup.cfg.aiJudge = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启（用大模型，设置 → 参数设置 → 大模型接入）</option>
              <option value="0">关闭（只能提示 / 猜 / 揭底）</option>
            </select>
          </div>
          <div class="field">
            <label>每局提问上限（0 = 不限）</label>
            <input v-model.number="soup.cfg.maxQuestions" type="number" min="0" max="200" step="1">
          </div>
          <div class="field">
            <label>每局提示上限</label>
            <input v-model.number="soup.cfg.maxHints" type="number" min="0" max="10" step="1">
          </div>
          <div class="field">
            <label>猜中奖励积分</label>
            <input v-model.number="soup.cfg.rewardPoints" type="number" min="0" max="1000" step="1">
          </div>
          <div class="field">
            <label>提问间隔（秒）</label>
            <input v-model.number="soup.cfg.cooldownSec" type="number" min="0" max="600" step="1">
          </div>
        </div>
        <div class="btn-row" style="margin-top: 10px">
          <button class="btn primary" type="button" @click="saveSoupConfig">保存配置</button>
          <span class="hint">{{ soup.hint }}</span>
        </div>
      </div>

      <div class="card" style="margin-top: 10px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">🚫 屏蔽 / 下架题号</h3>
          <span class="hint">{{ soup.blockedSummary }}</span>
        </div>
        <div class="hint" style="margin-top: 6px">
          这里填过的题不会再被群里抽到（正在玩的那题也会自动换新）；下面题库浏览里每行也能一键「屏蔽 / 解禁」。只影响以后抽题，不会删掉已经玩过的记录。
        </div>
        <textarea
          v-model="soup.blockedInput"
          rows="3"
          placeholder="例如：12, 20-30, 88（逗号 / 空格 / 换行分隔，支持 20-30 区间；题号 = 题库浏览里的 #编号）"
          style="margin-top: 8px; min-height: 64px; width: 100%"
        ></textarea>
        <div class="btn-row" style="margin-top: 10px">
          <button class="btn primary" type="button" @click="saveSoupBlocked">保存屏蔽</button>
          <button class="btn sm" type="button" @click="clearSoupBlocked">全部解禁</button>
          <span class="hint">{{ soup.blockedHint }}</span>
        </div>
        <div v-if="soup.blockedRows.length" class="card table-wrap" style="margin-top: 10px">
          <table class="member-table">
            <thead>
              <tr><th>题号</th><th>汤面</th><th>难度</th><th>来源</th><th></th></tr>
            </thead>
            <tbody>
              <tr v-for="row in soup.blockedRows" :key="row.id">
                <td class="mono">#{{ row.id }}</td>
                <td>{{ row.riddle }}</td>
                <td style="white-space: nowrap"><span class="tag">{{ row.difficultyLabel || '' }}</span></td>
                <td class="hint" style="white-space: nowrap" :title="row.sourceLabel || ''">{{ row.source || '' }}</td>
                <td style="white-space: nowrap">
                  <button class="btn sm" @click="showSoupPuzzle(row.id)">看汤底</button>
                  <button class="btn sm" @click="toggleSoupBlock(row.id, true)">解禁</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="hint">还没有屏蔽任何题。</div>
      </div>

      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>题库总数</h3>
          <div class="stat">{{ soup.libCount }}</div>
          <div class="hint">{{ soup.libStatHint }}</div>
        </div>
        <div class="card">
          <h3>今日开局</h3>
          <div class="stat">{{ num(soup.stats.todayTotal || 0) }}</div>
          <div class="hint">今日猜中 {{ num(soup.stats.todaySolved || 0) }} 局</div>
        </div>
        <div class="card">
          <h3>正在玩</h3>
          <div class="stat">{{ num(soup.stats.playing || 0) }}</div>
          <div class="hint">进行中的群 / 会话</div>
        </div>
        <div class="card">
          <h3>累计对局</h3>
          <div class="stat">{{ num(soup.stats.total || 0) }}</div>
          <div class="hint">猜中 {{ num(soup.stats.solved || 0) }} · 揭底 {{ num(soup.stats.revealed || 0) }}</div>
        </div>
        <div class="card">
          <h3>可用题库</h3>
          <div class="stat">{{ soup.available }}</div>
          <div class="hint">{{ soup.blockedStatHint }}</div>
        </div>
      </div>

      <h2 style="margin: 18px 0 10px">对局记录</h2>
      <div class="member-toolbar">
        <select v-model="soup.gamesStatus" @change="loadSoupGames">
          <option value="">全部状态</option>
          <option value="playing">进行中</option>
          <option value="solved">已猜中</option>
          <option value="revealed">已揭底</option>
          <option value="abandoned">已放弃</option>
        </select>
        <input v-model="soup.gamesDay" type="date" title="按开局日筛选">
        <button class="btn sm" @click="loadSoupGames">查询</button>
        <span class="hint">{{ soup.gamesHint }}</span>
      </div>
      <div class="card table-wrap">
        <table class="member-table">
          <thead>
            <tr>
              <th>#</th><th>会话</th><th>题号 / 题目</th><th>状态</th><th>开局人</th><th>已问 / 已提示</th><th>猜中</th><th>时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!soup.games.length"><td colspan="8">还没有海龟汤对局～ 去群里发 /海龟汤 试试</td></tr>
            <template v-else>
              <tr v-for="(row, index) in soup.games" :key="index">
                <td>{{ index + 1 }}</td>
                <td>{{ soupSceneLabel(row.sceneKey) }}</td>
                <td><span class="mono">#{{ row.puzzleId }}</span> {{ row.title || '' }} <span class="tag">{{ row.difficultyLabel || '' }}</span></td>
                <td><span class="tag" :class="soupStatusLabel(row.status).cls">{{ soupStatusLabel(row.status).text }}</span></td>
                <td>{{ row.startedByName || '—' }}</td>
                <td>问 {{ row.questions || 0 }} · 提示 {{ row.hints || 0 }}</td>
                <td>{{ row.solvedByName || '—' }}</td>
                <td class="mono">{{ String(row.createdAt || '').slice(5, 16) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <h2 style="margin: 18px 0 10px">题库浏览（{{ soup.libCount }} 题）</h2>
      <div class="member-toolbar">
        <input v-model="soup.libQ" type="search" placeholder="搜汤面 / 汤底关键词（空 = 全部）" style="min-width: 260px" @keydown.enter="searchSoupLibrary">
        <input v-model="soup.searchId" type="search" placeholder="按题号看详情" style="width: 140px; flex: 0 0 140px" @keydown.enter="searchSoupById">
        <button class="btn sm primary" @click="searchSoupLibrary">搜索</button>
      </div>
      <div v-if="soup.puzzle" class="card" style="margin-top: 8px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">
            #{{ soup.puzzle.id }} · {{ soup.puzzle.difficultyLabel || '' }} · {{ soup.puzzle.sourceLabel || soup.puzzle.source || '' }}
            <span v-if="soup.puzzle.blocked" class="tag red">已屏蔽 / 下架</span>
          </h3>
          <div class="btn-row">
            <button class="btn sm" @click="togglePuzzleBlock">{{ soup.puzzle.blocked ? '解禁' : '屏蔽 / 下架' }}</button>
            <button class="btn sm" @click="closeSoupPuzzle">收起</button>
          </div>
        </div>
        <div style="margin-top: 8px"><b>汤面</b><div style="white-space: pre-wrap">{{ soup.puzzle.riddle }}</div></div>
        <div style="margin-top: 8px"><b>汤底</b><div style="white-space: pre-wrap">{{ soup.puzzle.answer }}</div></div>
        <div v-if="(soup.puzzle.clues || []).length" style="margin-top: 8px">
          <b>提示</b>
          <div>
            <template v-for="(c, i) in soup.puzzle.clues" :key="i">{{ c }}<br v-if="i < soup.puzzle.clues.length - 1"></template>
          </div>
        </div>
      </div>
      <div class="card table-wrap">
        <table class="member-table">
          <thead>
            <tr><th>题号</th><th>汤面</th><th>难度</th><th>来源</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-if="soup.libError"><td colspan="5">{{ soup.libError }}</td></tr>
            <tr v-else-if="!soup.libRows.length"><td colspan="5">没有匹配的题</td></tr>
            <template v-else>
              <tr v-for="row in soup.libRows" :key="row.id" :style="row.blocked ? 'opacity:.55' : ''">
                <td class="mono">#{{ row.id }} <span v-if="row.blocked" class="tag red">已屏蔽</span></td>
                <td>{{ row.riddle }}</td>
                <td style="white-space: nowrap"><span class="tag">{{ row.difficultyLabel || '' }}</span></td>
                <td class="hint" style="white-space: nowrap" :title="row.sourceLabel || ''">{{ row.source || '' }}</td>
                <td style="white-space: nowrap">
                  <button class="btn sm" @click="showSoupPuzzle(row.id)">看汤底</button>
                  <button class="btn sm" @click="toggleSoupBlock(row.id, Boolean(row.blocked))">{{ row.blocked ? '解禁' : '屏蔽' }}</button>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
        <PagerBar
          :page="soup.libPage"
          :size="soup.libSize"
          :pages="Math.max(1, Math.ceil(soup.libTotal / soup.libSize))"
          :total="soup.libTotal"
          :sizes="[20, 50]"
          unit="题"
          @update:page="(p: number) => { soup.libPage = p; void loadSoupLibrary(); }"
          @update:size="(s: number) => { soup.libSize = s; soup.libPage = 1; void loadSoupLibrary(); }"
        />
      </div>
      <div class="hint">
        群里发 /海龟汤 开局：主持人出示「汤面」，群友用 /海龟汤 问 &lt;问题&gt; 提问（大模型只回答 是 / 不是 / 无关），/海龟汤 提示 拿线索，/海龟汤 猜 &lt;推理&gt; 猜中拿积分，/海龟汤 揭底 看答案，/海龟汤 换一题 无限换题。题库来自 8 个开源项目，每个会话最近玩过的题不会马上重复。不想让人抽到的题在上面的「屏蔽 / 下架题号」里填题号即可（题库浏览每行也能一键屏蔽）。
      </div>
    </div>

    <!-- 戳一戳 -->
    <div v-show="mg.sub === 'poke'" class="sv-pane">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">👆 戳一戳 · 回应池与连戳彩蛋</h2>
        <div class="btn-row">
          <span class="hint">{{ poke.stateText }}</span>
          <button class="btn sm" type="button" @click="loadPoke">刷新</button>
        </div>
      </div>

      <div class="grid" style="margin-top: 10px">
        <div class="card"><h3>内置文案</h3><div class="stat">{{ pokeStatTotal }}</div><div class="hint">{{ pokeStatActiveHint }}</div></div>
        <div class="card"><h3>当前可用</h3><div class="stat">{{ pokeStatEnabled }}</div><div class="hint">{{ pokeStatCategoriesHint }}</div></div>
        <div class="card"><h3>自定义 / 屏蔽</h3><div class="stat">{{ pokeStatCustom }}</div><div class="hint">{{ pokeStatBlockedHint }}</div></div>
        <div class="card"><h3>连戳彩蛋</h3><div class="stat">{{ pokeStatStreak }}</div><div class="hint">{{ pokeStatCooldownHint }}</div></div>
      </div>

      <div class="card" style="margin-top: 10px">
        <h3>玩法配置</h3>
        <div class="settings-grid">
          <div class="field">
            <label>总开关</label>
            <select :value="poke.cfg.enabled ? '1' : '0'" @change="poke.cfg.enabled = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启</option><option value="0">关闭</option>
            </select>
          </div>
          <div class="field"><label>同人冷却（秒，0 = 不限）</label><input v-model.number="poke.cfg.cooldownSec" type="number" min="0" max="600"></div>
          <div class="field"><label>连戳窗口（秒）</label><input v-model.number="poke.cfg.streakWindowSec" type="number" min="5" max="600"></div>
          <div class="field"><label>每群每分钟上限（条）</label><input v-model.number="poke.cfg.groupRateLimit" type="number" min="1" max="100"></div>
          <div class="field">
            <label>连戳递进彩蛋</label>
            <select :value="poke.cfg.streakEnabled ? '1' : '0'" @change="poke.cfg.streakEnabled = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启</option><option value="0">关闭</option>
            </select>
          </div>
          <div class="field">
            <label>稀有彩蛋（低概率）</label>
            <select :value="poke.cfg.rareEnabled ? '1' : '0'" @change="poke.cfg.rareEnabled = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启</option><option value="0">关闭</option>
            </select>
          </div>
          <div class="field">
            <label>连戳达标禁言</label>
            <select :value="poke.cfg.streakMuteEnabled ? '1' : '0'" @change="poke.cfg.streakMuteEnabled = ($event.target as HTMLSelectElement).value === '1'">
              <option value="1">开启（真实禁言）</option><option value="0">关闭</option>
            </select>
          </div>
          <div class="field"><label>触发连戳次数</label><input v-model.number="poke.cfg.streakMuteCount" type="number" min="2" max="1000"></div>
          <div class="field"><label>禁言时长（秒，180 = 3 分钟）</label><input v-model.number="poke.cfg.streakMuteSeconds" type="number" min="1" max="86400"></div>
        </div>
        <div class="field">
          <label>分类启停（权重池）</label>
          <div class="chip-list">
            <button
              v-for="cat in poke.categories"
              :key="cat.key"
              class="chip"
              :class="{ active: !poke.disabledCategories.includes(cat.key) }"
              type="button"
              @click="togglePokeCat(cat.key)"
            >{{ cat.label }} <span class="chip-count">{{ cat.count }} 条</span></button>
          </div>
        </div>
        <div class="field">
          <label>生效群（勾选生效，一个都不选 = 所有群）</label>
          <div class="si-groups">
            <span v-if="!pokeGroupsAll.length" class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再选</span>
            <template v-else>
              <label v-for="g in pokeGroupsAll" :key="g.groupOpenid" :title="g.groupOpenid">
                <input v-model="poke.pickedGroups" type="checkbox" :value="g.groupOpenid"> {{ groupLabel(g) }}
              </label>
            </template>
          </div>
          <div class="btn-row" style="margin-top: 4px">
            <button class="btn sm" type="button" @click="poke.pickedGroups = pokeGroupsAll.map((g) => g.groupOpenid)">全选</button>
            <button class="btn sm" type="button" @click="poke.pickedGroups = []">清空（所有群）</button>
            <span class="hint">{{ pokeGroupsHint() }}</span>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn sm primary" type="button" @click="savePoke">保存配置</button>
          <button class="btn sm" type="button" @click="resetPoke">恢复默认</button>
          <span class="hint">{{ poke.saveHint }}</span>
        </div>
      </div>

      <div class="grid" style="margin-top: 10px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr))">
        <div class="card">
          <h3>🎲 抽一条预览（不发到群里）</h3>
          <div class="gal-line">
            <input v-model="poke.previewName" placeholder="戳人昵称" style="flex: 1; min-width: 120px">
            <input v-model.number="poke.previewCount" type="number" min="1" max="1000" style="width: 90px" title="连戳次数">
            <button class="btn sm primary" @click="previewPoke">抽一条</button>
          </div>
          <div class="hint" style="margin-top: 8px; font-size: 14px; color: var(--text)">
            <template v-if="poke.previewResult && poke.previewResult.ok">
              <div style="font-size: 15px">{{ poke.previewResult.text || '' }}</div>
              <div class="hint" style="margin-top: 6px">分类：{{ poke.previewResult.category || '—' }} · 编号：{{ poke.previewResult.lineId || '—' }} · 连戳：{{ poke.previewResult.streak || 1 }}</div>
            </template>
            <template v-else-if="poke.previewResult">当前配置抽不出文案（{{ poke.previewResult.reason || 'empty' }}），请检查分类开关与屏蔽清单。</template>
            <template v-else>点「抽一条」看当前配置会回什么</template>
          </div>
        </div>
        <div class="card">
          <h3>✍ 自定义文案（支持 {name} / {count}）</h3>
          <textarea v-model="poke.customInput" rows="3" placeholder="一行一条，例如：{name} 别戳啦～"></textarea>
          <div class="btn-row" style="margin-top: 6px">
            <button class="btn sm primary" @click="addPokeCustom">添加自定义</button>
            <span class="hint">{{ poke.customHint }}</span>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top: 10px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">📚 全部文案库 <span class="hint" style="margin-left: 6px">{{ poke.lib.hint }}</span></h3>
          <div class="btn-row">
            <input v-model="poke.lib.q" placeholder="搜文案…" style="width: 180px">
            <select v-model="poke.lib.cat" style="width: auto">
              <option value="">全部分类</option>
              <option value="custom">自定义</option>
              <option v-for="c in poke.categories" :key="c.key" :value="c.key">{{ c.label }} ({{ c.count }})</option>
            </select>
            <select v-model="poke.lib.status" style="width: auto">
              <option value="">全部状态</option>
              <option value="active">可用</option>
              <option value="blocked">已屏蔽</option>
            </select>
          </div>
        </div>
        <div class="table-wrap" style="margin-top: 8px">
          <table class="member-table">
            <thead><tr><th>分类</th><th>文案</th><th>来源</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-if="!poke.lib.rows.length"><td colspan="5" class="hint">没有匹配的文案</td></tr>
              <template v-else>
                <tr v-for="(row, i) in poke.lib.rows" :key="i">
                  <td>{{ row.categoryLabel }}</td>
                  <td>{{ row.text }}</td>
                  <td>{{ row.source === 'custom' ? '自定义' : '内置' }}</td>
                  <td><span class="pill">{{ row.blocked ? '已屏蔽' : '可用' }}</span></td>
                  <td>
                    <button class="btn sm" type="button" @click="togglePokeLine(row)">{{ row.blocked ? '解禁' : '屏蔽' }}</button>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
          <PagerBar
            :page="poke.lib.page"
            :size="poke.lib.size"
            :pages="Math.max(1, Math.ceil(poke.lib.total / poke.lib.size))"
            :total="poke.lib.total"
            :sizes="[20, 50]"
            unit="条"
            @update:page="(p: number) => { poke.lib.page = p; void loadPokeLibrary(); }"
            @update:size="(s: number) => { poke.lib.size = s; poke.lib.page = 1; void loadPokeLibrary(); }"
          />
        </div>
      </div>

      <details class="card" style="margin-top: 10px">
        <summary style="cursor: pointer; font-weight: 600">🚫 已屏蔽文案 <span class="hint">（{{ poke.blocked.length }} 条）</span></summary>
        <div class="chip-list">
          <span v-if="!poke.blocked.length" class="chip-empty">没有被屏蔽的文案</span>
          <template v-else>
            <span v-for="(row, i) in poke.blocked" :key="i" class="chip">
              <span class="chip-name">{{ row.text }}</span>
              <button class="chip-x" type="button" title="解禁" @click="unblockPokeLine(row.text)">×</button>
            </span>
          </template>
        </div>
        <div class="btn-row" style="margin-top: 8px">
          <button class="btn sm" @click="clearPokeBlocked">全部解禁</button>
          <span class="hint">解禁后文案立即回到随机池</span>
        </div>
      </details>

      <p class="hint">
        群里直接戳机器人（官方 <code>message_type=104 / nudge</code>）会自动回应，只回戳自己的；发 <code>/戳一戳</code>（别名 <code>/戳戳</code>、<code>/poke</code>）也能随时抽一条。占位符 <code>{name}</code> 为戳人昵称、<code>{count}</code> 为连续戳的次数。
      </p>
    </div>

    <!-- 心动物语 -->
    <div v-show="mg.sub === 'love'" class="sv-pane">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">💞 心动物语 · 恋爱模拟</h2>
        <span class="hint">群里发 /心动物语 开始游玩（旧指令 /恋爱 仍可用）</span>
      </div>
      <div class="hint" style="margin-top: 8px">
        6 位可攻略角色，每人 3 章分支剧情。选项改变「好感 / 信任 / 心动」三项数值，三章走完按数值判
        <b>真结局 / 普通结局 / BAD END</b>。 剧情中还能 <code>/心动物语 说 &lt;任意文字&gt;</code>
        自由对话，命中角色关键词额外加分。进度按玩家存档，可随时查看、重开刷不同结局。
      </div>
      <div class="settings-grid" style="margin-top: 14px">
        <div class="card"><h3>🌌 星野</h3><div class="stat">沉默的观星者</div><div class="hint">塔罗与流星雨的夜晚。真结局「流星为你停留」。</div></div>
        <div class="card"><h3>🌰 栗子</h3><div class="stat">温柔甜品部少女</div><div class="hint">栗子蒙布朗与糖炒栗子。真结局「每天的栗子糕」。</div></div>
        <div class="card"><h3>🍑 白桃</h3><div class="stat">元气游戏厅少女</div><div class="hint">抓娃娃机与音游对决。真结局「常驻双人位」。</div></div>
        <div class="card"><h3>🎧 铃音</h3><div class="stat">安静音乐社少女</div><div class="hint">耳机与没写完的歌。真结局「只为你播放的旋律」。</div></div>
        <div class="card"><h3>🐱 墨璃</h3><div class="stat">傲娇猫系押注高手</div><div class="hint">赛马场与温热的奶茶。真结局「猫的专属座位」。</div></div>
        <div class="card"><h3>🌿 小满</h3><div class="stat">温柔治愈系</div><div class="hint">湖边、钓鱼与流浪猫。真结局「温柔的归处」。</div></div>
      </div>
      <h3 style="margin: 20px 0 8px">群内命令</h3>
      <table class="member-table">
        <thead><tr><th>命令</th><th>作用</th></tr></thead>
        <tbody>
          <tr><td><code>/心动物语</code></td><td>入口卡片，带角色与继续按钮</td></tr>
          <tr><td><code>/心动物语 角色</code></td><td>查看 6 位可攻略角色</td></tr>
          <tr><td><code>/心动物语 开始 &lt;角色&gt;</code></td><td>开始攻略某角色（重开清空该角色进度）</td></tr>
          <tr><td><code>/心动物语 选 &lt;序号&gt;</code></td><td>剧情选项，点按钮即可</td></tr>
          <tr><td><code>/心动物语 说 &lt;文字&gt;</code></td><td>自由对话，命中关键词加分</td></tr>
          <tr><td><code>/心动物语 状态</code></td><td>当前章节与三项数值</td></tr>
          <tr><td><code>/心动物语 结局</code></td><td>已解锁的结局图鉴</td></tr>
          <tr><td><code>/心动物语 结束</code></td><td>结束当前攻略</td></tr>
        </tbody>
      </table>
      <div class="hint" style="margin-top: 10px">
        存档保存在 MySQL 的 <code>love_saves</code> 表（玩家 × 角色），服务启动时自动建表，无需手动迁移。
        剧情文案、选项数值与结局门槛集中在 <code>src/love.ts</code>，改起来很方便。
      </div>
    </div>

    <!-- 运势 -->
    <div v-show="mg.sub === 'fortune'" class="sv-pane">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">每日运势</h2>
        <div class="btn-row">
          <span class="hint">{{ fortune.dateHint }}</span>
          <button class="btn sm" @click="loadFortune">刷新</button>
        </div>
      </div>
      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>今日运势人数</h3>
          <div class="stat">{{ fortune.stats.members ?? 0 }}</div>
          <div class="hint">只算发过言的群友</div>
        </div>
        <div class="card">
          <h3>今日平均分</h3>
          <div class="stat">{{ fortune.stats.avgScore ?? 0 }}</div>
          <div class="hint">0 ~ 100</div>
        </div>
        <div class="card">
          <h3>今日最旺</h3>
          <div class="stat small">{{ fortune.stats.best ? `${fortune.stats.best.name} · ${fortune.stats.best.score} 分` : '—' }}</div>
          <div class="hint">{{ fortune.stats.best ? `等级 ${fortune.stats.best.level}` : '档案为空' }}</div>
        </div>
        <div class="card">
          <h3>今日最需要小心</h3>
          <div class="stat small">{{ fortune.stats.worst ? `${fortune.stats.worst.name} · ${fortune.stats.worst.score} 分` : '—' }}</div>
          <div class="hint">{{ fortune.stats.worst ? `等级 ${fortune.stats.worst.level}` : '档案为空' }}</div>
        </div>
        <div class="card">
          <h3>大吉 + 中吉</h3>
          <div class="stat">{{ fortune.stats.goodCount ?? 0 }}</div>
          <div class="hint">{{ ftGoodPercent }}% 占比</div>
        </div>
        <div class="card">
          <h3>语料条数</h3>
          <div class="stat">{{ fortune.library.total ?? 0 }}</div>
          <div class="hint">开源语料合计</div>
        </div>
      </div>

      <h2 style="margin: 18px 0 10px">等级分布</h2>
      <div class="card table-wrap">
        <table class="member-table">
          <thead>
            <tr><th>等级</th><th>分数区间</th><th>人数</th><th>占比</th><th>今日点评</th></tr>
          </thead>
          <tbody>
            <tr v-if="!fortune.levels.length"><td colspan="5">还没有群友档案</td></tr>
            <template v-else>
              <tr v-for="(row, i) in fortune.levels" :key="i">
                <td><span class="tag" :class="ftLevelClass(row.name)">{{ row.name }}</span></td>
                <td class="mono">{{ row.min }} ~ {{ row.max }}</td>
                <td>{{ row.count }}</td>
                <td style="min-width: 130px">
                  {{ row.percent }}%
                  <div class="gwar-progress" style="margin-top: 4px"><i :style="{ width: `${Math.max(0, Math.min(100, Number(row.percent) || 0))}%` }"></i></div>
                </td>
                <td>{{ row.comment || '' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="hint">{{ ftLevelHint }}</div>

      <h2 style="margin: 18px 0 10px">今日运势榜</h2>
      <div class="member-toolbar">
        <input v-model="fortune.board.kw" type="search" placeholder="搜索群友名字 / OpenID">
        <select v-model="fortune.board.limit">
          <option value="30">前 30 名</option>
          <option value="50">前 50 名</option>
          <option value="100">前 100 名</option>
        </select>
        <span class="hint">{{ fortune.board.hint }}</span>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead>
            <tr>
              <th>#</th><th>群友</th><th>评分</th><th>等级</th><th>今日签文</th><th>幸运色</th><th>幸运数字</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!fortune.board.rows.length"><td colspan="7">没有匹配的群友</td></tr>
            <template v-else>
              <tr v-for="row in fortune.board.rows" :key="row.openid" style="cursor: pointer" @click="loadFortuneMember(row.openid, row.name)">
                <td>{{ row.rank }}</td>
                <td>{{ row.name }}</td>
                <td>{{ row.score }}</td>
                <td><span class="tag" :class="ftLevelClass(row.level)">{{ row.level }}</span></td>
                <td>{{ row.signLabel }} · {{ row.signTitle }} · {{ row.signGrade }}</td>
                <td>{{ row.color || '—' }}</td>
                <td>{{ row.number ?? '—' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="hint">点一行可以直接看 TA 今天的完整运势（和群里发 /运势 的结果完全一致）。</div>

      <h2 style="margin: 18px 0 10px">群友运势查询</h2>
      <div class="member-toolbar">
        <div class="member-picker" style="position: relative">
          <input
            v-model="fortune.lookupInput"
            autocomplete="off"
            placeholder="搜群友名字 / OpenID，↑↓ 选，回车看 TA 今天的运势"
            @input="onFtLookupInput"
            @keydown="onFtLookupKeydown"
          >
          <div v-if="fortune.lookupMenuOpen" class="picker-menu" style="display: block">
            <div
              v-for="(item, i) in fortune.lookupMenu"
              :key="item.openid"
              class="picker-item"
              :class="{ active: i === fortune.lookupActive }"
              @mousedown.prevent="pickFtMember(item)"
            >{{ item.name }}</div>
          </div>
        </div>
      </div>
      <div class="card" style="margin-top: 10px">
        <template v-if="fortune.lookupCard">
          <div class="btn-row" style="justify-content: space-between; align-items: flex-start">
            <div>
              <b style="font-size: 16px">{{ fortune.lookupCard.name || '群友' }}</b>
              <span class="tag" :class="ftLevelClass(fortune.lookupCard.fortune?.level || '')">{{ fortune.lookupCard.fortune?.level || '' }}</span>
              <span class="mono">{{ fortune.lookupCard.fortune?.score ?? '—' }} / 100</span>
            </div>
            <span class="hint">{{ fortune.lookupCard.date || '' }}</span>
          </div>
          <div class="gwar-progress" style="margin-top: 8px"><i :style="{ width: `${Math.max(0, Math.min(100, Number(fortune.lookupCard.fortune?.score) || 0))}%` }"></i></div>
          <div style="margin-top: 8px">{{ fortune.lookupCard.fortune?.levelComment || '' }}</div>

          <h3 style="margin-top: 14px">📜 今日签文 · {{ fortune.lookupCard.fortune?.sign?.label || '' }} · {{ fortune.lookupCard.fortune?.sign?.title || '' }} · {{ fortune.lookupCard.fortune?.sign?.grade || '' }}</h3>
          <blockquote style="margin: 6px 0; padding: 6px 12px; border-left: 2px solid var(--accent); background: var(--surface-2)">{{ fortune.lookupCard.fortune?.sign?.poem || '' }}</blockquote>
          <div><b>签意</b>：{{ fortune.lookupCard.fortune?.sign?.gist || '' }}</div>
          <div v-if="fortune.lookupCard.fortune?.sign?.tip"><b>提醒</b>：{{ fortune.lookupCard.fortune.sign.tip }}</div>

          <h3 style="margin-top: 14px">✅ 今日宜 / ⛔ 今日忌</h3>
          <div><b>宜</b>：{{ (fortune.lookupCard.fortune?.yi || []).join('、') }}</div>
          <div><b>忌</b>：{{ (fortune.lookupCard.fortune?.ji || []).join('、') }}</div>

          <h3 style="margin-top: 14px">🔮 分项运势</h3>
          <div v-for="(cat, i) in fortune.lookupCard.fortune?.cats || []" :key="i" style="margin-top: 4px">
            <span class="tag">{{ cat.name }} {{ cat.score }}/5</span> {{ cat.text || '' }}
          </div>

          <h3 style="margin-top: 14px">🍀 幸运锦囊</h3>
          <div>
            幸运数字：<b>{{ fortune.lookupCard.fortune?.lucky?.number ?? '—' }}</b> ·
            幸运颜色：<b>{{ fortune.lookupCard.fortune?.lucky?.color || '—' }}</b> ·
            幸运方位：<b>{{ fortune.lookupCard.fortune?.lucky?.direction || '—' }}</b> ·
            黄金时段：<b>{{ fortune.lookupCard.fortune?.lucky?.hour || '—' }}</b>
          </div>
          <div style="margin-top: 4px">
            幸运物：<b>{{ fortune.lookupCard.fortune?.lucky?.item || '—' }}</b>
            <template v-if="fortune.lookupCard.fortune?.lucky?.place"> · 幸运地点：<b>{{ fortune.lookupCard.fortune.lucky.place }}</b></template>
            · 幸运行动：{{ fortune.lookupCard.fortune?.lucky?.action || '—' }}
          </div>

          <h3 style="margin-top: 14px">✨ 今日一句</h3>
          <blockquote style="margin: 6px 0; padding: 6px 12px; border-left: 2px solid var(--accent); background: var(--surface-2)">
            {{ fortune.lookupCard.fortune?.saying?.text || '' }}
            <div v-if="fortune.lookupCard.fortune?.saying?.source" class="hint">—— {{ fortune.lookupCard.fortune.saying.source }}</div>
          </blockquote>
          <div v-if="fortune.lookupCard.fortune?.advice"><b>💡 今日建议</b>：{{ fortune.lookupCard.fortune.advice }}</div>
        </template>
        <div v-else class="hint">选一位群友，看看 TA 今天抽到了什么签、宜做什么、忌做什么。</div>
      </div>

      <h2 style="margin: 18px 0 10px">语料库</h2>
      <div class="card">
        <div><b>共 {{ fortune.library.total ?? 0 }} 条</b>（全部来自开源项目，运行时不联网）</div>
        <div style="margin-top: 6px">
          <span v-for="chip in ftLibraryChips" :key="chip.label" class="tag" style="margin: 2px 4px 2px 0">{{ chip.label }} {{ chip.value }}</span>
        </div>
        <div v-if="fortune.sources.length" class="table-wrap" style="margin-top: 10px">
          <table class="member-table">
            <thead><tr><th>开源项目</th><th>许可</th><th>用在哪</th></tr></thead>
            <tbody>
              <tr v-for="(s, i) in fortune.sources" :key="i">
                <td>{{ s.name }}</td><td>{{ s.license || '' }}</td><td>{{ s.usage || '' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="hint">
        运势按「OpenID + 东八区日期」确定性生成：同一人同一天固定，换人或换天就变，不联网、不写库。后台看到的就是群里 /运势 会发的同一份结果。
      </div>
    </div>
  </section>
</template>
