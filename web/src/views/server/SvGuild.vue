<!-- 服务器 · 公会：公会列表 / 详情编辑 / 成员贡献 / 公告 / 审批 + 公会战（报名 / 三路据点 / 军令 / 赛季） -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm, uiPrompt } from '@/api/client';
import DataPicker from '@/ui/DataPicker.vue';
import { guildNum } from './format';

interface GuildItem { id: number; name: string; ownerName?: string; memberCount?: number; contribution?: number; notice?: string; pending?: number }
interface MemberRow { openid: string; displayName?: string; role: string; gameName?: string; chatPoints?: number; donatedPoints?: number; contribution?: number; joinedAt?: string }
interface AnnRow { createdAt?: string; authorName?: string; atAll?: boolean; content?: string }
interface ReqRow { openid: string; displayName?: string; createdAt?: string }
interface WarPlayer { openid: string; displayName?: string; side: 'mine' | 'theirs'; lane: string; laneName?: string; isStarter?: boolean; score?: number }
interface WarTask { code: string; name: string; desc: string; reward: number; target?: number; progress?: number; claimed?: boolean; done?: boolean }
interface WarData {
  season?: { name?: string; endsAt?: string };
  stats?: { points?: number; wins?: number; draws?: number; losses?: number; streak?: number; flagsFor?: number; flagsAgainst?: number; guildId?: number };
  tier?: { tier?: { name?: string; icon?: string }; next?: { name?: string } | null; need?: number; progress?: number };
  rank?: number;
  war?: {
    id: number; guildA?: number; status?: string; aScore?: number; bScore?: number; aFlags?: number; bFlags?: number;
    aPower?: number; signupUntil?: string; endsAt?: string;
  } | null;
  opponent?: { name?: string } | null;
  players?: WarPlayer[];
  lanes?: { key: string; name: string; icon: string; mine: number; theirs: number; flag?: string; desc?: string }[];
  missions?: { starter?: boolean; tasks?: WarTask[] } | null;
  events?: { createdAt?: string; kind?: string; name?: string; points?: number; note?: string }[];
  leaderboard?: { guildId: number; guildName: string; points: number; wins: number; draws: number; losses: number; scoreFor: number; scoreAgainst: number }[];
  history?: { round: number; opponent?: string; result?: string; myFlags?: number; enemyFlags?: number; myScore?: number; enemyScore?: number; mvpName?: string; settledAt?: string; createdAt?: string }[];
}
interface Detail {
  guild: { id: number; name: string; joinMode?: string; createdAt?: string; memberCount?: number; contribution?: number; description?: string; notice?: string };
  ownerName?: string;
  members?: MemberRow[];
  announcements?: AnnRow[];
  requests?: ReqRow[];
}

const GWAR_LANES = [
  { key: 'vanguard', name: '前哨', icon: '🚩' },
  { key: 'center', name: '主阵', icon: '⚔️' },
  { key: 'throne', name: '王座', icon: '👑' },
];
const GWAR_TARGET = 1000;
const WAR_TABS: [string, string][] = [['overview', '战况'], ['roster', '阵容'], ['log', '战报'], ['rank', '赛季排行'], ['history', '历史']];

const list = ref<GuildItem[]>([]);
const totals = reactive({ guilds: 0, members: 0, contribution: 0, announcements: 0, liveWars: 0, wars: 0 });
const filter = ref('');
const selected = ref(0);
const detailLoading = ref(false);
const detail = ref<Detail | null>(null);
const editing = ref(false);
const adding = ref(false);
const syncing = ref(false);
const editForm = reactive({ name: '', desc: '', notice: '', mode: 'open', publish: false, atAll: false });

const war = ref<WarData | null>(null);
const warTab = ref('overview');
const warOpenid = ref('');
const warSignMember = ref('');
const warSignLane = ref('center');
const warOpenHours = ref(24);
const warChallengeName = ref('');

const filteredList = computed(() => {
  const kw = filter.value.trim().toLowerCase();
  return list.value.filter((g) => !kw || (g.name + ' ' + (g.ownerName || '')).toLowerCase().includes(kw));
});
const members = computed(() => detail.value?.members || []);
const maxContrib = computed(() => members.value.reduce((best, m) => Math.max(best, Number(m.contribution) || 0), 1));
const warPlayersMine = computed(() => (war.value?.players || []).filter((p) => p.side === 'mine'));
const startersCount = computed(() => warPlayersMine.value.filter((p) => p.isStarter).length);

