<!-- 好感度面板：概览 / 榜单（列排序+分页）/ 流水（原 records-favor.js） -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api, showAlert } from '@/api/client';
import PagerBar from '@/ui/PagerBar.vue';

interface BoardCol { key: string; label: string; }
interface FavorStats {
  botUsers?: number; botScore?: number; pairCount?: number;
  pairScore?: number; todayCount?: number; totalLogs?: number;
}
interface FavorRow {
  name?: string; fromName?: string; toName?: string; fromOpenid?: string; toOpenid?: string;
  score?: number; level?: number; levelName?: string; todayScore?: number; lastGainAt?: string;
  received?: number; givers?: number; pair?: string; totalGiven?: number; lastDate?: string;
  kind?: string; delta?: number; reason?: string; message?: string; createdAt?: string;
}

const BOARD_COLS: Record<string, BoardCol[]> = {
  bot: [
    { key: 'name', label: '群友' },
    { key: 'score', label: '好感' },
    { key: 'level', label: '等级' },
    { key: 'todayScore', label: '今日已得' },
    { key: 'lastGainAt', label: '最近获得' },
  ],
  received: [
    { key: 'name', label: '群友' },
    { key: 'received', label: '收到好感' },
    { key: 'givers', label: '来自人数' },
  ],
  pairs: [
    { key: 'pair', label: '来源 → 对象' },
    { key: 'score', label: '好感' },
    { key: 'level', label: '等级' },
    { key: 'totalGiven', label: '送礼次数' },
    { key: 'lastDate', label: '最近' },
  ],
};

const stats = reactive<FavorStats>({});
const board = reactive({
  kind: 'bot',
  page: 1,
  size: 20,
  sort: 'score',
  dir: 'desc' as 'asc' | 'desc',
  rows: [] as FavorRow[],
  total: 0,
  pages: 1,
});
const boardCols = computed<BoardCol[]>(() => BOARD_COLS[board.kind] || BOARD_COLS.bot);
const boardUnit = computed(() => (board.kind === 'pairs' ? '条单向关系' : '人'));
const boardHint = computed(() => `共 ${board.total} ${boardUnit.value} · 点击列名排序`);
const log = reactive({
  kind: '',
  keyword: '',
  page: 1,
  size: 50,
  sort: 'createdAt',
  dir: 'desc' as 'asc' | 'desc',
  rows: [] as FavorRow[],
  total: 0,
  pages: 1,
});

function boardStart(): number {
  return (board.page - 1) * board.size;
}
function boardRank(i: number): number {
  return boardStart() + i + 1;
}
function deltaText(row: FavorRow): string {
  return `${Number(row.delta) > 0 ? '+' : ''}${row.delta}`;
}

