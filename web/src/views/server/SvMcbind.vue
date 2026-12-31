<!-- 服务器 · MC 绑定：角色绑定 / 玩家信息（登录上报）/ 绑定名额，筛选 + 列排序 + 分页 -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';
import DataPicker from '@/ui/DataPicker.vue';
import PagerBar from '@/ui/PagerBar.vue';
import { readTblPref, saveTblPref, sortRows, sliceRows, tblArrow, tblArrowClass, tblSortClick, TBL_PAGE_SIZES, type TblState } from '@/utils/table';

interface McBinding { id: number; memberName?: string; platform: string; playerName: string; uuid?: string; boundBy?: string; boundAt: string }
interface McPlayer { playerName: string; platform: string; uuid?: string; lastIp?: string; lastServer?: string; loginCount?: number; lastSeen?: string; qqOpenid?: string; memberName?: string }
interface McQuota { memberName?: string; javaLimit: number; bedrockLimit: number; note?: string }

const filter = ref('');
const raw = reactive({ bindings: [] as McBinding[], players: [] as McPlayer[], quotas: [] as McQuota[], playerError: '', quotaError: '' });

function mkTbl(key: string, def: Partial<TblState>): TblState {
  return reactive(readTblPref(key, def));
}
const bindTbl = mkTbl('mcBind', { size: 20, sort: 'boundAt', dir: 'desc' });
const playerTbl = mkTbl('mcPlayer', { size: 20, sort: 'lastSeen', dir: 'desc' });
const quotaTbl = mkTbl('mcQuota', { size: 20, sort: 'memberName', dir: 'asc' });

function saveTbl(key: string, st: TblState): void { saveTblPref(key, st); }

function has(q: string, item: Record<string, unknown>, fields: string[]): boolean {
  return fields.some((key) => String((item[key] == null ? '' : item[key]) as string).toLowerCase().includes(q));
}

const q = computed(() => filter.value.trim().toLowerCase());
const bindView = computed(() => sliceRows(sortRows(
  raw.bindings.filter((item) => !q.value || has(q.value, item as unknown as Record<string, unknown>, ['memberName', 'playerName', 'boundBy', 'uuid', 'platform'])),
  bindTbl), bindTbl));
const playerView = computed(() => sliceRows(sortRows(
  raw.players.filter((item) => !q.value || has(q.value, item as unknown as Record<string, unknown>, ['playerName', 'uuid', 'memberName', 'lastServer', 'lastIp'])),
  playerTbl), playerTbl));
const quotaView = computed(() => sliceRows(sortRows(
  raw.quotas.filter((item) => !q.value || has(q.value, item as unknown as Record<string, unknown>, ['memberName', 'note'])),
  quotaTbl), quotaTbl));

function onSort(key: string, st: TblState, pref: string): void {
  tblSortClick(key, st);
  saveTbl(pref, st);
}
function platformCls(p: string): string { return p === 'java' ? 'green' : 'orange'; }
function platformText(p: string): string { return p === 'java' ? 'Java' : '基岩'; }