function roleInfo(role: string): [string, string, string] {
  if (role === 'leader') return ['👑', '会长', 'green'];
  if (role === 'vice') return ['🎖', '副会长', 'orange'];
  return ['·', '成员', ''];
}
function noticeText(g: GuildItem): string {
  return g.notice ? String(g.notice).slice(0, 30) + (g.notice.length > 30 ? '…' : '') : '还没写公告';
}
function laneStarters(side: 'mine' | 'theirs', key: string): WarPlayer[] {
  return (war.value?.players || []).filter((p) => p.side === side && p.isStarter && p.lane === key);
}
function benchOf(side: 'mine' | 'theirs'): WarPlayer[] {
  return (war.value?.players || []).filter((p) => p.side === side && !p.isStarter);
}
function gwarTime(value?: string): string {
  return String(value || '').replace('T', ' ').slice(5, 16);
}
function gwarLeft(value?: string): string {
  const time = new Date(String(value || '').replace(' ', 'T')).getTime();
  if (!isFinite(time)) return '—';
  const diff = time - Date.now();
  if (diff <= 0) return '已到时间';
  const hours = Math.ceil(diff / 3600000);
  if (hours < 24) return hours + ' 小时';
  return Math.floor(hours / 24) + ' 天 ' + (hours % 24) + ' 小时';
}
function gwarResult(result?: string): { text: string; cls: string } {
  if (result === 'win') return { text: '胜', cls: 'green' };
  if (result === 'loss') return { text: '负', cls: 'red' };
  if (result === 'draw') return { text: '平', cls: 'orange' };
  return { text: '取消', cls: 'ghost' };
}
function gwarEventText(row: { kind?: string; name?: string; points?: number; note?: string }): string {
  const who = row.name ? row.name + ' · ' : '';
  if (row.kind === 'chat') return who + '群发言 +' + row.points + ' 战功';
  if (row.kind === 'donate') return who + '捐献 +' + row.points + ' 战功';
  if (row.kind === 'mission') return who + '军令 +' + row.points + ' 战功';
  if (row.kind === 'manual') return who + '补录 +' + row.points + ' 战功';
  if (row.kind === 'flag' || row.kind === 'settle' || row.kind === 'mvp' || row.kind === 'reward'
    || row.kind === 'match' || row.kind === 'cancel') return row.note || '';
  return who + (row.note || row.kind || '');
}
function gwarTierName(points: number): string {
  const tiers: [string, number][] = [['王者', 800], ['钻石', 500], ['铂金', 300], ['黄金', 150], ['白银', 60], ['青铜', 0]];
  for (const [name, min] of tiers) if (points >= min) return name;
  return '青铜';
}
const warTag = computed(() => {
  const w = war.value?.war;
  if (!w) return { text: '未开战', cls: '' };
  if (w.status === 'live') return { text: '进行中', cls: 'red' };
  if (w.status === 'signup') return { text: '报名中', cls: 'green' };
  if (w.status === 'ready') return { text: '等待匹配', cls: 'orange' };
  return { text: '已结束', cls: 'orange' };
});
const season = computed(() => war.value?.season || {});
const seasonStats = computed(() => war.value?.stats || {});
const seasonTier = computed(() => war.value?.tier || { tier: { name: '青铜', icon: '🥉' }, next: null, need: 0, progress: 0 });

