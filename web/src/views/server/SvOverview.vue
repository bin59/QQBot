<!-- 服务器 · 概况：Plan 统计卡 + 群服互通实时在线 + 服务器卡片 + 当前在线表 -->
<script setup lang="ts">
import { reactive, ref } from 'vue';
import { api } from '@/api/client';
import { svDuration, svNum, svWhen } from './format';

interface SrvPlayer { name: string; platform?: string; seconds?: number | null; ping?: number | null }
interface SrvCard {
  id?: number; name?: string; webAddress?: string; version?: string; live?: boolean;
  lastSampleAt?: number | null; online?: number; onlinePlayers?: SrvPlayer[]; todayActive?: number;
  totalPlayers?: number; tps?: number | null; mspt?: number | null; cpu?: number | null;
  todayPlayers?: string[]; todayActiveSource?: string;
}
interface BridgeCard {
  id?: string; name?: string; connected?: boolean; serverInfo?: { serverName?: string; serverVersion?: string; hasGeyser?: boolean };
  pluginVersion?: string; players?: { name: string; bedrock?: boolean }[]; count?: number;
  source?: string; lastSeen?: number; online?: number;
}
interface OnlineRow { name: string; serverId?: number; serverName?: string; platform?: string; seconds?: number | null; ping?: number | null }

const emit = defineEmits<{ (e: 'status', v: string): void }>();

const loading = ref(true);
const loadError = ref('');
const summary = reactive<Record<string, number | null | undefined>>({});
const onlineCount = ref<number | null>(null);
const onlineSource = ref('');
const planOnlineCount = ref<number | null>(null);
const bridgeInfo = reactive<{ available: boolean; enabled?: boolean; total: number; connected: number; onlineCount: number; servers: BridgeCard[] }>({
  available: false, total: 0, connected: 0, onlineCount: 0, servers: [],
});
const servers = ref<SrvCard[]>([]);
const onlineRows = ref<OnlineRow[]>([]);
const onlineNote = ref('');

