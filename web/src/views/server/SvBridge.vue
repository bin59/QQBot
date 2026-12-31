<!-- 服务器 · 群服互通：MCQQBotBridge 自研插件的多服务器配置（转发 / 播报 / 模板 / 群内指令 / 游戏管理员） -->
<script setup lang="ts">
import { reactive, ref } from 'vue';
import { api, showAlert, uiConfirm, uiPrompt } from '@/api/client';

interface McCommand { name: string; command: string; permission: 'all' | 'admin' }
interface SrvItem {
  id: string; name: string; token: string; groupOpenid: string;
  enabled?: boolean; relayGameToQQ?: boolean; relayQQToGame?: boolean; relayJoinLeave?: boolean; relayDeath?: boolean;
  allowBind?: boolean; forceBind?: boolean; bindKickMessage?: string; bindMinutes?: number; loginCodeMinutes?: number;
  platforms?: string[]; relayGameFormat?: string; relayQQFormat?: string; joinFormat?: string; leaveFormat?: string;
  deathFormat?: string; bindSuccessReply?: string; qqBlockWords?: string[] | string; gameBlockWords?: string[] | string;
  qqCooldownSec?: number; bindKeyword?: string; mcCommandsEnabled?: boolean; mcCommandPrefix?: string;
  mcAdmins?: string[]; mcPublicCommands?: string[] | string; mcCommands?: McCommand[];
  connected?: boolean; players?: string[]; pendingBinds?: number; pluginVersion?: string;
  // UI 状态（不进 payload）
  __open?: boolean; __fold?: { relay?: boolean; cmd?: boolean };
  __qqWords?: string; __gameWords?: string; __publicCmds?: string;
  __adminPick?: string; __adminManual?: string;
}
interface GroupItem { groupOpenid: string; name?: string; displayName?: string }
interface MemberItem { openid: string; name?: string; groupName?: string; c2cName?: string }

const emit = defineEmits<{ (e: 'status', v: string): void }>();

const servers = ref<SrvItem[]>([]);
const groups = ref<GroupItem[]>([]);
const members = ref<MemberItem[]>([]);
const globalEnabled = ref('1');
const heartbeat = ref(120);
const hint = ref('正在加载…');
const wsUrl = ref('');
const saving = ref(false);

