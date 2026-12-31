<!-- 服务器 · 兑换南瓜币：选群绑定玩家榜 + 紧凑配置 + 双分页 + 推送 + 积分自检 -->
<script setup lang="ts">
import { reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';

interface GroupItem { groupOpenid: string; name?: string; displayName?: string }
interface BoardRow { openid: string; name?: string; rank?: number; points?: number; coins?: number; playerName?: string; platform?: string; canExchange?: boolean; reason?: string; key?: string }
interface RecordRow { createdAt: string; name?: string; key?: string; playerName?: string; serverId?: string; points?: number; coins?: number; mode?: string; status?: string; detail?: string }
interface AuditRow { key: string; name?: string; points?: number; spentPoints?: number; fishPoints?: number; gap?: number }

const PE_SIZES = [10, 20, 50, 100];

const groups = ref<GroupItem[]>([]);
const bridgeServers = ref<{ id: string; name?: string; connected?: boolean }[]>([]);
const cfg = reactive({
  groupId: '',
  enabled: '1',
  rate: 2,
  serverId: '',
  minPoints: 1,
  dailyEnabled: '0',
  dailyTime: '20:00',
  intervalEnabled: '0',
  intervalMin: 60,
  pushEnabled: '1',
});
const pushPicked = ref<string[]>([]);
const lastInfo = ref('');
const hint = ref('');
const saveHint = ref('');

const board = reactive({ rows: [] as BoardRow[], total: 0, ready: 0, page: 1, size: 20 });
const records = reactive({ rows: [] as RecordRow[], total: 0, page: 1, size: 20 });
const boardHint = ref('');
const audit = reactive({ rows: [] as AuditRow[], totals: {} as Record<string, number>, gap: 0, hint: '—' });
const repairing = ref(false);

function groupLabel(g: GroupItem): string {
  return g.displayName || g.name || ('群 ' + g.groupOpenid.slice(-6));
}
const pushHint = (): string => pushPicked.value.length ? '已选 ' + pushPicked.value.length + ' 个群' : '未勾选 = 不推送';
const peHintText = (): string =>
  '总积分（签到 / 钓鱼 / 游戏 / 活动全部累加，含群聊与私聊账户）按 1 积分 = '
  + cfg.rate + ' 南瓜币兑换 · 通过 MCQQBotBridge 执行 eco give'
  + (bridgeServers.value.length
    ? ' · 在线服务器 ' + bridgeServers.value.filter((s) => s.connected).length + '/' + bridgeServers.value.length
    : ' · 暂无桥接服务器');

function applyConfig(c: Record<string, unknown>, servers: { id: string; name?: string; connected?: boolean }[]): void {
  cfg.groupId = String(c.groupId || '');
  cfg.enabled = c.enabled === false ? '0' : '1';
  cfg.rate = c.rate == null ? 2 : Number(c.rate);
  cfg.serverId = String(c.serverId || '');
  cfg.minPoints = c.minPoints == null ? 1 : Number(c.minPoints);
  cfg.dailyEnabled = c.dailyEnabled ? '1' : '0';
  cfg.dailyTime = String(c.dailyTime || '20:00');
  cfg.intervalEnabled = c.intervalEnabled ? '1' : '0';
  cfg.intervalMin = c.intervalMin == null ? 60 : Number(c.intervalMin);
  cfg.pushEnabled = c.pushEnabled === false ? '0' : '1';
  pushPicked.value = ((c.pushGroups as string[]) || []).slice();
  bridgeServers.value = servers;
  if (c.lastAt) lastInfo.value = '上次执行 ' + c.lastAt + '：' + String(c.lastSummary || '');
}

function applyAudit(data: { rows?: AuditRow[]; totals?: Record<string, number>; totalGap?: number } | null | undefined): void {
  audit.rows = (data && data.rows) || [];
  audit.totals = (data && data.totals) || {};
  audit.gap = Number(data && data.totalGap) || 0;
  audit.hint = audit.gap > 0
    ? '发现 ' + audit.rows.length + ' 个账户漏算 ' + audit.gap + ' 分，建议补回'
    : '全部积分账户自洽，无漏算';
}

function collectConfig(): Record<string, unknown> {
  return {
    groupId: cfg.groupId,
    enabled: cfg.enabled === '1',
    rate: Number(cfg.rate),
    serverId: cfg.serverId,
    minPoints: Number(cfg.minPoints),
    dailyEnabled: cfg.dailyEnabled === '1',
    dailyTime: cfg.dailyTime,
    intervalEnabled: cfg.intervalEnabled === '1',
    intervalMin: Number(cfg.intervalMin),
    pushEnabled: cfg.pushEnabled === '1',
    pushGroups: Array.from(new Set(pushPicked.value)),
  };
}

async function load(): Promise<void> {
  try {
    if (!groups.value.length) {
      try {
        const groupData = await api<{ groups?: GroupItem[] }>('/api/groups');
        groups.value = groupData.groups || [];
      } catch { /* 群列表拉取失败时保留已有勾选 */ }
    }
    const params = new URLSearchParams({
      boardLimit: String(board.size),
      boardOffset: String((board.page - 1) * board.size),
      limit: String(records.size),
      offset: String((records.page - 1) * records.size),
    });
    const data = await api<any>('/api/pumpkin/overview?' + params.toString());
    board.total = Number(data.boardTotal) || 0;
    board.ready = Number(data.boardReady) || 0;
    records.total = Number(data.total) || 0;
    applyConfig(data.config || {}, data.servers || []);
    board.rows = data.board || [];
    records.rows = data.records || [];
    applyAudit(data.audit);
    boardHint.value = board.rows.length
      ? ((cfg.groupId ? '群内绑定玩家 ' : '总积分玩家 ') + board.total + ' 人 · 可兑换 ' + board.ready + ' 人 · 比例 1:' + cfg.rate + ' · 单人兑换后 @ 通知')
      : ((cfg.groupId ? '该群还没有角色绑定的玩家' : '还没有总积分数据') + ' · 比例 1:' + cfg.rate);
    saveHint.value = lastInfo.value;
  } catch (error) {
    hint.value = '加载失败：' + (error as Error).message;
    showAlert('加载兑换南瓜币配置失败：' + (error as Error).message, 'err');
  }
}

function modeName(mode?: string): string {
  const map: Record<string, string> = { manual: '手动', daily: '每日定时', interval: '周期定时', single: '单人兑换' };
  return (mode && map[mode]) || (mode || '');
}

async function onGroupChange(): Promise<void> {
  try {
    saveHint.value = '正在切换群…';
    await api('/api/pumpkin/settings', { method: 'POST', body: JSON.stringify({ groupId: cfg.groupId || '' }) });
    board.page = 1;
    saveHint.value = '已切换群并保存';
    await load();
  } catch (error) {
    saveHint.value = '切换群失败：' + (error as Error).message;
    showAlert('切换群失败：' + (error as Error).message, 'err');
  }
}

async function save(): Promise<void> {
  try {
    saveHint.value = '保存中…';
    await api('/api/pumpkin/settings', { method: 'POST', body: JSON.stringify(collectConfig()) });
    saveHint.value = '已保存，立即生效';
    showAlert('兑换南瓜币配置已保存', 'ok');
    await load();
  } catch (error) {
    saveHint.value = '保存失败：' + (error as Error).message;
    showAlert('保存失败：' + (error as Error).message, 'err');
  }
}

async function run(): Promise<void> {
  try {
    saveHint.value = '正在转换…';
    const data = await api<{ result?: { ran?: boolean; succeeded?: number; total?: number; coins?: number; failed?: number; skipped?: number; reason?: string } }>(
      '/api/pumpkin/run', { method: 'POST', body: '{}' });
    const r = data.result || {};
    const msg = r.ran
      ? '兑换完成：成功 ' + (r.succeeded || 0) + '/' + (r.total || 0) + ' 人，发放 ' + (r.coins || 0) + ' 南瓜币'
        + (r.failed ? '，失败 ' + r.failed : '') + (r.skipped ? '，跳过 ' + r.skipped : '')
      : '未执行：' + (r.reason || '条件不满足');
    saveHint.value = msg;
    showAlert(msg, r.ran ? 'ok' : 'err');
    records.page = 1;
    board.page = 1;
    await load();
  } catch (error) {
    saveHint.value = '转换失败：' + (error as Error).message;
    showAlert('手动转换失败：' + (error as Error).message, 'err');
  }
}

async function exchangeOne(row: BoardRow): Promise<void> {
  if (!row.openid) return;
  if (!await uiConfirm('确定给「' + (row.name || '该群友') + '」兑换吗？将扣除总积分 ' + row.points + ' 分，向游戏角色「' + (row.playerName || '') + '」发放 ' + row.coins + ' 南瓜币，并在群里 @ 通知本人。')) return;
  try {
    saveHint.value = '正在为 ' + (row.name || '该群友') + ' 兑换…';
    const data = await api<{ result?: { coins?: number; points?: number; notified?: number } }>(
      '/api/pumpkin/exchange-one', { method: 'POST', body: JSON.stringify({ openid: row.openid }) });
    const r = data.result || {};
    const msg = '已为 ' + (row.name || '该群友') + ' 兑换 ' + r.coins + ' 南瓜币（扣 ' + r.points + ' 积分）'
      + (r.notified ? '，已在 ' + r.notified + ' 个群 @ 通知本人' : '，无可推送群，未发 @ 通知');
    saveHint.value = msg;
    showAlert(msg, 'ok');
    await load();
  } catch (error) {
    saveHint.value = '单人兑换失败：' + (error as Error).message;
    showAlert('单人兑换失败：' + (error as Error).message, 'err');
  }
}

async function runAudit(): Promise<void> {
  try {
    const data = await api<{ audit?: { rows?: AuditRow[]; totals?: Record<string, number>; totalGap?: number } }>('/api/pumpkin/audit');
    applyAudit(data.audit);
  } catch (error) {
    audit.hint = '自检失败：' + (error as Error).message;
  }
}

async function repair(): Promise<void> {
  await runAudit();
  if (audit.gap <= 0) { showAlert('没有漏算积分，无需补回'); return; }
  if (!await uiConfirm('确定把 ' + audit.rows.length + ' 个账户漏算的 ' + audit.gap + ' 分补回积分账户吗？补回后可用于兑换南瓜币。')) return;
  repairing.value = true;
  try {
    const data = await api<{ audit?: { rows?: AuditRow[]; totals?: Record<string, number>; totalGap?: number }; result?: { totalGap?: number; repaired?: string[] } }>(
      '/api/pumpkin/repair', { method: 'POST', body: JSON.stringify({}) });
    applyAudit(data.audit);
    showAlert('已补回 ' + (data.result?.totalGap ?? 0) + ' 分（' + (data.result?.repaired?.length ?? 0) + ' 个账户）');
    await load();
  } catch (error) {
    showAlert('补回失败：' + (error as Error).message, 'err');
  } finally {
    repairing.value = false;
  }
}

const auditTotalsText = (): string =>
  '全库当前积分 ' + (audit.totals.points || 0) + ' · 已花 ' + (audit.totals.spentPoints || 0)
  + ' · 累计获得 ' + (audit.totals.earnedPoints || 0) + ' · 钓鱼累计 ' + (audit.totals.fishPoints || 0);

function onBoardPage(): void { void load(); }
function onBoardSize(): void { board.page = 1; void load(); }
function onRecPage(): void { void load(); }
function onRecSize(): void { records.page = 1; void load(); }

defineExpose({ reload: load });
</script>

<template>
  <div>
    <div class="card pe-card">
      <div class="act-toolbar pe-toolbar">
        <h3 style="margin: 0">🎃 兑换南瓜币</h3>
        <span class="hint grow">{{ hint || peHintText() }}</span>
        <button class="btn sm primary" @click="run">立即转换</button>
        <button class="btn sm" @click="load">↻ 刷新</button>
      </div>
      <div class="settings-grid pe-grid">
        <div class="field">
          <label>选择群（取群内绑定玩家）</label>
          <select v-model="cfg.groupId" @change="onGroupChange">
            <option value="">全部群（总积分榜）</option>
            <option v-for="g in groups" :key="g.groupOpenid" :value="g.groupOpenid">{{ groupLabel(g) }}</option>
            <option v-if="cfg.groupId && !groups.some((g) => g.groupOpenid === cfg.groupId)" :value="cfg.groupId">未知群 {{ cfg.groupId.slice(-6) }}</option>
          </select>
        </div>
        <div class="field">
          <label>兑换总开关</label>
          <select v-model="cfg.enabled"><option value="1">开启</option><option value="0">关闭</option></select>
        </div>
        <div class="field">
          <label>兑换比例（1 积分 = ? 南瓜币）</label>
          <input v-model.number="cfg.rate" type="number" min="1" max="1000" step="1" />
        </div>
        <div class="field">
          <label>执行服务器</label>
          <select v-model="cfg.serverId">
            <option value="">自动选第一台在线服</option>
            <option v-for="s in bridgeServers" :key="s.id" :value="s.id">{{ (s.name || s.id) + (s.connected ? '（在线）' : '（离线）') }}</option>
          </select>
        </div>
        <div class="field">
          <label>最低兑换积分</label>
          <input v-model.number="cfg.minPoints" type="number" min="1" max="100000" step="1" />
        </div>
        <div class="field">
          <label>每日定时</label>
          <select v-model="cfg.dailyEnabled"><option value="0">关闭</option><option value="1">开启</option></select>
        </div>
        <div class="field">
          <label>每日执行时间（东八区）</label>
          <input v-model="cfg.dailyTime" type="time" />
        </div>
        <div class="field">
          <label>周期定时</label>
          <select v-model="cfg.intervalEnabled"><option value="0">关闭</option><option value="1">开启</option></select>
        </div>
        <div class="field">
          <label>每隔多少分钟</label>
          <input v-model.number="cfg.intervalMin" type="number" min="5" max="1440" step="5" />
        </div>
        <div class="field">
          <label>兑换后群推送</label>
          <select v-model="cfg.pushEnabled"><option value="1">开启</option><option value="0">关闭</option></select>
        </div>
        <div class="field pe-span">
          <label>推送群（单人兑换后固定 @ 通知本人，批量多人只发汇总）</label>
          <div class="pe-push-row">
            <div class="si-groups pe-push-groups">
              <span v-if="!groups.length" class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再选</span>
              <template v-else>
                <label v-for="g in groups" :key="g.groupOpenid" :title="g.groupOpenid">
                  <input v-model="pushPicked" type="checkbox" :value="g.groupOpenid" />
                  {{ groupLabel(g) }}
                </label>
                <label v-for="id in pushPicked.filter((p) => !groups.some((g) => g.groupOpenid === p))" :key="'x' + id" :title="id">
                  <input v-model="pushPicked" type="checkbox" :value="id" />
                  未知群 {{ id.slice(-6) }}
                </label>
              </template>
            </div>
            <div class="pe-push-ops">
              <button class="btn sm" type="button" @click="pushPicked = groups.map((g) => g.groupOpenid)">全选</button>
              <button class="btn sm" type="button" @click="pushPicked = []">清空</button>
              <span class="hint">{{ pushHint() }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="btn-row pe-save-row">
        <button class="btn sm primary" @click="save">保存配置</button>
        <span class="hint">{{ saveHint }}</span>
      </div>
      <p class="hint pe-note">
        总积分 = 签到 / 钓鱼 / 活动 / 游戏全部累加（含群聊与私聊账户）；先原子扣积分，eco give 失败自动退分。玩家积分榜可逐人点「兑换」，成功后 @ 通知本人；定时默认关闭需手动开启。
      </p>
    </div>

    <div class="card pe-card" style="margin-bottom: 10px">
      <div class="act-toolbar pe-toolbar">
        <h3 style="margin: 0">🔍 积分自洽自检</h3>
        <span class="hint grow">{{ audit.hint }}</span>
        <button class="btn sm" type="button" @click="runAudit">重新自检</button>
        <button class="btn sm primary" type="button" :disabled="audit.gap <= 0 || repairing" @click="repair">补回漏算积分</button>
      </div>
      <div class="hint">{{ auditTotalsText() }}</div>
      <details v-show="audit.rows.length" style="margin-top: 6px">
        <summary class="hint" style="cursor: pointer">漏算明细</summary>
        <div class="table-wrap" style="margin-top: 6px">
          <table>
            <thead><tr><th>积分账户 key</th><th>昵称</th><th>当前积分</th><th>已花积分</th><th>钓鱼累计</th><th>漏算差额</th></tr></thead>
            <tbody>
              <tr v-for="row in audit.rows" :key="row.key">
                <td class="mono">{{ row.key }}</td>
                <td>{{ row.name }}</td>
                <td class="mono">{{ row.points }}</td>
                <td class="mono">{{ row.spentPoints }}</td>
                <td class="mono">{{ row.fishPoints }}</td>
                <td class="mono" style="color: var(--orange)">+{{ row.gap }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>

    <div class="card table-wrap pe-card" style="margin-bottom: 10px">
      <div class="act-toolbar pe-toolbar">
        <h3 style="margin: 0">总积分榜 · 单人兑换</h3>
        <span class="hint grow">{{ boardHint }}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th><th>玩家</th><th>总积分</th><th>可兑南瓜币</th><th>绑定 MC 玩家</th><th>状态</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!board.rows.length"><td colspan="7">加载中…</td></tr>
          <tr v-for="row in board.rows" :key="row.openid || row.key || row.rank">
            <td>{{ row.rank }}</td>
            <td>{{ row.name || row.openid || row.key }}</td>
            <td class="mono">{{ row.points }}</td>
            <td class="mono">{{ row.coins }}</td>
            <td class="mono">
              <template v-if="row.playerName">{{ row.playerName }} <span v-if="row.platform" class="hint">{{ row.platform === 'java' ? 'Java' : row.platform === 'bedrock' ? '基岩' : row.platform }}</span></template>
              <template v-else>—</template>
            </td>
            <td>
              <span v-if="row.canExchange" style="color: var(--accent)">可兑换</span>
              <span v-else class="hint">{{ row.reason }}</span>
            </td>
            <td>
              <button v-if="row.canExchange" class="btn sm primary" type="button" @click="exchangeOne(row)">兑换</button>
              <span v-else class="hint">—</span>
            </td>
          </tr>
        </tbody>
      </table>
      <PagerBar
        v-model:page="board.page"
        v-model:size="board.size"
        :pages="Math.max(1, Math.ceil(board.total / board.size))"
        :total="board.total"
        :sizes="PE_SIZES"
        unit="人"
        @update:page="onBoardPage"
        @update:size="onBoardSize"
      />
    </div>

    <div class="card table-wrap pe-card">
      <div class="act-toolbar pe-toolbar">
        <h3 style="margin: 0">兑换记录</h3>
        <span class="hint grow">共 {{ records.total }} 条记录</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>时间</th><th>玩家</th><th>MC 玩家</th><th>服务器</th><th>消耗总积分</th><th>南瓜币</th><th>方式</th><th>状态</th><th>备注</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!records.rows.length"><td colspan="9">还没有兑换记录</td></tr>
          <tr v-for="(r, i) in records.rows" :key="r.createdAt + '-' + i">
            <td class="mono">{{ r.createdAt }}</td>
            <td>{{ r.name || r.key }}</td>
            <td class="mono">{{ r.playerName }}</td>
            <td class="mono">{{ r.serverId }}</td>
            <td class="mono">{{ r.points }}</td>
            <td class="mono">{{ r.coins }}</td>
            <td>{{ modeName(r.mode) }}</td>
            <td>
              <span v-if="r.status === 'success'" style="color: var(--accent)">成功</span>
              <span v-else style="color: var(--red)">失败</span>
            </td>
            <td class="hint" :title="r.detail">{{ String(r.detail || '').slice(0, 60) }}</td>
          </tr>
        </tbody>
      </table>
      <PagerBar
        v-model:page="records.page"
        v-model:size="records.size"
        :pages="Math.max(1, Math.ceil(records.total / records.size))"
        :total="records.total"
        :sizes="PE_SIZES"
        @update:page="onRecPage"
        @update:size="onRecSize"
      />
    </div>
  </div>
</template>