function hostOf(webAddress: string | undefined): string {
  return String(webAddress || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}
function serverName(srv: SrvCard, duplicate: boolean): string {
  if (!duplicate) return srv.name || ('服务器 #' + srv.id);
  const h = hostOf(srv.webAddress);
  return h ? (srv.name + ' @ ' + h) : (srv.name || '');
}
function liveTag(srv: SrvCard): { text: string; cls: string } {
  if (srv.live) return { text: '运行中', cls: 'green' };
  if (srv.lastSampleAt) return { text: '离线', cls: 'red' };
  return { text: '无采样', cls: 'ghost' };
}
function playerTip(p: SrvPlayer): string {
  return '已在线 ' + svDuration(p.seconds) + (p.ping === null || p.ping === undefined ? '' : ' · ' + svNum(p.ping) + 'ms');
}
function todayLine(srv: SrvCard): string {
  const names = srv.todayPlayers || [];
  if (!srv.todayActive) return '今日活跃：今天还没人登录';
  return '今日活跃（' + svNum(srv.todayActive) + ' 人）：' + names.join('、')
    + (Number(srv.todayActive) > names.length ? ' …等' : '');
}
function sampleLine(srv: SrvCard): string {
  if (!srv.lastSampleAt) return '还没有 TPS 采样';
  return '最近采样：' + svWhen(srv.lastSampleAt) + (srv.live ? '' : '（采样已过期，服务器可能没开）')
    + (srv.mspt === null || srv.mspt === undefined ? '' : ' · MSPT ' + svNum(srv.mspt, 1))
    + (srv.cpu === null || srv.cpu === undefined ? '' : ' · CPU ' + svNum(srv.cpu, 1) + '%');
}
function bridgeTitle(b: BridgeCard): string { return b.name || b.id || '服务器'; }
function bridgeMeta(b: BridgeCard): string {
  if (!b.connected) return '最后连接 ' + (b.lastSeen ? svWhen(b.lastSeen) : '无记录');
  const info = b.serverInfo || {};
  const parts: string[] = [];
  if (info.serverName && info.serverName !== bridgeTitle(b)) parts.push(info.serverName);
  if (info.serverVersion) parts.push(info.serverVersion);
  if (b.pluginVersion) parts.push('插件 ' + b.pluginVersion);
  if (info.hasGeyser) parts.push('Geyser 互通');
  return parts.join(' · ');
}
function bridgeSourceText(b: BridgeCard): string {
  if (b.source === 'live') return '在线来自 MCQQBotBridge PLAYER_LIST 实时查询';
  if (b.source === 'events') return '在线来自插件进退服事件（该插件版本不支持 PLAYER_LIST）';
  return '等待插件连接';
}
const bridgeCountText = (): string => bridgeInfo.available
  ? `共 ${bridgeInfo.total} 台 · 已连接 ${bridgeInfo.connected} 台 · 在线 ${svNum(bridgeInfo.onlineCount)} 人`
  : '';
const bridgeHint = (): string => !bridgeInfo.available
  ? '还没有配置群服互通服务器：去「服务器 → 群服互通」子页添加（填 token、选对应的 QQ 群，插件连上后这里就会显示实时在线玩家）。'
  : (bridgeInfo.enabled === false ? '群服互通总开关现在是关闭的（去「群服互通」子页打开）' : '');

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    const data = await api<any>('/api/server/overview');
    const bridge = data.bridge || { available: false, enabled: false, total: 0, connected: 0, onlineCount: 0, servers: [] };
    Object.assign(bridgeInfo, bridge);
    emit('status', '');

    if (!data.available) {
      Object.keys(summary).forEach((k) => { summary[k] = null; });
      onlineCount.value = null;
      onlineNote.value = '';
      if (bridge.connected > 0) {
        // Plan 未连上时，在线玩家仍用 MCQQBotBridge 的实时名单
        onlineCount.value = bridge.onlineCount;
        onlineNote.value = '群服互通实时（MCQQBotBridge PLAYER_LIST）';
        const onlyBridge: OnlineRow[] = [];
        (bridge.servers || []).forEach((srv: BridgeCard) => {
          if (!srv.connected) return;
          (srv.players || []).forEach((p) => {
            onlyBridge.push({ name: p.name, serverId: srv.id as number, serverName: srv.name, platform: p.bedrock ? 'bedrock' : 'java', seconds: null, ping: null });
          });
        });
        onlineRows.value = onlyBridge;
        onlineSource.value = '来自 MCQQBotBridge 实时查询';
      } else {
        onlineCount.value = null;
        onlineNote.value = '未连接';
        onlineRows.value = [];
        onlineSource.value = '';
      }
      servers.value = [];
      emit('status', 'Plan 未连接');
      loading.value = false;
      return;
    }

    const sum = data.summary || {};
    Object.keys(sum).forEach((k) => { summary[k] = sum[k]; });
    servers.value = data.servers || [];
    onlineRows.value = data.online || [];
    onlineCount.value = data.onlineCount;
    onlineSource.value = data.onlineSource === 'bridge' ? '来自 MCQQBotBridge 实时查询' : '来自 Plan 采样';
    onlineNote.value = data.onlineSource === 'bridge'
      ? '群服互通实时（MCQQBotBridge PLAYER_LIST）· ' + bridge.connected + ' / ' + bridge.total + ' 台插件已连接'
        + ' · Plan 采样在线 ' + svNum(data.planOnlineCount) + ' 人'
      : 'Plan 采样在线' + (servers.value.length > 1
        ? ' · ' + servers.value.filter((item) => item.online > 0).length + ' / ' + servers.value.length + ' 台有人'
        : '') + (bridgeInfo.available ? ' · 群服互通插件未连接，显示的是 Plan 的采样' : '');
    emit('status', (sum.serverName || '服务器') + ' · Plan ' + (sum.version || '—'));
    loading.value = false;
  } catch (error) {
    loading.value = false;
    loadError.value = (error as Error).message;
    emit('status', '加载失败');
  }
}