async function loadFavorBoard(): Promise<void> {
  try {
    const cols = boardCols.value;
    if (!cols.some((c) => c.key === board.sort)) {
      board.sort = board.kind === 'received' ? 'received' : 'score';
      board.dir = 'desc';
      board.page = 1;
    }
    const params = new URLSearchParams();
    params.set('kind', board.kind);
    params.set('limit', String(board.size));
    params.set('offset', String(boardStart()));
    params.set('sort', board.sort);
    params.set('order', board.dir);
    const data = await api<{ rows?: FavorRow[]; total?: number }>(`/api/favor/boards?${params.toString()}`);
    board.rows = data.rows || [];
    board.total = Number(data.total || 0);
    board.pages = Math.max(1, Math.ceil(board.total / board.size));
    if (board.page > board.pages) { board.page = board.pages; await loadFavorBoard(); }
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadFavorLogs(): Promise<void> {
  try {
    const params = new URLSearchParams();
    if (log.kind) params.set('kind', log.kind);
    const keyword = log.keyword.trim();
    if (keyword) params.set('keyword', keyword);
    params.set('limit', String(log.size));
    params.set('offset', String((log.page - 1) * log.size));
    params.set('sort', log.sort);
    params.set('order', log.dir);
    const data = await api<{ rows?: FavorRow[]; total?: number }>(`/api/favor/logs?${params.toString()}`);
    log.rows = data.rows || [];
    log.total = Number(data.total || 0);
    log.pages = Math.max(1, Math.ceil(log.total / log.size));
    if (log.page > log.pages) { log.page = log.pages; await loadFavorLogs(); }
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function loadFavor(): Promise<void> {
  try {
    const overview = await api<{ stats?: FavorStats }>('/api/favor/overview');
    Object.assign(stats, overview.stats || {});
    await loadFavorBoard();
    await loadFavorLogs();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
function switchBoardKind(): void {
  board.page = 1;
  void loadFavorBoard();
}
function switchLogKind(): void {
  log.page = 1;
  void loadFavorLogs();
}
function sortBoard(key: string): void {
  if (board.sort === key) board.dir = board.dir === 'desc' ? 'asc' : 'desc';
  else { board.sort = key; board.dir = 'desc'; }
  board.page = 1;
  void loadFavorBoard();
}
function sortLog(key: string): void {
  if (log.sort === key) log.dir = log.dir === 'desc' ? 'asc' : 'desc';
  else { log.sort = key; log.dir = 'desc'; }
  log.page = 1;
  void loadFavorLogs();
}
function logFilterEmpty(): boolean {
  return Boolean(log.keyword.trim() || log.kind);
}

onMounted(loadFavor);
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">好感度</h2>
        <button class="btn sm" @click="loadFavor">刷新</button>
      </div>
      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>对机器人有好感</h3>
          <div class="stat">{{ stats.botUsers ?? 0 }}</div>
          <div class="hint">有记录的群友</div>
        </div>
        <div class="card">
          <h3>机器人好感总分</h3>
          <div class="stat">{{ stats.botScore ?? 0 }}</div>
          <div class="hint">全部群友累计</div>
        </div>
        <div class="card">
          <h3>群友关系对</h3>
          <div class="stat">{{ stats.pairCount ?? 0 }}</div>
          <div class="hint">有向条数 A → B</div>
        </div>
        <div class="card">
          <h3>群友互送总分</h3>
          <div class="stat">{{ stats.pairScore ?? 0 }}</div>
          <div class="hint">所有关系对累计</div>
        </div>
        <div class="card">
          <h3>今日变动</h3>
          <div class="stat">{{ stats.todayCount ?? 0 }}</div>
          <div class="hint">今日流水条数</div>
        </div>
        <div class="card">
          <h3>累计流水</h3>
          <div class="stat">{{ stats.totalLogs ?? 0 }}</div>
          <div class="hint">全部好感记录</div>
        </div>
      </div>

      <h2 style="margin: 18px 0 10px">排行榜</h2>
      <div class="member-toolbar">
        <select v-model="board.kind" @change="switchBoardKind">
          <option value="bot">💗 机器人好感榜</option>
          <option value="received">👥 群友人气榜（收到的好感）</option>
          <option value="pairs">💞 群友 CP 榜（单条关系）</option>
        </select>
        <span class="hint">{{ boardHint }}</span>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead>
            <tr>
              <th>#</th>
              <th v-for="col in boardCols" :key="col.key">
                <button type="button" class="th-sort" @click="sortBoard(col.key)">
                  {{ col.label }}<span class="th-arrow">{{ board.sort === col.key ? (board.dir === 'desc' ? '↓' : '↑') : '↕' }}</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!board.rows.length"><td :colspan="boardCols.length + 1">还没有数据</td></tr>
            <template v-else>
              <tr v-for="(row, i) in board.rows" :key="i">
                <td>{{ boardRank(i) }}</td>
                <template v-if="board.kind === 'received'">
                  <td>{{ row.name || '未知群友' }}</td>
                  <td>{{ row.received }} 分</td>
                  <td>{{ row.givers }} 人</td>
                </template>
                <template v-else-if="board.kind === 'pairs'">
                  <td>{{ (row.fromName || '未知') }} → {{ row.toName || '未知' }}</td>
                  <td>{{ row.score }} 分</td>
                  <td>Lv.{{ row.level }} {{ row.levelName }}</td>
                  <td>{{ row.totalGiven || 0 }}</td>
                  <td class="mono">{{ row.lastDate || '—' }}</td>
                </template>
                <template v-else>
                  <td>{{ row.name || '未知群友' }}</td>
                  <td>{{ row.score }} 分</td>
                  <td>Lv.{{ row.level }} {{ row.levelName }}</td>
                  <td>{{ row.todayScore ?? 0 }}</td>
                  <td class="mono">{{ row.lastGainAt || '—' }}</td>
                </template>
              </tr>
            </template>
          </tbody>
        </table>
        <PagerBar
          :page="board.page"
          :size="board.size"
          :pages="board.pages"
          :total="board.total"
          :unit="board.kind === 'pairs' ? '条' : '位'"
          @update:page="(p: number) => { board.page = p; void loadFavorBoard(); }"
          @update:size="(s: number) => { board.size = s; board.page = 1; void loadFavorBoard(); }"
        />
      </div>

      <h2 style="margin: 18px 0 10px">好感流水</h2>
      <div class="member-toolbar">
        <select v-model="log.kind" @change="switchLogKind">
          <option value="">全部类型</option>
          <option value="bot">对机器人</option>
          <option value="pair">群友互送</option>
        </select>
        <input v-model="log.keyword" type="search" placeholder="筛选名字 / 来源 / 留言" @keydown.enter="switchLogKind">
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table class="member-table">
          <thead>
            <tr>
              <th><button type="button" class="th-sort" @click="sortLog('kind')">类型<span class="th-arrow">{{ log.sort === 'kind' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
              <th><button type="button" class="th-sort" @click="sortLog('fromName')">来源<span class="th-arrow">{{ log.sort === 'fromName' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
              <th><button type="button" class="th-sort" @click="sortLog('toName')">对象<span class="th-arrow">{{ log.sort === 'toName' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
              <th><button type="button" class="th-sort" @click="sortLog('delta')">加分<span class="th-arrow">{{ log.sort === 'delta' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
              <th><button type="button" class="th-sort" @click="sortLog('reason')">原因<span class="th-arrow">{{ log.sort === 'reason' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
              <th><button type="button" class="th-sort" @click="sortLog('message')">留言<span class="th-arrow">{{ log.sort === 'message' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
              <th><button type="button" class="th-sort" @click="sortLog('createdAt')">时间<span class="th-arrow">{{ log.sort === 'createdAt' ? (log.dir === 'desc' ? '↓' : '↑') : '↕' }}</span></button></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!log.rows.length"><td colspan="7">{{ logFilterEmpty() ? '没有匹配的好感记录' : '还没有好感记录' }}</td></tr>
            <template v-else>
              <tr v-for="(row, i) in log.rows" :key="i">
                <td>{{ row.kind === 'pair' ? '💞 群友' : '💗 机器人' }}</td>
                <td>{{ row.fromName || row.fromOpenid || '—' }}</td>
                <td>{{ row.kind === 'pair' ? (row.toName || row.toOpenid || '—') : '机器人' }}</td>
                <td>{{ deltaText(row) }}</td>
                <td>{{ row.reason || '' }}</td>
                <td>{{ row.message || '—' }}</td>
                <td class="mono">{{ row.createdAt || '' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
        <PagerBar
          :page="log.page"
          :size="log.size"
          :pages="log.pages"
          :total="log.total"
          unit="条"
          @update:page="(p: number) => { log.page = p; void loadFavorLogs(); }"
          @update:size="(s: number) => { log.size = s; log.page = 1; void loadFavorLogs(); }"
        />
      </div>
      <div class="hint">
        加分规则：签到 +5、钓鱼 +3、抽卡 +2、成语接龙 +2、聊天 / AI 对话 +1；防刷：同一来源有冷却（聊天 / AI 3 分钟、成语 2 分钟、钓鱼 / 抽卡 1 分钟）、本小时最多 +15 分、每天最多 +50 分。群里发 /送好感 @群友 每次 +3，每天 3 次、同一人每天一次、两次至少间隔 10 分钟。AI 聊天会按好感等级自动调整语气。
      </div>
    </div>
  </section>
</template>