function mcWords(value: string[] | string | null | undefined): string[] {
  if (Array.isArray(value)) return value;
  return String(value || '').split(/[,，、;；\n]+/).map((item) => item.trim()).filter(Boolean);
}
function mcToken(): string {
  let s = 'mc_';
  for (let i = 0; i < 24; i += 1) s += '0123456789abcdef'[Math.floor(Math.random() * 16)];
  return s;
}
function mcMemberName(openid: string): string {
  const hit = members.value.find((m) => m.openid === openid);
  return hit ? (hit.groupName || hit.name || hit.c2cName || ('群友 ' + String(openid).slice(-4))) : 'OpenID ' + String(openid || '').slice(-6);
}
function mcGroupName(openid: string): string {
  if (!openid) return '';
  const g = groups.value.find((item) => item.groupOpenid === openid);
  return g ? (g.displayName || g.name || ('群 ' + String(openid).slice(-6))) : '未知群 ' + String(openid).slice(-8);
}
function platLabel(srv: SrvItem): string {
  const plats = srv.platforms && srv.platforms.length ? srv.platforms : ['java'];
  return plats.map((p) => (p === 'bedrock' ? '基岩' : 'Java')).join(' + ');
}
function isOpen(srv: SrvItem): boolean {
  return srv.__open !== undefined ? !!srv.__open : servers.value.length === 1;
}
function relayCount(srv: SrvItem): number {
  let n = 0;
  if (srv.relayGameToQQ !== false) n += 1;
  if (srv.relayQQToGame !== false) n += 1;
  if (srv.relayJoinLeave !== false) n += 1;
  if (srv.relayDeath !== false) n += 1;
  return n;
}
function relaySum(srv: SrvItem): string {
  const blockCount = mcWords(srv.__qqWords).length + mcWords(srv.__gameWords).length;
  return '转发/播报开 ' + relayCount(srv) + '/4' + (blockCount ? ' · 屏蔽词 ' + blockCount : '');
}
function cmdSum(srv: SrvItem): string {
  const adminCount = (srv.mcAdmins || []).length;
  const cmdCount = (srv.mcCommands || []).length;
  return '群指令' + (srv.mcCommandsEnabled === false ? '关' : '开') + ' · 前缀 ' + (srv.mcCommandPrefix || '!')
    + (adminCount ? ' · 管理员 ' + adminCount : '') + (cmdCount ? ' · 自定义 ' + cmdCount : '');
}
function memberCandidates(srv: SrvItem): MemberItem[] {
  const admins = srv.mcAdmins || [];
  return members.value.filter((m) => admins.indexOf(m.openid) < 0);
}
function memberLabel(m: MemberItem): string {
  return m.groupName || m.name || m.c2cName || ('群友 ' + String(m.openid).slice(-4));
}
function srvFlags(srv: SrvItem): { text: string; cls: string }[] {
  const flags: { text: string; cls: string }[] = [];
  if (srv.enabled === false) flags.push({ text: '已停用', cls: 'off' });
  if (!srv.groupOpenid) flags.push({ text: '未选 QQ 群', cls: 'warn' });
  if (srv.forceBind === true) flags.push({ text: '强制绑定', cls: 'warn' });
  if ((srv.pendingBinds || 0) > 0) flags.push({ text: '待绑定 ' + srv.pendingBinds, cls: '' });
  return flags;
}
function headStatus(srv: SrvItem): { text: string; cls: string; title: string } {
  return srv.connected === true
    ? { text: '插件在线', cls: 'green', title: '' }
    : { text: '未连接', cls: 'orange', title: '插件未连接：确认该服 plugins/MCQQBotBridge/config.yml 里的 bridge.url 与 token' };
}
function playerText(srv: SrvItem): string {
  if (srv.connected) {
    const players = srv.players || [];
    return '在线 ' + players.length + ' 人' + (players.length ? '（' + players.slice(0, 2).join('、') + (players.length > 2 ? ' 等' : '') + '）' : '');
  }
  return srv.pluginVersion ? '插件 ' + srv.pluginVersion : '';
}

function markEdited(): void { hint.value = '有改动，点「保存全部」生效'; }

function toggleOpen(srv: SrvItem): void { srv.__open = !isOpen(srv); }
function toggleFold(srv: SrvItem, key: 'relay' | 'cmd'): void {
  if (!srv.__fold) srv.__fold = {};
  srv.__fold[key] = !srv.__fold[key];
}
function hasFold(srv: SrvItem, key: 'relay' | 'cmd'): boolean {
  return !!(srv.__fold && srv.__fold[key]);
}

function togglePlat(srv: SrvItem, plat: string, checked: boolean): void {
  const cur = srv.platforms && srv.platforms.length ? srv.platforms : ['java'];
  let next = checked ? Array.from(new Set(cur.concat(plat))) : cur.filter((p) => p !== plat);
  if (!next.length) {
    next = [plat];
    showAlert('绑定平台至少要选一个（Java / 基岩）', 'err');
  }
  srv.platforms = next;
  markEdited();
}