async function load(): Promise<void> {
  try {
    const data = await api<any>('/api/guilds?limit=200&sort=contribution');
    list.value = data.guilds || [];
    const t = data.totals || {};
    totals.guilds = t.guilds || 0;
    totals.members = t.members || 0;
    totals.contribution = t.contribution || 0;
    totals.announcements = t.announcements || 0;
    totals.liveWars = t.liveWars || 0;
    totals.wars = t.wars || 0;
    const stillThere = list.value.some((g) => g.id === selected.value);
    if (!stillThere) selected.value = list.value.length ? list.value[0].id : 0;
    if (selected.value) await loadDetail(selected.value);
    else { detail.value = null; war.value = null; }
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function loadDetail(id: number): Promise<void> {
  selected.value = Number(id);
  editing.value = false;
  adding.value = false;
  detailLoading.value = true;
  try {
    const warUrl = '/api/guild/war?guildId=' + encodeURIComponent(String(id))
      + (warOpenid.value ? '&openid=' + encodeURIComponent(warOpenid.value) : '');
    const results = await Promise.all([
      api<Detail>('/api/guild/detail?id=' + encodeURIComponent(String(id))),
      api<WarData>(warUrl).catch(() => null),
    ]);
    detail.value = results[0];
    war.value = results[1];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  } finally {
    detailLoading.value = false;
  }
}

function startEdit(): void {
  const g = detail.value?.guild;
  if (!g) return;
  editForm.name = g.name || '';
  editForm.desc = g.description || '';
  editForm.notice = g.notice || '';
  editForm.mode = g.joinMode === 'approve' ? 'approve' : 'open';
  editForm.publish = false;
  editForm.atAll = false;
  editing.value = true;
}

async function guildPost(path: string, body: Record<string, unknown>): Promise<void> {
  try {
    const result = await api<{ message?: string }>(path, { method: 'POST', body: JSON.stringify(body) });
    showAlert(result.message || '已保存');
    editing.value = false;
    await load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function saveEdit(): Promise<void> {
  const data = detail.value;
  if (!data) return;
  const name = editForm.name.trim();
  const desc = editForm.desc.trim();
  const notice = editForm.notice.trim();
  if (name.length < 2 || name.length > 16) { showAlert('公会名要 2~16 个字', 'err'); return; }
  if (desc.length > 500) { showAlert('公会介绍最多 500 字', 'err'); return; }
  if (notice.length > 500) { showAlert('公告最多 500 字', 'err'); return; }
  await guildPost('/api/guild/update', {
    id: data.guild.id,
    name,
    description: desc,
    notice,
    joinMode: editForm.mode,
    publishNotice: editForm.publish && !!notice,
    atAll: editForm.atAll,
  });
}

async function delGuild(): Promise<void> {
  const g = detail.value?.guild;
  if (!g) return;
  const typed = await uiPrompt('解散「' + g.name + '」会清掉成员、公告和历史，且无法恢复。\n请输入公会名确认：');
  if (typed === null) return;
  if (typed.trim() !== g.name) { showAlert('名字不对，没解散', 'err'); return; }
  await guildPost('/api/guild/delete', { id: g.id, confirm: typed.trim() });
}

async function addMember(item: Record<string, unknown>): Promise<void> {
  const data = detail.value;
  if (!data) return;
  if (item.guildId) {
    showAlert('「' + (item.name || 'TA') + '」已经在「' + (item.guildName || '别的公会') + '」里了', 'err');
    return;
  }
  try {
    const result = await api<{ message?: string }>('/api/guild/member/add', {
      method: 'POST',
      body: JSON.stringify({ id: data.guild.id, openid: item.openid }),
    });
    showAlert(result.message || '已加入');
    adding.value = false;
    await loadDetail(data.guild.id);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function syncMembers(): Promise<void> {
  syncing.value = true;
  try {
    const result = await api<{ fetched?: number; added?: number }>('/api/members/sync', { method: 'POST', body: JSON.stringify({}) });
    showAlert('官方拉到 ' + result.fetched + ' 人，新补进本地 ' + result.added + ' 人');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  } finally {
    syncing.value = false;
  }
}

function memberAct(act: string, openid: string): void {
  const g = detail.value?.guild;
  if (!g) return;
  void (async () => {
    if (act === 'remove' && !await uiConfirm('把 TA 移出公会？TA 的贡献记录会一起清掉。')) return;
    if (act === 'transfer' && !await uiConfirm('把会长转给 TA？你会变成普通成员。')) return;
    const path = act === 'remove' ? '/api/guild/member/remove'
      : act === 'transfer' ? '/api/guild/member/transfer'
        : '/api/guild/member/role';
    const body: Record<string, unknown> = { id: g.id, openid };
    if (act === 'vice' || act === 'member') body.role = act;
    await guildPost(path, body);
  })();
}

function handleRequest(openid: string, approve: boolean): void {
  const g = detail.value?.guild;
  if (!g) return;
  void guildPost('/api/guild/request/handle', { id: g.id, openid, approve });
}

async function warReload(): Promise<void> {
  await loadDetail(selected.value);
}

async function warPost(path: string, body: Record<string, unknown>): Promise<void> {
  try {
    const result = await api<{ message?: string }>(path, { method: 'POST', body: JSON.stringify(body) });
    showAlert(result.message || '已保存');
    await warReload();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function warOpen(): Promise<void> {
  const g = detail.value?.guild;
  if (!g) return;
  const hours = Math.max(1, Math.min(168, Number(warOpenHours.value) || 24));
  await warPost('/api/guild/war/open', { guildId: g.id, hours });
}

async function warChallenge(): Promise<void> {
  const g = detail.value?.guild;
  if (!g) return;
  const target = warChallengeName.value.trim() || (await uiPrompt('要约战的公会名：') || '').trim();
  if (!target) { showAlert('先填公会名', 'err'); return; }
  await warPost('/api/guild/war/open', { guildId: g.id, target });
}

async function warMatch(): Promise<void> {
  if (!await uiConfirm('把报名截止时间提前到现在，并立即匹配对手？')) return;
  await warPost('/api/guild/war/match', {});
}

async function warSettle(): Promise<void> {
  const w = war.value?.war;
  if (!w || !await uiConfirm('提前结算这场战事？未夺的据点会按当前战功判给高的一方。')) return;
  await warPost('/api/guild/war/settle', { warId: w.id });
}

async function warSignup(): Promise<void> {
  const g = detail.value?.guild;
  if (!g) return;
  if (!warSignMember.value) { showAlert('先选一个成员', 'err'); return; }
  await warPost('/api/guild/war/signup', { guildId: g.id, openid: warSignMember.value, lane: warSignLane.value });
}

async function warRemoveSignup(): Promise<void> {
  const g = detail.value?.guild;
  if (!g) return;
  if (!warSignMember.value) { showAlert('先选一个成员', 'err'); return; }
  const m = members.value.find((item) => item.openid === warSignMember.value);
  const name = m?.displayName || '';
  if (!await uiConfirm('确定把' + (name ? '「' + name + '」' : '选中的成员') + '从公会战报名名单里移出吗？')) return;
  await warPost('/api/guild/war/cancel', { guildId: g.id, openid: warSignMember.value });
}

async function warScore(openid: string): Promise<void> {
  const w = war.value?.war;
  const input = await uiPrompt('补录多少战功？（正数，会记进 TA 所在的那一路）');
  if (input === null) return;
  const points = Math.trunc(Number(input));
  if (!isFinite(points) || points <= 0) { showAlert('战功要填正数', 'err'); return; }
  await warPost('/api/guild/war/score', { warId: w ? w.id : 0, openid, points, note: '网页补录' });
}

async function warMissionLoad(): Promise<void> {
  warOpenid.value = warMissionMember.value;
  await warReload();
}

const warMissionMember = ref('');

async function warMission(code: string): Promise<void> {
  const g = detail.value?.guild;
  if (!g) return;
  await warPost('/api/guild/war/mission', { guildId: g.id, openid: warOpenid.value, code });
}

async function warSeason(): Promise<void> {
  const seasonName = (await uiPrompt('新赛季名称（留空自动叫「第 N 赛季」）：', '') || '').trim();
  if (!await uiConfirm('确定结束当前赛季、开启新赛季？所有公会的赛季积分从 0 重算。')) return;
  await warPost('/api/guild/war/season', { name: seasonName });
}

async function onLaneChange(p: WarPlayer, lane: string): Promise<void> {
  const g = detail.value?.guild;
  if (!g || !war.value?.war) return;
  await warPost('/api/guild/war/lane', { guildId: g.id, openid: p.openid, lane });
}

defineExpose({
  reload: load,
});
</script>

<template>
  <div>
    <div class="guild-hero">
      <div class="crest">🏰</div>
      <div class="grow">
        <h2>公会总览</h2>
        <p class="hint">
          QQ 群里的组织关系：名字、介绍、公告、加入方式都能在这一页直接改；成员身份和入会申请也能在这里处理。数据存在机器人自己的 MySQL，不写 Plan。
        </p>
      </div>
      <button class="btn sm" @click="load">↻ 刷新</button>
    </div>
    <div class="grid" style="margin-bottom: 14px">
      <div class="card"><h3>公会</h3><div class="stat">{{ guildNum(totals.guilds) }}</div><div class="hint">已建立的组织</div></div>
      <div class="card"><h3>成员</h3><div class="stat">{{ guildNum(totals.members) }}</div><div class="hint">一人只能在一个公会</div></div>
      <div class="card"><h3>累计贡献</h3><div class="stat">{{ guildNum(totals.contribution) }}</div><div class="hint">群发言 + 捐献积分</div></div>
      <div class="card"><h3>公会战</h3><div class="stat">{{ guildNum(totals.liveWars) }}</div><div class="hint">进行中 · 累计 {{ guildNum(totals.wars) }} 场</div></div>
      <div class="card"><h3>公告</h3><div class="stat">{{ guildNum(totals.announcements) }}</div><div class="hint">历史留底条数</div></div>
    </div>
    <div class="guild-layout">
      <div class="card guild-list">
        <div class="guild-list-head">
          <input v-model="filter" type="search" placeholder="搜索公会 / 会长" />
        </div>
        <div>
          <div v-if="!filteredList.length" class="guild-empty">没有匹配的公会</div>
          <button
            v-for="(g, i) in filteredList"
            :key="g.id"
            class="guild-item"
            :class="{ active: g.id === selected }"
            @click="loadDetail(g.id)"
          >
            <div class="guild-item-title"><span class="rank">{{ i + 1 }}.</span>{{ g.name }}</div>
            <div class="guild-item-note">会长 <b>{{ g.ownerName || '未知' }}</b> · {{ guildNum(g.memberCount) }} 人 · 贡献 {{ guildNum(g.contribution) }}</div>
            <div class="guild-item-note">{{ noticeText(g) }} <span v-if="g.pending" class="tag orange">待审 {{ g.pending }}</span></div>
          </button>
        </div>
      </div>
      <div class="guild-detail">
        <div v-if="detailLoading && !detail" class="card guild-empty">加载详情…</div>
        <div v-else-if="!detail" class="card guild-empty">还没有公会。群里发 /公会 创建 名字 就能建第一个。</div>
        <template v-else>
          <div class="card guild-banner">
            <div class="guild-banner-head">
              <h2>🏰 {{ detail.guild.name }}</h2>
              <div class="btn-row">
                <button v-if="!editing" class="btn sm" @click="startEdit">✏️ 编辑资料</button>
                <button v-else class="btn sm" @click="editing = false">收起编辑</button>
                <button v-if="!adding" class="btn sm" @click="adding = true">➕ 拉人进会</button>
                <button v-else class="btn sm" @click="adding = false">收起拉人</button>
                <button class="btn sm danger" @click="delGuild">解散</button>
              </div>
            </div>
            <div class="meta">
              <span class="tag green">会长（Q 群昵称）{{ detail.ownerName || '未知' }}</span>
              <span class="tag">{{ detail.guild.joinMode === 'approve' ? '需审批' : '自由加入' }}</span>
              <span class="tag">建于 {{ String(detail.guild.createdAt || '').slice(0, 10) }}</span>
              <span class="tag">{{ guildNum(detail.guild.memberCount) }} 人</span>
            </div>
            <div v-if="adding" class="guild-adder">
              <DataPicker
                kind="member"
                show-scope
                placeholder="搜群昵称 / 游戏角色 / 群名，↑↓ 选，回车加入"
                @pick="addMember($event as Record<string, unknown>)"
              />
              <button class="btn sm" :disabled="syncing" title="调官方接口把没发过言的群友也补进本地库" @click="syncMembers">
                {{ syncing ? '同步中…' : '同步官方群成员' }}
              </button>
              <button class="btn sm" @click="adding = false">关闭</button>
            </div>
            <div v-if="editing" class="guild-editor">
              <div class="guild-edit-row">
                <div class="field"><label>公会名（2~16 字）</label><input v-model="editForm.name" maxlength="16" /></div>
                <div class="field">
                  <label>加入方式</label>
                  <select v-model="editForm.mode">
                    <option value="open">自由加入</option>
                    <option value="approve">需审批</option>
                  </select>
                </div>
              </div>
              <div class="field"><label>公会介绍（最多 500 字，留空即清空）</label><textarea v-model="editForm.desc" maxlength="500" rows="3"></textarea></div>
              <div class="field"><label>公告（最多 500 字，留空即清空名片公告）</label><textarea v-model="editForm.notice" maxlength="500" rows="3"></textarea></div>
              <div class="field">
                <label class="guild-check"><input v-model="editForm.publish" type="checkbox"> 同时记进公告历史</label>
                <label class="guild-check"><input v-model="editForm.atAll" type="checkbox"> 历史里标 @全员</label>
              </div>
              <div class="btn-row">
                <button class="btn primary" @click="saveEdit">保存修改</button>
                <button class="btn" @click="editing = false">取消</button>
                <span class="hint">群里成员看到的就是这里的内容</span>
              </div>
            </div>
            <div class="guild-metrics">
              <div class="guild-metric"><b>{{ guildNum(detail.guild.contribution) }}</b><span>总贡献</span></div>
              <div class="guild-metric"><b>{{ (detail.members || []).length }}</b><span>在册成员</span></div>
              <div class="guild-metric"><b>{{ (detail.announcements || []).length }}</b><span>历史公告</span></div>
              <div class="guild-metric"><b>{{ (detail.requests || []).length }}</b><span>待审批</span></div>
            </div>
            <div v-if="detail.guild.description" class="guild-intro"><b>📖 公会介绍 · </b>{{ detail.guild.description }}</div>
            <div v-else class="guild-intro empty">还没写公会介绍。点右上角「编辑资料」或群里 /公会 介绍 &lt;文本&gt; 都能加。</div>
            <div v-if="detail.guild.notice" class="guild-notice">{{ detail.guild.notice }}</div>
            <div v-else class="guild-notice empty">还没发过公告。点「编辑资料」写，群里 /公会 公告 &lt;文本&gt; 也行。</div>
          </div>

          <div v-if="war" class="card gwar-card">
            <div class="gwar-head">
              <h3>⚔️ 公会战 · {{ season.name || '' }}
                <span class="tag" :class="warTag.cls">{{ warTag.text }}</span>
              </h3>
              <div class="btn-row">
                <button class="btn sm" @click="warReload">↻ 刷新</button>
                <button class="btn sm" @click="warOpen">开战</button>
                <button class="btn sm" @click="warChallenge">约战</button>
              </div>
            </div>
            <div class="gwar-season">
              <div class="gwar-cell gwar-tiercell">
                <span class="ico">{{ seasonTier.tier?.icon }}</span>
                <div><b>{{ seasonTier.tier?.name }}</b><span>{{ guildNum(seasonStats.points) }} 分 · 排名 #{{ guildNum(war.rank) }}</span></div>
              </div>
              <div class="gwar-cell"><span>战绩</span><b>{{ guildNum(seasonStats.wins) }} 胜 {{ guildNum(seasonStats.draws) }} 平 {{ guildNum(seasonStats.losses) }} 负</b></div>
              <div class="gwar-cell"><span>连胜</span><b>{{ guildNum(seasonStats.streak) }}</b></div>
              <div class="gwar-cell"><span>赛季战旗</span><b>{{ guildNum(seasonStats.flagsFor) }}:{{ guildNum(seasonStats.flagsAgainst) }}</b></div>
              <div class="gwar-cell"><span>赛季剩余</span><b>{{ gwarLeft(season.endsAt) }}</b></div>
            </div>
            <div class="gwar-progress"><i :style="{ width: (seasonTier.progress || 0) + '%' }"></i></div>
            <div class="hint">
              {{ seasonTier.next ? '距' + seasonTier.next.name + '还差 ' + guildNum(seasonTier.need) + ' 分' : '已是最高段位' }} · 赛季积分：胜 30 + 连胜加成，平 15，负 10
            </div>
            <div class="gwar-tabs">
              <button
                v-for="[key, label] in WAR_TABS"
                :key="key"
                class="gwar-tab"
                :class="{ active: warTab === key }"
                @click="warTab = key"
              >{{ label }}</button>
            </div>

            <template v-if="warTab === 'overview'">
              <template v-if="!war.war">
                <div class="gwar-empty">本赛季还没开战。开一场报名 24 小时的战事，截止后按战力自动匹配；也可以直接约战某个公会。</div>
                <div class="gwar-form">
                  <label class="hint">报名时长</label>
                  <input v-model.number="warOpenHours" type="number" min="1" max="168" style="width: 70px" /> 小时
                  <button class="btn primary sm" @click="warOpen">开战</button>
                  <span style="width: 12px"></span>
                  <DataPicker v-model="warChallengeName" kind="guild" placeholder="要约战的公会名（可选）" style="width: 220px" />
                  <button class="btn sm" @click="warChallenge">约战</button>
                </div>
                <div class="hint">规则：每会 8 人首发，三路据点；单路先到 1000 战功夺旗，三面旗定胜负；发言 / 捐献 / 军令都能加战功。</div>
              </template>
              <template v-else-if="war.war.status === 'signup' || war.war.status === 'ready'">
                <div class="gwar-vs">
                  <div class="gwar-vs-side"><b>{{ detail.guild.name }}</b><span>{{ war.war.status === 'ready' ? '阵容已锁定' : '报名中' }} · 战力 {{ guildNum(war.war.aPower) }}</span></div>
                  <div class="gwar-vs-mid"><b>VS</b>{{ (war.opponent && war.opponent.name) || '待匹配' }}</div>
                  <div class="gwar-vs-side right"><b>{{ (war.opponent && war.opponent.name) || '待匹配' }}</b><span>{{ war.war.status === 'signup' ? '截止剩 ' + gwarLeft(war.war.signupUntil) : '等待匹配' }}</span></div>
                </div>
                <div class="gwar-form">
                  <b>{{ startersCount }}/8</b>
                  <span class="hint">首发{{ warPlayersMine.length > startersCount ? ' · ' + (warPlayersMine.length - startersCount) + ' 替补' : '' }}</span>
                </div>
                <div class="gwar-form">
                  <select v-model="warSignMember">
                    <option value="">— 选成员 —</option>
                    <option v-for="m in members" :key="m.openid" :value="m.openid">{{ m.displayName || '某位群友' }} · {{ roleInfo(m.role)[1] }}</option>
                  </select>
                  <select v-model="warSignLane">
                    <option v-for="lane in GWAR_LANES" :key="lane.key" :value="lane.key">{{ lane.icon }} {{ lane.name }}</option>
                  </select>
                  <button class="btn primary sm" @click="warSignup">报名</button>
                  <button class="btn sm" @click="warRemoveSignup">取消报名</button>
                  <button v-if="war.war.status === 'signup'" class="btn sm" @click="warMatch">立即截止并匹配</button>
                </div>
                <div class="hint">报名成功的成员在战事开打后，群发言 / 捐献 / 军令都会累计战功。</div>
              </template>
              <template v-else-if="war.war.status === 'live'">
                <div class="gwar-vs">
                  <div class="gwar-vs-side"><b>{{ detail.guild.name }}</b><span>战旗 {{ war.war.aFlags }} · 战功 {{ guildNum(war.war.aScore) }}</span></div>
                  <div class="gwar-vs-mid"><b>VS</b>剩 {{ gwarLeft(war.war.endsAt) }}</div>
                  <div class="gwar-vs-side right"><b>{{ (war.opponent && war.opponent.name) || '待匹配' }}</b><span>战旗 {{ war.war.bFlags }} · 战功 {{ guildNum(war.war.bScore) }}</span></div>
                </div>
                <div class="gwar-lanes">
                  <div v-for="lane in war.lanes || []" :key="lane.key" class="gwar-lane">
                    <div class="gwar-lane-head"><span>{{ lane.icon }} {{ lane.name }}</span>
                      <span v-if="lane.flag === 'mine'" class="gwar-flag">🏳️ 我方夺旗</span>
                      <span v-else-if="lane.flag === 'theirs'" class="gwar-flag theirs">🏴 对方夺旗</span>
                      <span v-else class="hint">先到 {{ GWAR_TARGET }}</span>
                    </div>
                    <div class="gwar-lane-score">{{ guildNum(lane.mine) }} <small>:</small> {{ guildNum(lane.theirs) }}</div>
                    <div class="gwar-bar"><i :style="{ width: Math.min(100, Math.round(lane.mine / GWAR_TARGET * 100)) + '%' }"></i></div>
                    <div class="gwar-bar enemy"><i :style="{ width: Math.min(100, Math.round(lane.theirs / GWAR_TARGET * 100)) + '%' }"></i></div>
                    <div class="hint">{{ lane.desc }}</div>
                  </div>
                </div>
                <div class="gwar-actions">
                  <button class="btn sm danger" @click="warSettle">提前结算</button>
                  <span class="hint">三面旗到手会自动提前结束；也可以中途认输结算</span>
                </div>
                <div class="section" style="margin: 14px 0 0">
                  <h3 style="font-size: 12px; color: var(--muted)">今日军令</h3>
                  <div class="gwar-form">
                    <select v-model="warMissionMember">
                      <option value="">— 选成员 —</option>
                      <option v-for="m in members" :key="m.openid" :value="m.openid">{{ m.displayName || '某位群友' }} · {{ roleInfo(m.role)[1] }}</option>
                    </select>
                    <button class="btn sm" @click="warMissionLoad">查军令</button>
                    <span class="hint">选择出战成员查看今日三条军令</span>
                  </div>
                  <template v-if="war.missions">
                    <div v-if="!war.missions.starter" class="gwar-empty">这名成员在替补席，军令要等补上首发才算</div>
                    <div v-for="(task, i) in war.missions.tasks || []" :key="task.code" class="gwar-mission">
                      <div class="grow"><b>{{ i + 1 }}. {{ task.name }}</b><small>{{ task.desc }} · 奖励 {{ task.reward }} 战功</small></div>
                      <span v-if="task.claimed" class="tag green">已领</span>
                      <button v-else-if="task.done" class="btn sm primary" @click="warMission(task.code)">领取 +{{ task.reward }}</button>
                      <span v-else class="tag">{{ task.progress }}/{{ task.target }}</span>
                    </div>
                  </template>
                </div>
              </template>
              <div v-else class="gwar-empty">这场战事已经结束。看「战报 / 历史」复盘，或者开下一场。</div>
            </template>

            <template v-else-if="warTab === 'roster'">
              <div v-if="!war.war" class="gwar-empty">还没有战事，先开一场再报名</div>
              <div v-else-if="!(war.players || []).length" class="gwar-empty">双方都还没人报名</div>
              <template v-else>
                <div class="gwar-roster">
                  <div v-for="side in ['mine', 'theirs'] as const" :key="side" class="gwar-team">
                    <h4>{{ side === 'mine' ? '🏰 ' + ((detail && detail.guild.name) || '本会') : '🛡 ' + ((war.opponent && war.opponent.name) || '对手') }}</h4>
                    <div v-for="lane in GWAR_LANES" :key="lane.key" class="gwar-lane-group">
                      <div class="hd">{{ lane.icon }} {{ lane.name }}（{{ laneStarters(side, lane.key).length }}）</div>
                      <div v-if="!laneStarters(side, lane.key).length" class="gwar-empty" style="padding: 4px">（空）</div>
                      <div v-for="p in laneStarters(side, lane.key)" :key="p.openid" class="gwar-player" :class="{ bench: !p.isStarter }">
                        <span class="nm">{{ p.displayName || '某位群友' }}</span>
                        <span v-if="side !== 'mine'" class="tag">{{ p.laneName || '' }}</span>
                        <span class="sc">{{ guildNum(p.score) }}</span>
                        <span v-if="side === 'mine'" class="acts">
                          <select class="gwar-lane-sel" title="换到另一路" :value="p.lane" @change="onLaneChange(p, ($event.target as HTMLSelectElement).value)">
                            <option v-for="l in GWAR_LANES" :key="l.key" :value="l.key">{{ l.name }}</option>
                          </select>
                          <button class="btn sm" title="手动补录战功" @click="warScore(p.openid)">补分</button>
                        </span>
                      </div>
                    </div>
                    <div v-if="benchOf(side).length" class="gwar-lane-group">
                      <div class="hd">🪑 替补（{{ benchOf(side).length }}）</div>
                      <div v-for="p in benchOf(side)" :key="p.openid" class="gwar-player bench">
                        <span class="nm">{{ p.displayName || '某位群友' }}</span>
                        <span v-if="side !== 'mine'" class="tag">{{ p.laneName || '' }}</span>
                        <span class="tag">替补</span>
                        <span class="sc">{{ guildNum(p.score) }}</span>
                        <span v-if="side === 'mine'" class="acts">
                          <select class="gwar-lane-sel" title="换到另一路" :value="p.lane" @change="onLaneChange(p, ($event.target as HTMLSelectElement).value)">
                            <option v-for="l in GWAR_LANES" :key="l.key" :value="l.key">{{ l.name }}</option>
                          </select>
                          <button class="btn sm" title="手动补录战功" @click="warScore(p.openid)">补分</button>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="hint">「补分」用于把线下 / 游戏里打出来的战功补录进来；换路只影响之后的战功，已经记下的不会搬走。</div>
              </template>
            </template>

            <template v-else-if="warTab === 'log'">
              <div v-if="!(war.events || []).length" class="gwar-empty">还没有战报。报名、夺旗、结算都会记在这里</div>
              <div v-for="(row, i) in war.events || []" :key="i" class="gwar-event">
                <time>{{ gwarTime(row.createdAt) }}</time><div>{{ gwarEventText(row) }}</div>
              </div>
            </template>

            <template v-else-if="warTab === 'rank'">
              <div v-if="!(war.leaderboard || []).length" class="gwar-empty">本赛季还没有结算过战事，打完第一场就有排名</div>
              <template v-else>
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>#</th><th>公会</th><th>段位</th><th>积分</th><th>战绩</th><th>战功</th></tr></thead>
                    <tbody>
                      <tr v-for="(row, i) in war.leaderboard" :key="row.guildId" :style="row.guildId === war.stats?.guildId ? 'background: var(--accent-soft)' : ''">
                        <td>{{ i + 1 }}</td>
                        <td>{{ row.guildName }} <span v-if="row.guildId === war.stats?.guildId" class="tag green">本会</span></td>
                        <td>{{ gwarTierName(row.points) }}</td>
                        <td><b>{{ guildNum(row.points) }}</b></td>
                        <td>{{ guildNum(row.wins) }}胜 {{ guildNum(row.draws) }}平 {{ guildNum(row.losses) }}负</td>
                        <td>{{ guildNum(row.scoreFor) }}:{{ guildNum(row.scoreAgainst) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div class="gwar-actions">
                  <button class="btn sm" @click="warSeason">开启新赛季</button>
                  <span class="hint">提前换季会结束当前赛季，积分从 0 重算（战绩保留在历史）</span>
                </div>
              </template>
            </template>

            <template v-else>
              <div v-if="!(war.history || []).length" class="gwar-empty">还没有历史战事</div>
              <div v-else class="table-wrap">
                <table>
                  <thead><tr><th>轮次</th><th>对手</th><th>结果</th><th>战旗</th><th>战功</th><th>MVP</th><th>时间</th></tr></thead>
                  <tbody>
                    <tr v-for="(row, i) in war.history" :key="i">
                      <td>第 {{ row.round }} 轮</td>
                      <td>{{ row.opponent || '—' }}</td>
                      <td><span class="tag" :class="gwarResult(row.result).cls">{{ gwarResult(row.result).text }}</span></td>
                      <td>{{ guildNum(row.myFlags) }}:{{ guildNum(row.enemyFlags) }}</td>
                      <td>{{ guildNum(row.myScore) }}:{{ guildNum(row.enemyScore) }}</td>
                      <td>{{ row.mvpName || '—' }}</td>
                      <td class="hint">{{ String(row.settledAt || row.createdAt || '').slice(5, 16) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>

          <div class="card">
            <div class="guild-section-title"><h3>成员 · 贡献排行</h3><span class="hint">每分钟发言 1 点 + 捐献积分</span></div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>身份</th><th>群友</th><th>游戏角色</th><th>贡献</th><th>加入</th><th>操作</th></tr></thead>
                <tbody>
                  <tr v-if="!members.length"><td colspan="6" class="guild-empty">还没有成员</td></tr>
                  <tr v-for="m in members" :key="m.openid">
                    <td><span class="tag" :class="roleInfo(m.role)[2]">{{ roleInfo(m.role)[0] }} {{ roleInfo(m.role)[1] }}</span></td>
                    <td class="guild-member-name">{{ m.displayName || '某位群友' }}</td>
                    <td><span v-if="m.gameName" class="tag green">{{ m.gameName }}</span><span v-else class="hint">未绑定</span></td>
                    <td class="guild-contrib">
                      <div class="guild-contrib-val"><span>发言 {{ guildNum(m.chatPoints) }} · 捐 {{ guildNum(m.donatedPoints) }}</span><b>{{ guildNum(m.contribution) }}</b></div>
                      <div class="guild-bar"><i :style="{ width: Math.round((Number(m.contribution) || 0) / maxContrib * 100) + '%' }"></i></div>
                    </td>
                    <td class="hint">{{ String(m.joinedAt || '').slice(0, 10) }}</td>
                    <td>
                      <span v-if="m.role === 'leader'" class="hint">会长</span>
                      <div v-else class="guild-acts">
                        <button v-if="m.role === 'vice'" class="btn sm" title="降为普通成员" @click="memberAct('member', m.openid)">撤副会</button>
                        <button v-else class="btn sm" title="设为副会长" @click="memberAct('vice', m.openid)">设副会</button>
                        <button class="btn sm" title="把会长转给 TA" @click="memberAct('transfer', m.openid)">转让</button>
                        <button class="btn sm danger" title="移出公会" @click="memberAct('remove', m.openid)">移出</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="card">
            <div class="guild-section-title"><h3>公告历史</h3><span class="hint">最新在前 · 最多 50 条</span></div>
            <div v-if="!(detail.announcements || []).length" class="guild-empty">还没发过公告</div>
            <div v-for="(a, i) in detail.announcements || []" :key="i" class="guild-ann-item">
              <div class="guild-ann-meta">
                <b>{{ String(a.createdAt || '').slice(5) }}</b>
                <span>{{ a.authorName || '某位群友' }}</span>
                <span v-if="a.atAll" class="tag orange">@全员</span>
              </div>
              <div class="guild-ann-text">{{ a.content }}</div>
            </div>
          </div>
          <div class="card">
            <div class="guild-section-title"><h3>待审批</h3><span class="hint">这里点同意也能入会</span></div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>申请人</th><th>时间</th><th>操作</th></tr></thead>
                <tbody>
                  <tr v-if="!(detail.requests || []).length"><td colspan="3" class="guild-empty">没有待审批的申请</td></tr>
                  <tr v-for="r in detail.requests || []" :key="r.openid">
                    <td>{{ r.displayName || '某位群友' }}</td>
                    <td class="hint">{{ String(r.createdAt || '').slice(5) }}</td>
                    <td>
                      <div class="guild-acts">
                        <button class="btn sm primary" @click="handleRequest(r.openid, true)">同意</button>
                        <button class="btn sm danger" @click="handleRequest(r.openid, false)">拒绝</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
