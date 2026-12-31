<!-- 本地台词：没配 AI 时的接话表（触发正则 + 候选回复 + 启停与优先级） -->
<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm } from '@/api/client';

interface ChatRule {
  name: string;
  pattern: string;
  replies: string[];
  enabled: boolean;
}

const rules = ref<ChatRule[]>([]);
const defaultRules = ref<ChatRule[]>([]);
const editingIndex = ref(-1);
const formTitle = ref('添加台词规则');
const submitText = ref('添加规则');
const showCancel = ref(false);
const nameInput = ref<HTMLInputElement | null>(null);

const form = reactive({
  name: '',
  pattern: '',
  replies: '',
  enabled: '1',
});

function resetForm(): void {
  editingIndex.value = -1;
  form.name = '';
  form.pattern = '';
  form.replies = '';
  form.enabled = '1';
  formTitle.value = '添加台词规则';
  submitText.value = '添加规则';
  showCancel.value = false;
}

async function load(): Promise<void> {
  try {
    const data = await api<{ settings: { chat: { rules?: ChatRule[] } }; defaults: { chat: { rules?: ChatRule[] } } }>('/api/settings');
    rules.value = data.settings.chat.rules || [];
    defaultRules.value = data.defaults.chat.rules || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function save(next: ChatRule[], message?: string): Promise<void> {
  try {
    const res = await api<{ settings: { chat: { rules?: ChatRule[] } } }>('/api/settings', {
      method: 'POST',
      body: JSON.stringify({ chat: { rules: next } }),
    });
    rules.value = res.settings.chat.rules || [];
    if (message) showAlert(message);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function onSubmit(): Promise<void> {
  const replies = form.replies.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const rule: ChatRule = {
    name: form.name.trim(),
    pattern: form.pattern.trim(),
    replies,
    enabled: form.enabled === '1',
  };
  if (!rule.name || !rule.pattern || !replies.length) { showAlert('规则名、触发正则、候选回复都要填', 'err'); return; }
  const editing = editingIndex.value >= 0;
  const next = rules.value.slice();
  if (editing) next[editingIndex.value] = rule; else next.push(rule);
  await save(next, editing ? '台词规则已更新' : '台词规则已添加');
  resetForm();
}

async function edit(index: number): Promise<void> {
  const rule = rules.value[index];
  if (!rule) return;
  editingIndex.value = index;
  form.name = rule.name;
  form.pattern = rule.pattern;
  form.replies = rule.replies.join('\n');
  form.enabled = rule.enabled ? '1' : '0';
  formTitle.value = `编辑台词规则 #${index + 1}`;
  submitText.value = '保存修改';
  showCancel.value = true;
  await nextTick();
  nameInput.value?.focus();
}

async function remove(index: number): Promise<void> {
  const next = rules.value.slice();
  if (!await uiConfirm(`确定删除台词规则「${next[index].name}」吗？`)) return;
  next.splice(index, 1);
  await save(next, '已删除');
}

async function toggle(index: number): Promise<void> {
  const next = rules.value.slice();
  next[index] = { ...next[index], enabled: !next[index].enabled };
  await save(next);
}

async function move(index: number, dir: 'up' | 'down'): Promise<void> {
  const next = rules.value.slice();
  const target = index + (dir === 'up' ? -1 : 1);
  if (target < 0 || target >= next.length) return;
  const tmp = next[index];
  next[index] = next[target];
  next[target] = tmp;
  await save(next);
}

async function resetDefaults(): Promise<void> {
  if (!await uiConfirm('恢复成代码内置的台词表？当前自定义规则会被覆盖。')) return;
  await save(defaultRules.value.slice(), '已恢复内置台词');
}

function previewOf(rule: ChatRule): string {
  const text = rule.replies.join(' / ');
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
}

onMounted(load);
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>{{ formTitle }}</h2>
      <form @submit.prevent="onSubmit">
        <div class="field">
          <label for="crName">规则名</label>
          <input ref="nameInput" v-model="form.name" maxlength="40" placeholder="例如：greet" required>
          <div class="hint">只是用来识别，不能重复；顺序决定优先级。</div>
        </div>
        <div class="field">
          <label for="crPattern">触发正则</label>
          <input v-model="form.pattern" maxlength="300" placeholder="例如：^(在吗|你好|嗨)" required>
          <div class="hint">
            只填正则内容，不用写 /
            /；默认不分大小写。匹配到任意位置即可，想限定开头就写
            ^，限定结尾就写 $。
          </div>
        </div>
        <div class="field">
          <label for="crReplies">候选回复（每行一条）</label>
          <textarea
            v-model="form.replies"
            rows="4"
            maxlength="6000"
            placeholder="在，本鱼一直在。&#10;咕～叫本鱼干嘛。"
            required
          ></textarea>
          <div class="hint">
            命中后随机挑一条；最多 20 条，每条 300 字以内。
          </div>
        </div>
        <div class="field">
          <label for="crEnabled">状态</label>
          <select v-model="form.enabled" style="max-width: 160px">
            <option value="1">启用</option>
            <option value="0">停用</option>
          </select>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="submit">{{ submitText }}</button>
          <button v-show="showCancel" class="btn" type="button" @click="resetForm">取消编辑</button>
          <button class="btn" type="button" @click="resetDefaults">恢复内置台词</button>
          <button class="btn sm" type="button" @click="load">刷新</button>
        </div>
      </form>
    </div>
    <div class="section">
      <h2>规则列表 <span class="tag">{{ rules.length }} 条</span></h2>
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>顺序</th><th>规则名</th><th>触发正则</th><th>候选回复</th><th>状态</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!rules.length"><td colspan="6">还没有台词规则，用上面的表单添加一条</td></tr>
            <tr v-for="(rule, index) in rules" :key="`${rule.name}-${index}`">
              <td class="mono">{{ index + 1 }}</td>
              <td><b>{{ rule.name }}</b></td>
              <td class="mono">{{ rule.pattern }}</td>
              <td>{{ previewOf(rule) }}</td>
              <td>
                <span v-if="rule.enabled" class="tag green">启用</span>
                <span v-else class="tag red">停用</span>
              </td>
              <td>
                <button class="btn sm" @click="move(index, 'up')">↑</button>
                <button class="btn sm" @click="move(index, 'down')">↓</button>
                <button class="btn sm" @click="edit(index)">编辑</button>
                <button class="btn sm" @click="toggle(index)">{{ rule.enabled ? '停用' : '启用' }}</button>
                <button class="btn sm danger" @click="remove(index)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="hint">
        按顺序匹配，第一条命中的规则才会回复；用 ↑ ↓
        调整优先级。保存后立即生效，不用重启。没配 AI 或 AI
        调用失败时才用这张表；配了 AI 就优先走大模型。最多 100
        条，清空后只剩通用兜底回复。
      </div>
    </div>
  </section>
</template>