function addCommand(srv: SrvItem): void {
  if (!Array.isArray(srv.mcCommands)) srv.mcCommands = [];
  srv.mcCommands.push({ name: '', command: '', permission: 'all' });
  markEdited();
}
function delCommand(srv: SrvItem, idx: number): void {
  if (Array.isArray(srv.mcCommands)) srv.mcCommands.splice(idx, 1);
  markEdited();
}
function addAdmin(srv: SrvItem): void {
  const picked = srv.__adminPick || '';
  if (!picked) { showAlert('先在下拉里选一个群友', 'err'); return; }
  if (!Array.isArray(srv.mcAdmins)) srv.mcAdmins = [];
  if (srv.mcAdmins.indexOf(picked) < 0) srv.mcAdmins.push(picked);
  srv.__adminPick = '';
  markEdited();
}
function addAdminManual(srv: SrvItem): void {
  const value = String(srv.__adminManual || '').trim();
  if (!value) { showAlert('先填 OpenID', 'err'); return; }
  if (!Array.isArray(srv.mcAdmins)) srv.mcAdmins = [];
  value.split(/[,，、;；\s]+/).forEach((one) => {
    const id = one.trim();
    if (id && srv.mcAdmins && srv.mcAdmins.indexOf(id) < 0) srv.mcAdmins.push(id);
  });
  srv.__adminManual = '';
  markEdited();
}
function removeAdmin(srv: SrvItem, openid: string): void {
  srv.mcAdmins = (srv.mcAdmins || []).filter((one) => one !== openid);
  markEdited();
}

function addServer(): void {
  const n = servers.value.length + 1;
  servers.value.push({
    id: 'server' + n, name: '新服务器 ' + n, token: mcToken(), groupOpenid: '',
    relayGameToQQ: true, relayQQToGame: true, relayJoinLeave: true, relayDeath: true,
    allowBind: true, forceBind: false, bindKickMessage: '请先在 QQ 群绑定账号后再进服：在群里发送「绑定 {code}」（{minutes} 分钟内有效）',
    bindMinutes: 5, loginCodeMinutes: 15, platforms: ['java'], enabled: true, relayGameFormat: '', relayQQFormat: '',
    joinFormat: '', leaveFormat: '', deathFormat: '', bindSuccessReply: '',
    qqBlockWords: [], gameBlockWords: [], qqCooldownSec: 0, bindKeyword: '绑定',
    mcCommandsEnabled: true, mcCommandPrefix: '!', mcAdmins: [], mcCommands: [], mcPublicCommands: ['list', 'help'],
    connected: false, players: [], pendingBinds: 0, __open: true, __fold: {},
    __qqWords: '', __gameWords: '', __publicCmds: 'list, help', __adminPick: '', __adminManual: '',
  });
  hint.value = '已添加，填好后点「保存全部」';
}

async function delServer(srv: SrvItem): Promise<void> {
  if (!await uiConfirm('删除服务器「' + (srv.name || srv.id) + '」？记得点「保存全部」才会生效。')) return;
  servers.value = servers.value.filter((s) => s !== srv);
  hint.value = '已删除，点「保存全部」生效';
}

