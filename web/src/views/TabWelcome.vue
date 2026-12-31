<!-- 新人入群欢迎：配置 / 预览 / 统计 / 最近入群（原 welcome 部分） -->
<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { api, showAlert } from '@/api/client';

interface GroupRow { groupOpenid: string; name?: string; displayName?: string; }
interface WelcomePreview { markdown?: string; buttons?: number; imageNeedsBase?: boolean; imageUrl?: string; }
interface RecentJoin { receivedAt?: string; groupName?: string; name?: string; userOpenid?: string; }

const cfg = reactive({
  enabled: true,
  buttons: true,
  title: '',
  greeting: '',
  notes: '',
  image: '',
});
const groups = ref<GroupRow[]>([]);
const picked = ref<string[]>([]);
const testGroup = ref('');
const stateText = ref('—');
const hint = ref('');
const preview = reactive<{ markdown: string; notes: string[] }>({ markdown: '—', notes: [] });
const stats = reactive({
  todayJoins: 0,
  totalJoins: 0,
  activeGroups: 0,
  groups: 0,
  scopeAll: false,
});
const recent = ref<RecentJoin[]>([]);
const statLast = ref('暂无记录');

function groupLabel(g: GroupRow): string {
  return g.displayName || g.name || `群 ${g.groupOpenid.slice(-6)}`;
}
function formValues(): Record<string, unknown> {
  return {
    enabled: cfg.enabled,
    buttons: cfg.buttons,
    title: cfg.title.trim(),
    greeting: cfg.greeting.trim(),
    notes: cfg.notes.trim(),
    image: cfg.image.trim(),
    groups: picked.value.slice(),
  };
}
function showPreview(p: WelcomePreview | undefined): void {
  preview.markdown = (p && p.markdown) || '—';
  const notes: string[] = [];
  if (p && p.buttons === 0) notes.push('当前不发按钮');
  if (p && p.imageNeedsBase) notes.push('配图是本站路径但还没配「媒体基址」：发的时候会自动不带图');
  else if (p && p.imageUrl) notes.push(`配图：${p.imageUrl}`);
  preview.notes = notes;
}
async function loadWelcome(): Promise<void> {
  try {
    const data = await api<any>('/api/welcome/overview');
    groups.value = data.groups || [];
    const settings = data.settings || {};
    cfg.enabled = Boolean(settings.enabled);
    cfg.buttons = settings.buttons !== false;
    cfg.title = settings.title || '';
    cfg.greeting = settings.greeting || '';
    cfg.notes = settings.notes || '';
    cfg.image = settings.image || '';
    picked.value = (settings.groups || []).slice();
    const s = data.stats || {};
    stateText.value = settings.enabled ? `开启中 · ${s.activeGroups ?? 0} 个群会发` : '已关闭';
    stats.todayJoins = s.todayJoins ?? 0;
    stats.totalJoins = s.totalJoins ?? 0;
    stats.activeGroups = s.activeGroups ?? 0;
    stats.groups = s.groups ?? 0;
    stats.scopeAll = Boolean(s.scopeAll);
    recent.value = data.recent || [];
    statLast.value = recent.value.length ? String(recent.value[0].receivedAt || '—').slice(5, 16) : '暂无记录';
    showPreview(data.preview);
    hint.value = '';
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}
async function saveConfig(): Promise<void> {
  const payload = { welcome: formValues() };
  try {
    const result = await api<any>('/api/settings', { method: 'POST', body: JSON.stringify(payload) });
    picked.value = ((result.settings && result.settings.welcome && result.settings.welcome.groups) || []).slice();
    hint.value = '已保存 ✅ 新人进群就会按这份发';
    await loadWelcome();
    hint.value = '已保存 ✅ 新人进群就会按这份发';
  } catch (error) {
    hint.value = (error as Error).message;
    showAlert((error as Error).message, 'err');
  }
}
async function previewConfig(): Promise<void> {
  try {
    const data = await api<WelcomePreview>('/api/welcome/preview', { method: 'POST', body: JSON.stringify({ welcome: formValues() }) });
    showPreview(data);
    hint.value = '这是预览（还没保存）';
  } catch (error) {
    hint.value = (error as Error).message;
    showAlert((error as Error).message, 'err');
  }
}
async function sendTest(): Promise<void> {
  if (!testGroup.value) { showAlert('先选一个群', 'err'); return; }
  try {
    const data = await api<{ mode?: string }>('/api/welcome/test', { method: 'POST', body: JSON.stringify({ groupOpenid: testGroup.value }) });
    hint.value = `已发示例欢迎卡到群（${data.mode === 'markdown' ? 'Markdown + 按钮' : '纯文本'}）✅`;
  } catch (error) {
    hint.value = (error as Error).message;
    showAlert((error as Error).message, 'err');
  }
}

onMounted(loadWelcome);
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">新人入群欢迎</h2>
        <div class="btn-row">
          <span class="hint">{{ stateText }}</span>
          <button class="btn sm" @click="loadWelcome">刷新</button>
        </div>
      </div>
      <div class="card" style="margin-top: 10px">
        <h3 style="margin: 0 0 6px">欢迎卡配置</h3>
        <div class="settings-grid" style="margin-top: 8px">
          <div class="field">
            <label>总开关</label>
            <select :value="cfg.enabled ? '1' : '0'" @change="cfg.enabled = ($event.target as HTMLSelectElement).value === '1'">
              <option :value="'1'">开启（新人进群就发欢迎卡）</option>
              <option :value="'0'">关闭</option>
            </select>
          </div>
          <div class="field">
            <label>按钮</label>
            <select :value="cfg.buttons ? '1' : '0'" @change="cfg.buttons = ($event.target as HTMLSelectElement).value === '1'">
              <option :value="'1'">带按钮（默认）</option>
              <option :value="'0'">不带按钮</option>
            </select>
          </div>
          <div class="field">
            <label>卡片标题（Markdown 一级标题）</label>
            <input v-model="cfg.title" maxlength="40" placeholder="🎉 欢迎入群">
          </div>
          <div class="field">
            <label>配图（https 外链 或 /welcome-card.png，空 = 不发图）</label>
            <input v-model="cfg.image" maxlength="500" placeholder="/welcome-card.png">
          </div>
        </div>
        <div class="field" style="margin-top: 8px">
          <label>欢迎语（占位：{at} @新人 · {name} 昵称 · {group} 群名 · {time} 入群时间）</label>
          <input v-model="cfg.greeting" maxlength="200" placeholder="{at} 欢迎加入本群～">
        </div>
        <div class="field" style="margin-top: 8px">
          <label>提示文字（一行一条，可空）</label>
          <textarea v-model="cfg.notes" rows="3" maxlength="400" placeholder="🎉 欢迎加入本群&#10;💬 请遵守本群规则，玩得开心～"></textarea>
        </div>
        <div class="field" style="margin-top: 8px">
          <label>在哪些群发（可多选；一个都不勾 = 所有群都发）</label>
          <div class="si-groups">
            <span v-if="!groups.length" class="hint">还没见到任何群，去「消息记录 / 群目录」刷新一下再试</span>
            <template v-else>
              <label v-for="g in groups" :key="g.groupOpenid">
                <input v-model="picked" type="checkbox" :value="g.groupOpenid"> {{ groupLabel(g) }}
              </label>
            </template>
          </div>
          <div class="hint">
            发到哪个群由这里决定；在某个群里发 <code>/入群欢迎 关</code> 也能单独关掉那个群（会自动变成「指定群」模式，把其它群列进名单）。
          </div>
        </div>
        <div class="btn-row" style="margin-top: 10px">
          <button class="btn primary" type="button" @click="saveConfig">保存配置</button>
          <button class="btn sm" type="button" @click="previewConfig">预览当前文案</button>
          <select v-model="testGroup" style="max-width: 220px">
            <option value="">选个群…</option>
            <option v-for="g in groups" :key="g.groupOpenid" :value="g.groupOpenid">{{ groupLabel(g) }}</option>
          </select>
          <button class="btn sm" type="button" @click="sendTest">发示例欢迎卡到群</button>
          <span class="hint">{{ hint }}</span>
        </div>
      </div>

      <div class="grid" style="margin-top: 10px">
        <div class="card">
          <h3>今日入群</h3>
          <div class="stat">{{ stats.todayJoins }}</div>
          <div class="hint">GROUP_MEMBER_ADD 事件数</div>
        </div>
        <div class="card">
          <h3>累计入群</h3>
          <div class="stat">{{ stats.totalJoins }}</div>
          <div class="hint">有记录以来的进群事件</div>
        </div>
        <div class="card">
          <h3>会发的群</h3>
          <div class="stat">{{ stats.activeGroups }} / {{ stats.groups }}</div>
          <div class="hint">{{ stats.scopeAll ? '所有群都发（未指定群）' : '只在勾选的群里发' }}</div>
        </div>
        <div class="card">
          <h3>最近入群</h3>
          <div class="stat small">{{ statLast }}</div>
          <div class="hint">最新一位新人进群时间</div>
        </div>
      </div>

      <div class="card" style="margin-top: 10px">
        <h3 style="margin: 0 0 6px">卡片预览（Markdown 原文 · 群里发的就是这份）</h3>
        <pre
          class="mono"
          style="white-space: pre-wrap; word-break: break-all; background: var(--surface-2); border: 1px solid var(--border); border-radius: 4px; padding: 10px; margin: 6px 0 0; max-height: 340px; overflow: auto"
      >{{ preview.markdown }}</pre>
        <div class="hint">{{ preview.notes.join(' · ') }}</div>
      </div>

      <h2 style="margin: 18px 0 10px">最近入群</h2>
      <div class="card table-wrap">
        <table class="member-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>群</th>
              <th>新人</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!recent.length"><td colspan="3">还没有新人进群的记录（或者事件里没收到 GROUP_MEMBER_ADD）</td></tr>
            <template v-else>
              <tr v-for="(row, i) in recent" :key="i">
                <td class="mono">{{ row.receivedAt || '' }}</td>
                <td>{{ row.groupName || '—' }}</td>
                <td>{{ row.name || '群友' }} <span class="hint mono">{{ String(row.userOpenid || '').slice(0, 10) }}…</span></td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="hint">
        有人进群（GROUP_MEMBER_ADD）时发一张 Markdown 欢迎卡：标题 + @新人 + 提示 + 配图 + 入群时间 + 按钮（菜单 / 今日运势 / 猫咪指南一排三个 + 第二行 关闭提示）。Markdown 发不出去会自动退纯文本 + 按钮；配图是本站路径但没配「媒体基址」时会自动不带图，不会裂图。文案 / 配图 / 按钮 / 哪些群都在这里改，改完立即生效，不用重启。
      </div>
    </div>
  </section>
</template>