async function load(): Promise<void> {
  try {
    const results = await Promise.all([
      api<{ bindings?: McBinding[]; __error?: string }>('/api/mc/bindings?limit=1000').catch((e: Error) => ({ __error: e.message })),
      api<{ players?: McPlayer[]; __error?: string }>('/api/mc/players?limit=1000').catch((e: Error) => ({ __error: e.message })),
      api<{ quotas?: McQuota[]; __error?: string }>('/api/mc/quota?limit=1000').catch((e: Error) => ({ __error: e.message })),
    ]);
    if (results[0].__error) { showAlert(results[0].__error, 'err'); return; }
    raw.bindings = results[0].bindings || [];
    raw.playerError = results[1].__error || '';
    raw.players = results[1].players || [];
    raw.quotaError = results[2].__error || '';
    raw.quotas = results[2].quotas || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function delBind(id: number): Promise<void> {
  if (!await uiConfirm('确定解绑 #' + id + ' 吗？')) return;
  api('/api/mc/binding/delete', { method: 'POST', body: JSON.stringify({ id }) })
    .then(() => { showAlert('已解绑'); return load(); })
    .catch((error: Error) => showAlert(error.message, 'err'));
}

// ---- 手动添加绑定 ----
const bindForm = reactive({ qq: '', platform: 'java', name: '', uuid: '' });
async function submitBind(): Promise<void> {
  try {
    const result = await api<{ message?: string }>('/api/mc/binding/add', {
      method: 'POST',
      body: JSON.stringify({ qqOpenid: bindForm.qq.trim(), platform: bindForm.platform, playerName: bindForm.name.trim(), uuid: bindForm.uuid.trim() }),
    });
    showAlert(result.message || '添加成功');
    bindForm.name = '';
    bindForm.uuid = '';
    await load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---- 配置名额 ----
const quotaForm = reactive({ qq: '', java: 1, bedrock: 1, note: '' });
async function submitQuota(): Promise<void> {
  try {
    await api('/api/mc/quota/set', {
      method: 'POST',
      body: JSON.stringify({ qqOpenid: quotaForm.qq.trim(), javaLimit: Number(quotaForm.java), bedrockLimit: Number(quotaForm.bedrock), note: quotaForm.note.trim() }),
    });
    showAlert('名额已保存');
    await load();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

defineExpose({ reload: load });
</script>

<template>
  <div>
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">角色绑定</h2>
        <div class="btn-row">
          <input v-model="filter" placeholder="按群友 / 角色名筛选" style="width: 200px" @keydown.enter="load" />
          <button class="btn sm" @click="load">刷新</button>
        </div>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'id')" @click="onSort('id', bindTbl, 'mcBind')">ID<span class="th-arrow">{{ tblArrow(bindTbl, 'id') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'memberName')" @click="onSort('memberName', bindTbl, 'mcBind')">群友<span class="th-arrow">{{ tblArrow(bindTbl, 'memberName') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'platform')" @click="onSort('platform', bindTbl, 'mcBind')">平台<span class="th-arrow">{{ tblArrow(bindTbl, 'platform') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'playerName')" @click="onSort('playerName', bindTbl, 'mcBind')">角色名<span class="th-arrow">{{ tblArrow(bindTbl, 'playerName') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'uuid')" @click="onSort('uuid', bindTbl, 'mcBind')">UUID<span class="th-arrow">{{ tblArrow(bindTbl, 'uuid') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'boundBy')" @click="onSort('boundBy', bindTbl, 'mcBind')">绑定人<span class="th-arrow">{{ tblArrow(bindTbl, 'boundBy') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(bindTbl, 'boundAt')" @click="onSort('boundAt', bindTbl, 'mcBind')">时间<span class="th-arrow">{{ tblArrow(bindTbl, 'boundAt') }}</span></button></th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!bindView.rows.length">
              <td colspan="8">{{ q ? '没有匹配的绑定' : '暂无绑定' }}</td>
            </tr>
            <tr v-for="item in bindView.rows" :key="item.id">
              <td class="mono">{{ item.id }}</td>
              <td>{{ item.memberName || '未命名群友' }}</td>
              <td><span class="tag" :class="platformCls(item.platform)">{{ platformText(item.platform) }}</span></td>
              <td>{{ item.playerName }}</td>
              <td class="mono">{{ item.uuid || '—' }}</td>
              <td>{{ item.boundBy || '—' }}</td>
              <td class="mono">{{ item.boundAt }}</td>
              <td><button class="btn sm danger" @click="delBind(item.id)">解绑</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PagerBar
        v-model:page="bindTbl.page"
        v-model:size="bindTbl.size"
        :pages="bindView.pages"
        :total="bindView.total"
        :sizes="TBL_PAGE_SIZES"
        @update:page="saveTbl('mcBind', bindTbl)"
        @update:size="saveTbl('mcBind', bindTbl)"
      />
      <div class="hint">
        一个 QQ 默认可绑 1 个 Java + 1 个基岩；同一角色只能被一个 QQ 绑定。
      </div>
    </div>

    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">玩家信息（登录上报）</h2>
      </div>
      <div class="card table-wrap" style="margin-top: 10px">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'playerName')" @click="onSort('playerName', playerTbl, 'mcPlayer')">玩家<span class="th-arrow">{{ tblArrow(playerTbl, 'playerName') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'platform')" @click="onSort('platform', playerTbl, 'mcPlayer')">平台<span class="th-arrow">{{ tblArrow(playerTbl, 'platform') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'uuid')" @click="onSort('uuid', playerTbl, 'mcPlayer')">UUID<span class="th-arrow">{{ tblArrow(playerTbl, 'uuid') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'lastIp')" @click="onSort('lastIp', playerTbl, 'mcPlayer')">最近 IP<span class="th-arrow">{{ tblArrow(playerTbl, 'lastIp') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'lastServer')" @click="onSort('lastServer', playerTbl, 'mcPlayer')">服务器<span class="th-arrow">{{ tblArrow(playerTbl, 'lastServer') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'loginCount')" @click="onSort('loginCount', playerTbl, 'mcPlayer')">登录次数<span class="th-arrow">{{ tblArrow(playerTbl, 'loginCount') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'lastSeen')" @click="onSort('lastSeen', playerTbl, 'mcPlayer')">最近登录<span class="th-arrow">{{ tblArrow(playerTbl, 'lastSeen') }}</span></button></th>
              <th><button type="button" class="th-sort" :class="tblArrowClass(playerTbl, 'memberName')" @click="onSort('memberName', playerTbl, 'mcPlayer')">绑定 QQ<span class="th-arrow">{{ tblArrow(playerTbl, 'memberName') }}</span></button></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="raw.playerError">
              <td colspan="8">玩家信息加载失败：{{ raw.playerError }}</td>
            </tr>
            <tr v-else-if="!playerView.rows.length">
              <td colspan="8">{{ q ? '没有匹配的玩家' : '暂无玩家登录记录（等 MCQQBotBridge 插件上报）' }}</td>
            </tr>
            <tr v-for="(item, i) in playerView.rows" :key="item.playerName + '-' + i">
              <td>{{ item.playerName }}</td>
              <td><span class="tag" :class="platformCls(item.platform)">{{ platformText(item.platform) }}</span></td>
              <td class="mono">{{ item.uuid || '—' }}</td>
              <td class="mono">{{ item.lastIp || '—' }}</td>
              <td>{{ item.lastServer || '—' }}</td>
              <td class="mono">{{ item.loginCount || 0 }}</td>
              <td class="mono">{{ item.lastSeen || '—' }}</td>
              <td>{{ item.qqOpenid ? (item.memberName || item.qqOpenid) : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PagerBar
        v-model:page="playerTbl.page"
        v-model:size="playerTbl.size"
        :pages="playerView.pages"
        :total="playerView.total"
        :sizes="TBL_PAGE_SIZES"
        @update:page="saveTbl('mcPlayer', playerTbl)"
        @update:size="saveTbl('mcPlayer', playerTbl)"
      />
      <div class="hint">
        玩家每次进服（含被强制绑定踢出）插件上报的名字 / UUID / IP 都会记在这里；绑定成功后「绑定 QQ」同步更新。群内绑定：发「绑定 4位数字码」或「绑定 游戏名」。
      </div>
    </div>

    <div class="section">
      <h2>手动添加绑定</h2>
      <div class="row">
        <div class="card">
          <form @submit.prevent="submitBind">
            <div class="field">
              <label>QQ OpenID（群里 @机器人 发 /id 获取）</label>
              <DataPicker
                v-model="bindForm.qq"
                kind="member"
                placeholder="例如 A9CD3F...（聚焦后直接选群友）"
              />
            </div>
            <div class="field">
              <label>平台</label>
              <select v-model="bindForm.platform">
                <option value="java">Java 版</option>
                <option value="bedrock">基岩版</option>
              </select>
            </div>
            <div class="field">
              <label>角色名</label>
              <DataPicker
                v-model="bindForm.name"
                kind="player"
                placeholder="游戏内 ID（可填可选手）"
                @uuid="bindForm.uuid = $event"
                @platform="bindForm.platform = $event"
              />
            </div>
            <div class="field">
              <label>UUID / XUID（可选）</label>
              <input v-model="bindForm.uuid" placeholder="标准 UUID 或纯数字 XUID" />
            </div>
            <button class="btn primary" type="submit">添加绑定</button>
          </form>
        </div>
        <div class="card">
          <div class="btn-row" style="justify-content: space-between">
            <h3 style="margin: 0">绑定名额</h3>
          </div>
          <div class="card table-wrap" style="margin-top: 10px">
            <table>
              <thead>
                <tr>
                  <th><button type="button" class="th-sort" :class="tblArrowClass(quotaTbl, 'memberName')" @click="onSort('memberName', quotaTbl, 'mcQuota')">群友<span class="th-arrow">{{ tblArrow(quotaTbl, 'memberName') }}</span></button></th>
                  <th><button type="button" class="th-sort" :class="tblArrowClass(quotaTbl, 'javaLimit')" @click="onSort('javaLimit', quotaTbl, 'mcQuota')">Java<span class="th-arrow">{{ tblArrow(quotaTbl, 'javaLimit') }}</span></button></th>
                  <th><button type="button" class="th-sort" :class="tblArrowClass(quotaTbl, 'bedrockLimit')" @click="onSort('bedrockLimit', quotaTbl, 'mcQuota')">基岩<span class="th-arrow">{{ tblArrow(quotaTbl, 'bedrockLimit') }}</span></button></th>
                  <th><button type="button" class="th-sort" :class="tblArrowClass(quotaTbl, 'note')" @click="onSort('note', quotaTbl, 'mcQuota')">备注<span class="th-arrow">{{ tblArrow(quotaTbl, 'note') }}</span></button></th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="raw.quotaError">
                  <td colspan="4">名额配置加载失败：{{ raw.quotaError }}</td>
                </tr>
                <tr v-else-if="!quotaView.rows.length">
                  <td colspan="4">{{ q ? '没有匹配的名额配置' : '暂无单独配置（使用全局默认）' }}</td>
                </tr>
                <tr v-for="(item, i) in quotaView.rows" :key="(item.memberName || '') + '-' + i">
                  <td>{{ item.memberName || '未命名群友' }}</td>
                  <td class="mono">{{ item.javaLimit }}</td>
                  <td class="mono">{{ item.bedrockLimit }}</td>
                  <td>{{ item.note || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <PagerBar
            v-model:page="quotaTbl.page"
            v-model:size="quotaTbl.size"
            :pages="quotaView.pages"
            :total="quotaView.total"
            :sizes="TBL_PAGE_SIZES"
            @update:page="saveTbl('mcQuota', quotaTbl)"
            @update:size="saveTbl('mcQuota', quotaTbl)"
          />
          <div class="hint">没有单独配置的 QQ 使用全局默认名额（见运行配置）。</div>
        </div>
      </div>
    </div>

    <div class="section">
      <h2>配置名额</h2>
      <div class="card">
        <form class="btn-row" style="align-items: flex-end" @submit.prevent="submitQuota">
          <div class="field" style="margin: 0">
            <label>QQ OpenID</label>
            <DataPicker v-model="quotaForm.qq" kind="member" placeholder="填 我 需要用群里的 /名额 命令" />
          </div>
          <div class="field" style="margin: 0">
            <label>Java 上限</label>
            <input v-model.number="quotaForm.java" type="number" min="0" max="99" required />
          </div>
          <div class="field" style="margin: 0">
            <label>基岩上限</label>
            <input v-model.number="quotaForm.bedrock" type="number" min="0" max="99" required />
          </div>
          <div class="field" style="margin: 0">
            <label>备注</label>
            <input v-model="quotaForm.note" placeholder="可选" />
          </div>
          <button class="btn primary" type="submit">保存名额</button>
        </form>
      </div>
    </div>
  </div>
</template>