defineExpose({ reload: load });
</script>

<template>
  <div>
    <div class="grid">
      <div class="card">
        <h3>在线玩家</h3>
        <div class="stat">{{ (onlineCount === null || onlineCount === undefined) ? '—' : svNum(onlineCount) + ' 人' }}</div>
        <div class="hint">{{ loading ? '全部服务器当前在线' : (onlineNote || '未连接') }}</div>
      </div>
      <div class="card">
        <h3>今日活跃</h3>
        <div class="stat">{{ loading ? '—' : svNum(summary.todayActive) + ' 人' }}</div>
        <div class="hint">今天登录过的玩家（去重）</div>
      </div>
      <div class="card">
        <h3>总玩家</h3>
        <div class="stat">{{ loading ? '—' : svNum(summary.players) + ' 人' }}</div>
        <div class="hint">注册玩家总数 · 7 天新增 {{ svNum(summary.weekNew) }}</div>
      </div>
      <div class="card">
        <h3>TPS / MSPT</h3>
        <div class="stat">{{ summary.tps === null || summary.tps === undefined ? '—' : Number(summary.tps).toFixed(1) }}</div>
        <div class="hint">MSPT {{ svNum(summary.mspt, 1) }} · 主服务器</div>
      </div>
      <div class="card">
        <h3>CPU / 内存</h3>
        <div class="stat">{{ svNum(summary.cpu, 1) }}%</div>
        <div class="hint">内存 {{ summary.ramMb ? svNum(Number(summary.ramMb) / 1024, 1) + ' GB' : '—' }}</div>
      </div>
      <div class="card">
        <h3>实体 / 区块</h3>
        <div class="stat">{{ svNum(summary.entities) }}</div>
        <div class="hint">区块 {{ svNum(summary.chunks) }}</div>
      </div>
    </div>

    <div class="btn-row" style="justify-content: space-between; margin: 18px 0 10px">
      <h2 style="margin: 0">
        🟢 群服互通 · 实时在线（MCQQBotBridge）
        <span class="hint">{{ bridgeCountText() }}</span>
      </h2>
      <span class="hint">每台服务器一张卡：插件连接状态 + MCQQBotBridge 实时在线玩家（PLAYER_LIST）</span>
    </div>
    <div class="sv-srv-grid">
      <div v-if="!bridgeInfo.available" class="hint">{{ bridgeHint() }}</div>
      <template v-else>
        <div v-for="b in bridgeInfo.servers" :key="b.id || b.name" class="card sv-srv-card">
          <div class="sv-srv-head">
            <h3>🟢 {{ bridgeTitle(b) }}</h3>
            <span class="tag" :class="b.connected ? 'green' : 'orange'">{{ b.connected ? '插件在线' : '未连接' }}</span>
            <span class="sv-srv-meta">{{ bridgeMeta(b) }}</span>
          </div>
          <div class="sv-srv-stats two">
            <div><b style="color: var(--accent)">{{ svNum(b.count) }}</b><span>在线玩家</span></div>
            <div><b>{{ b.source === 'live' ? '实时' : b.source === 'events' ? '事件' : '—' }}</b><span>数据来源</span></div>
          </div>
          <div class="sv-srv-players">
            <template v-if="b.players && b.players.length">
              <span v-for="p in b.players" :key="p.name" class="tag green">{{ p.name }}{{ p.bedrock ? ' ·基岩' : '' }}</span>
            </template>
            <span v-else class="sv-srv-empty">{{ b.connected ? '当前没人在线' : '插件未连接（去「群服互通」子页看怎么接）' }}</span>
          </div>
          <div class="sv-srv-line">{{ bridgeSourceText(b) }}</div>
        </div>
        <div v-if="bridgeHint()" class="hint">{{ bridgeHint() }}</div>
      </template>
    </div>

    <div class="btn-row" style="justify-content: space-between; margin: 18px 0 10px">
      <h2 style="margin: 0">
        📊 Plan 数据 · 服务器
        <span class="hint">{{ servers.length ? '共 ' + servers.length + ' 台' : '' }}</span>
      </h2>
      <span class="hint">每台服务器一张卡片：今日活跃 / 总玩家 / TPS + 活跃玩家名单</span>
    </div>
    <div class="sv-srv-grid">
      <div v-if="loadError || (!loading && !servers.length && !loadError)" class="hint">
        {{ loadError ? 'Plan 未连接：' + loadError : 'Plan 库里还没有服务器记录' }}
      </div>
      <template v-else>
        <div v-for="srv in servers" :key="srv.id || srv.name" class="card sv-srv-card">
          <div class="sv-srv-head">
            <h3>🖥 {{ serverName(srv, servers.filter((s) => s.name === srv.name).length > 1) }}</h3>
            <span class="tag" :class="liveTag(srv).cls">{{ liveTag(srv).text }}</span>
            <span class="sv-srv-meta">{{ srv.webAddress || '' }}{{ srv.version ? ' · Plan ' + srv.version : '' }}</span>
          </div>
          <div class="sv-srv-stats">
            <div><b style="color: var(--accent)">{{ svNum(srv.online) }}</b><span>在线</span></div>
            <div><b>{{ svNum(srv.todayActive) }}</b><span>今日活跃</span></div>
            <div><b>{{ svNum(srv.totalPlayers) }}</b><span>总玩家</span></div>
            <div><b>{{ srv.tps === null || srv.tps === undefined ? '—' : Number(srv.tps).toFixed(1) }}</b><span>TPS</span></div>
          </div>
          <div class="sv-srv-players">
            <template v-if="srv.onlinePlayers && srv.onlinePlayers.length">
              <span v-for="p in srv.onlinePlayers" :key="p.name" class="tag green" :title="playerTip(p)">
                {{ p.name }}{{ p.platform === 'bedrock' ? ' ·基岩' : '' }}
              </span>
            </template>
            <span v-else class="sv-srv-empty">
              {{ (srv.online || 0) > 0 ? '在线 ' + svNum(srv.online) + ' 人（名单采样滞后）' : '当前没人在线' }}
            </span>
          </div>
          <div class="sv-srv-line">{{ todayLine(srv) }}</div>
          <div class="sv-srv-line">{{ sampleLine(srv) }}</div>
        </div>
      </template>
    </div>

    <h2 style="margin: 18px 0 10px">
      当前在线玩家 <span class="hint">{{ onlineSource }}</span>
    </h2>
    <div class="card table-wrap">
      <table>
        <thead>
          <tr><th>玩家</th><th>服务器</th><th>平台</th><th>在线时长</th><th>延迟</th></tr>
        </thead>
        <tbody>
          <tr v-if="loading"><td colspan="5">加载中…</td></tr>
          <tr v-else-if="!onlineRows.length">
            <td colspan="5">
              <div class="hint">{{ onlineNote === '未连接' ? 'Plan 未连接' : '当前没人在线' }}</div>
            </td>
          </tr>
          <tr v-for="(row, i) in onlineRows" :key="row.name + '-' + i">
            <td>{{ row.name }}</td>
            <td>{{ row.serverName || ('服务器 #' + (row.serverId || '?')) }}</td>
            <td>{{ row.platform === 'bedrock' ? '基岩' : 'Java' }}</td>
            <td>{{ row.seconds === null || row.seconds === undefined ? '—' : svDuration(row.seconds) }}</td>
            <td>{{ row.ping === null || row.ping === undefined ? '—' : svNum(row.ping) + ' ms' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