async function testServer(srv: SrvItem): Promise<void> {
  const text = await uiPrompt('发到【' + (srv.name || srv.id) + '】游戏里的测试消息：', '后台测试消息');
  if (!text) return;
  try {
    await api('/api/mcbridge/send', { method: 'POST', body: JSON.stringify({ serverId: srv.id, text }) });
    showAlert('已发送到游戏内聊天', 'ok');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function payload(): Record<string, unknown>[] {
  return servers.value.map((s) => ({
    id: s.id, name: s.name, token: s.token, groupOpenid: s.groupOpenid || '',
    enabled: s.enabled !== false,
    relayGameToQQ: s.relayGameToQQ !== false,
    relayQQToGame: s.relayQQToGame !== false,
    relayJoinLeave: s.relayJoinLeave !== false,
    relayDeath: s.relayDeath !== false,
    allowBind: s.allowBind !== false,
    forceBind: s.forceBind === true,
    bindKickMessage: s.bindKickMessage || '',
    bindMinutes: Number(s.bindMinutes) || 5,
    loginCodeMinutes: Number(s.loginCodeMinutes) || 15,
    platforms: (s.platforms && s.platforms.length) ? s.platforms : ['java'],
    relayGameFormat: s.relayGameFormat || '',
    relayQQFormat: s.relayQQFormat || '',
    joinFormat: s.joinFormat || '',
    leaveFormat: s.leaveFormat || '',
    deathFormat: s.deathFormat || '',
    bindSuccessReply: s.bindSuccessReply || '',
    qqBlockWords: mcWords(s.__qqWords),
    gameBlockWords: mcWords(s.__gameWords),
    qqCooldownSec: Number(s.qqCooldownSec) || 0,
    bindKeyword: s.bindKeyword || '绑定',
    mcCommandsEnabled: s.mcCommandsEnabled !== false,
    mcCommandPrefix: s.mcCommandPrefix || '!',
    mcAdmins: Array.isArray(s.mcAdmins) ? s.mcAdmins : mcWords(s.mcAdmins),
    mcPublicCommands: mcWords(s.__publicCmds == null ? (s.mcPublicCommands == null ? 'list, help' : s.mcPublicCommands) : s.__publicCmds),
    mcCommands: (Array.isArray(s.mcCommands) ? s.mcCommands : [])
      .map((cmd) => ({ name: cmd.name || '', command: cmd.command || '', permission: cmd.permission === 'admin' ? 'admin' : 'all' }))
      .filter((cmd) => cmd.name || cmd.command),
  }));
}

async function load(): Promise<void> {
  wsUrl.value = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/bridge';
  const state = await api<any>('/api/mcbridge/state');
  const groupsData = await api<{ groups?: GroupItem[] }>('/api/groups');
  groups.value = groupsData.groups || [];
  try {
    const membersData = await api<{ members?: MemberItem[] }>('/api/members?limit=all&sort=messages');
    members.value = membersData.members || [];
  } catch { members.value = []; }
  const prev = new Map<string, SrvItem>();
  servers.value.forEach((s) => { if (s.id) prev.set(s.id, s); });
  servers.value = (state.servers || []).map((srv: SrvItem) => {
    const copy = { ...srv } as SrvItem;
    const old = prev.get(srv.id);
    if (old) {
      copy.__open = old.__open;
      copy.__fold = old.__fold;
      copy.__adminPick = old.__adminPick || '';
      copy.__adminManual = old.__adminManual || '';
    } else {
      copy.__adminPick = '';
      copy.__adminManual = '';
    }
    copy.__qqWords = mcWords(srv.qqBlockWords).join(', ');
    copy.__gameWords = mcWords(srv.gameBlockWords).join(', ');
    copy.__publicCmds = mcWords(srv.mcPublicCommands == null ? ['list', 'help'] : srv.mcPublicCommands).join(', ');
    return copy;
  });
  const gcfg = state.config || {};
  globalEnabled.value = gcfg.enabled === false ? '0' : '1';
  heartbeat.value = gcfg.heartbeatSec || 120;
  hint.value = state.enabled
    ? ('已配置 ' + servers.value.length + ' 台服务器，在线 ' + servers.value.filter((s) => s.connected).length + ' 台')
    : '群服互通网关未启用';
  emit('status', '');
}

async function save(): Promise<void> {
  try {
    saving.value = true;
    await api('/api/mcbridge/settings', {
      method: 'POST',
      body: JSON.stringify({ servers: payload(), enabled: globalEnabled.value !== '0', heartbeatSec: Number(heartbeat.value) || 120 }),
    });
    await load();
    showAlert('群服互通配置已保存', 'ok');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  } finally {
    saving.value = false;
  }
}

defineExpose({ reload: () => load().catch((e: Error) => { hint.value = '加载失败'; showAlert(e.message, 'err'); }) });
</script>

<template>
  <div>
    <div class="card mcb-global">
      <div class="mcb-global-row">
        <h3>群服互通</h3>
        <label class="mcb-inline" title="总开关关掉后插件会被拒绝连接（关闭码 4002），重新打开后插件会自动连回来">
          总开关
          <select v-model="globalEnabled">
            <option value="1">开启</option>
            <option value="0">关闭</option>
          </select>
        </label>
        <label class="mcb-inline" title="写进握手 Hello 的 interval；插件本身另有心跳间隔配置">
          心跳
          <input v-model.number="heartbeat" type="number" min="10" max="600" step="1" />
          秒
        </label>
        <span class="mcb-spacer"></span>
        <span class="hint mono">{{ wsUrl }}</span>
        <button class="btn sm" @click="addServer">＋ 添加服务器</button>
        <button class="btn sm primary" :disabled="saving" @click="save">保存全部</button>
        <button class="btn sm" @click="load">↻ 刷新状态</button>
      </div>
      <div class="mcb-global-foot">
        <span class="hint">{{ hint }}</span>
      </div>
    </div>

    <div v-if="!servers.length" class="card">
      <div class="hint" style="margin: 0">还没有配置服务器。点「＋ 添加服务器」，填好 token、选对应 QQ 群，再点「保存全部」。</div>
    </div>

    <div v-for="(srv, idx) in servers" :key="srv.id || idx" class="card mcb-card" :class="{ open: isOpen(srv) }">
      <div class="mcb-head" role="button" tabindex="0" :aria-expanded="isOpen(srv)" @click="toggleOpen(srv)" @keydown.enter.prevent="toggleOpen(srv)" @keydown.space.prevent="toggleOpen(srv)">
        <span class="mcb-caret">{{ isOpen(srv) ? '▾' : '▸' }}</span>
        <span class="mcb-dot" :class="{ on: srv.connected }"></span>
        <h3 class="mcb-title">{{ srv.name || srv.id || '新服务器' }} <span class="mcb-id mono">{{ srv.id }}</span></h3>
        <span class="tag" :class="headStatus(srv).cls" :title="headStatus(srv).title">{{ headStatus(srv).text }}</span>
        <span class="mcb-meta">{{ mcGroupName(srv.groupOpenid) || '未选群' }}</span>
        <span class="mcb-meta">{{ platLabel(srv) }}</span>
        <span v-if="playerText(srv)" class="mcb-meta" :title="srv.connected && (srv.players || []).length > 2 ? (srv.players || []).join('、') : ''">{{ playerText(srv) }}</span>
        <span v-for="f in srvFlags(srv)" :key="f.text" class="mcb-flag" :class="f.cls">{{ f.text }}</span>
      </div>

      <div v-if="isOpen(srv)" class="mcb-body">
        <div class="mcb-grid">
          <div class="field"><label>标识（英文/数字）</label><input v-model="srv.id" @input="markEdited" /></div>
          <div class="field"><label>显示名称</label><input v-model="srv.name" @input="markEdited" /></div>
          <div class="field"><label>Token（插件 service.token）</label><input v-model="srv.token" @input="markEdited" /></div>
          <div class="field">
            <label>对应 QQ 群</label>
            <select v-model="srv.groupOpenid" @change="markEdited">
              <option value="">— 选 QQ 群 —</option>
              <option v-for="g in groups" :key="g.groupOpenid" :value="g.groupOpenid">{{ g.displayName || g.name || ('群 ' + g.groupOpenid.slice(-6)) }}</option>
              <option v-if="srv.groupOpenid && !groups.some((g) => g.groupOpenid === srv.groupOpenid)" :value="srv.groupOpenid">未知群 {{ srv.groupOpenid.slice(-8) }}</option>
            </select>
          </div>
          <div class="field">
            <label>绑定平台（Java / 基岩）</label>
            <div class="mcb-plats">
              <label v-for="p in ['java', 'bedrock']" :key="p">
                <input
                  type="checkbox"
                  :checked="((srv.platforms && srv.platforms.length ? srv.platforms : ['java']).indexOf(p) >= 0)"
                  @change="togglePlat(srv, p, ($event.target as HTMLInputElement).checked)"
                />
                {{ p === 'java' ? 'Java' : '基岩' }}
              </label>
            </div>
          </div>
          <div class="field"><label title="游戏内 /qqbot bind 申请到的验证码有效期，默认 5 分钟">验证码有效期（分）</label><input v-model.number="srv.bindMinutes" type="number" @input="markEdited" /></div>
          <div class="field"><label title="强制绑定踢出提示里的 4 位数字绑定码有效期，默认 15 分钟">踢出码有效期（分）</label><input v-model.number="srv.loginCodeMinutes" type="number" @input="markEdited" /></div>
          <div class="field"><label title="QQ 群里发「关键词 #码」完成绑定，默认 绑定">绑定关键词</label><input v-model="srv.bindKeyword" @input="markEdited" /></div>
        </div>
        <div class="mcb-checks">
          <label><input v-model="srv.enabled" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 启用这台服务器</label>
          <label><input v-model="srv.allowBind" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 允许游戏内绑定</label>
          <label><input v-model="srv.forceBind" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 强制绑定（未绑定踢出）</label>
        </div>
        <div class="field mcb-kick">
          <label>强制绑定踢出提示（{code} 绑定码 / {player} 玩家名 / {minutes} 有效期分钟）</label>
          <input v-model="srv.bindKickMessage" @input="markEdited" />
        </div>

        <div class="mcb-fold">
          <button type="button" class="mcb-fold-btn" :aria-expanded="hasFold(srv, 'relay')" @click="toggleFold(srv, 'relay')">
            <span class="mcb-caret">{{ hasFold(srv, 'relay') ? '▾' : '▸' }}</span>转发、模板与屏蔽词
            <span class="mcb-fold-sum">{{ relaySum(srv) }}</span>
          </button>
          <div v-if="hasFold(srv, 'relay')" class="mcb-fold-body">
            <div class="mcb-checks">
              <label><input v-model="srv.relayGameToQQ" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 游戏聊天 → QQ</label>
              <label><input v-model="srv.relayQQToGame" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> QQ 聊天 → 游戏</label>
              <label><input v-model="srv.relayJoinLeave" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 进退服播报</label>
              <label><input v-model="srv.relayDeath" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 死亡播报</label>
            </div>
            <div class="mcb-grid">
              <div class="field"><label>QQ→游戏 冷却（秒，0=不限）</label><input v-model.number="srv.qqCooldownSec" type="number" @input="markEdited" /></div>
              <div class="field"><label>QQ→游戏 屏蔽词（逗号分隔）</label><input v-model="srv.__qqWords" @input="markEdited" /></div>
              <div class="field"><label>游戏→QQ 屏蔽词（逗号分隔）</label><input v-model="srv.__gameWords" @input="markEdited" /></div>
            </div>
            <div class="mcb-grid mcb-tpl" style="margin-top: 10px">
              <div class="field"><label>游戏→QQ 模板（{server} {player} {message}）</label><input v-model="srv.relayGameFormat" @input="markEdited" /></div>
              <div class="field"><label>QQ→游戏 模板（{server} {name} {content}）</label><input v-model="srv.relayQQFormat" @input="markEdited" /></div>
              <div class="field"><label>进服播报模板（{server} {player}）</label><input v-model="srv.joinFormat" @input="markEdited" /></div>
              <div class="field"><label>退服播报模板（{server} {player}）</label><input v-model="srv.leaveFormat" @input="markEdited" /></div>
              <div class="field"><label>死亡播报模板（{server} {player} {killer} {message}）</label><input v-model="srv.deathFormat" @input="markEdited" /></div>
              <div class="field"><label>绑定成功回复模板（{server} {player} {member} {platform} {uuidNote}）</label><input v-model="srv.bindSuccessReply" @input="markEdited" /></div>
            </div>
            <div class="hint">模板留空 = 用默认；占位符不认识的会原样保留。屏蔽词不分大小写，命中任意一个就不转（QQ→游戏看群消息，游戏→QQ看聊天和死亡播报）。</div>
          </div>
        </div>

        <div class="mcb-fold">
          <button type="button" class="mcb-fold-btn" :aria-expanded="hasFold(srv, 'cmd')" @click="toggleFold(srv, 'cmd')">
            <span class="mcb-caret">{{ hasFold(srv, 'cmd') ? '▾' : '▸' }}</span>群内 MC 指令
            <span class="mcb-fold-sum">{{ cmdSum(srv) }}</span>
          </button>
          <div v-if="hasFold(srv, 'cmd')" class="mcb-fold-body">
            <div class="hint" style="margin: 0 0 8px">群里发「前缀+指令」由插件执行；同群配了多台服务器会同时发给每台、分别回结果。普通群友可发「普通群友可用指令」和选「所有人可用」的自定义指令；游戏管理员可执行任意指令。</div>
            <div class="mcb-checks">
              <label><input v-model="srv.mcCommandsEnabled" type="checkbox" :true-value="true" :false-value="false" @change="markEdited"> 允许群里输入 MC 指令</label>
            </div>
            <div class="mcb-grid">
              <div class="field"><label>群内指令前缀（默认 !）</label><input v-model="srv.mcCommandPrefix" @input="markEdited" /></div>
              <div class="field"><label>普通群友可用指令（逗号分隔，默认 list, help；可写 time query 这种多词指令）</label><input v-model="srv.__publicCmds" @input="markEdited" /></div>
            </div>
            <div class="field mcb-admins-field">
              <label>游戏管理员（可执行任意 MC 指令；普通群友可发上面的「普通群友可用指令」与选「所有人可用」的自定义指令）</label>
              <div class="mcb-chips">
                <template v-if="(srv.mcAdmins || []).length">
                  <span v-for="openid in srv.mcAdmins" :key="openid" class="mcb-chip">
                    {{ mcMemberName(openid) }}
                    <button type="button" class="mcb-chip-x" title="移出游戏管理员" @click="removeAdmin(srv, openid)">×</button>
                  </span>
                </template>
                <span v-else class="hint">还没设游戏管理员</span>
              </div>
              <div class="mcb-admin-add">
                <select v-model="srv.__adminPick">
                  <option value="">— 从群友里选 —</option>
                  <option v-for="m in memberCandidates(srv)" :key="m.openid" :value="m.openid">{{ memberLabel(m) }}</option>
                </select>
                <button type="button" class="btn sm" @click="addAdmin(srv)">＋ 加为游戏管理员</button>
                <input v-model="srv.__adminManual" type="text" placeholder="或粘贴 OpenID 后点右边按钮" />
                <button type="button" class="btn sm" @click="addAdminManual(srv)">＋ 按 OpenID 加</button>
              </div>
            </div>
            <div class="field mcb-cmds-field">
              <label>自定义 MC 指令（群里发「前缀+触发词」执行；权限选「仅游戏管理员」的只有游戏管理员能用）</label>
              <div class="mcb-cmds">
                <div v-if="!(srv.mcCommands || []).length" class="hint">还没有自定义指令</div>
                <div v-for="(cmd, ci) in srv.mcCommands" :key="ci" class="mcb-cmd-row">
                  <input v-model="cmd.name" type="text" placeholder="触发词（如 在线）" @input="markEdited" />
                  <input v-model="cmd.command" type="text" placeholder="MC 指令（如 list、time set day，可写 {args}）" @input="markEdited" />
                  <select v-model="cmd.permission" title="权限" @change="markEdited">
                    <option value="all">所有人可用</option>
                    <option value="admin">仅游戏管理员</option>
                  </select>
                  <button type="button" class="btn sm danger" @click="delCommand(srv, ci)">删</button>
                </div>
              </div>
              <button type="button" class="btn sm" @click="addCommand(srv)">＋ 加一条自定义指令</button>
            </div>
          </div>
        </div>

        <div class="act-toolbar mcb-acts">
          <button class="btn sm" @click="testServer(srv)">发测试消息到游戏</button>
          <button class="btn sm danger" @click="delServer(srv)">删除这台</button>
          <span class="hint grow" style="margin: 0">待绑定验证码：{{ srv.pendingBinds || 0 }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
