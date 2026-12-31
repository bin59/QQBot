<!-- 命令列表：命令控制台 + 全部命令一览 -->
<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { api, showAlert } from '@/api/client';

interface CommandRow {
  name: string;
  aliases: string[];
  description: string;
  adminOnly?: boolean;
  cooldownMs?: number;
}

interface TargetRow { openid: string; label?: string }

// ---- 命令控制台 ----
const cmdScene = ref<'group' | 'c2c'>('group');
const cmdTarget = ref('');
const cmdInput = ref('');
const cmdOutput = ref('等待执行命令…');
const cmdRunning = ref(false);
const cmdTargetOptions = ref<TargetRow[]>([]);
const history: string[] = [];
let historyIndex = 0;

async function loadCmdTargets(): Promise<void> {
  try {
    const data = await api<{ targets?: TargetRow[] }>(`/api/send/targets?scene=${encodeURIComponent(cmdScene.value)}`);
    cmdTargetOptions.value = data.targets || [];
    if (!cmdTarget.value.trim() && cmdTargetOptions.value.length) cmdTarget.value = cmdTargetOptions.value[0].openid;
  } catch {
    cmdTargetOptions.value = [];
  }
}

function appendOutput(text: string): void {
  if (cmdOutput.value === '等待执行命令…') cmdOutput.value = '';
  cmdOutput.value += (cmdOutput.value ? '\n\n' : '') + text;
  void nextTick(() => {
    const box = document.getElementById('cmdOutput');
    if (box) box.scrollTop = box.scrollHeight;
  });
}

function clearOutput(): void {
  cmdOutput.value = '';
}

async function run(): Promise<void> {
  const input = cmdInput.value.trim();
  if (!input) return;
  if (cmdScene.value === 'group' && !cmdTarget.value.trim()) { showAlert('群聊命令要先填群 OpenID', 'err'); return; }
  if (cmdRunning.value) return;
  cmdRunning.value = true;
  appendOutput(`$ ${input}`);
  history.push(input);
  historyIndex = history.length;
  try {
    const res = await api<{ ok?: boolean; output?: string; error?: string; hint?: string }>('/api/command', {
      method: 'POST',
      body: JSON.stringify({ input, scene: cmdScene.value, targetOpenid: cmdTarget.value.trim() }),
    });
    appendOutput(`${res.ok ? '✅' : '⚠️'} ${res.output || res.error || '（无输出）'}`);
    if (res.hint) appendOutput(res.hint);
  } catch (error) {
    appendOutput(`❌ ${(error as Error).message}`);
  }
  cmdRunning.value = false;
}

function onHistoryKey(event: KeyboardEvent): void {
  if (event.key === 'ArrowUp' && history.length) {
    event.preventDefault();
    historyIndex = Math.max(0, historyIndex - 1);
    cmdInput.value = history[historyIndex] || '';
  } else if (event.key === 'ArrowDown' && history.length) {
    event.preventDefault();
    historyIndex = Math.min(history.length, historyIndex + 1);
    cmdInput.value = history[historyIndex] || '';
  }
}

// ---- 全部命令 ----
const commands = ref<CommandRow[]>([]);

async function loadCommands(): Promise<void> {
  try {
    const data = await api<{ commands?: CommandRow[] }>('/api/commands');
    commands.value = data.commands || [];
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

onMounted(() => {
  void loadCommands();
  void loadCmdTargets();
});
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>命令控制台</h2>
      <div class="card">
        <div class="field">
          <label>执行场景</label>
          <div class="radio-group">
            <label><input v-model="cmdScene" type="radio" name="cmdScene" value="group" @change="loadCmdTargets">群聊</label>
            <label><input v-model="cmdScene" type="radio" name="cmdScene" value="c2c" @change="loadCmdTargets">私聊</label>
          </div>
        </div>
        <div class="field">
          <label for="cmdTarget">目标 OpenID</label>
          <div class="input-row">
            <input v-model="cmdTarget" placeholder="群 OpenID / 用户 OpenID（或聚焦后直接选）">
            <select v-model="cmdTarget" style="max-width: 200px">
              <option value="">{{ cmdTargetOptions.length ? '选择常用目标…' : '还没有保存的目标' }}</option>
              <option v-for="t in cmdTargetOptions" :key="t.openid" :value="t.openid">
                {{ t.label || `${String(t.openid).slice(0, 10)}…` }}
              </option>
            </select>
          </div>
          <div class="hint">
            群聊必填；常用目标来自「发消息」页保存的列表，也可以直接粘贴。
          </div>
        </div>
        <div class="field">
          <label for="cmdInput">命令</label>
          <div class="input-row">
            <input
              v-model="cmdInput"
              placeholder="例如 /签到、/禁言 阿鱼 10m、/钓鱼"
              autocomplete="off"
              @keydown.enter.prevent="run"
              @keydown="onHistoryKey"
            >
            <button class="btn primary" type="button" :disabled="cmdRunning" @click="run">执行</button>
          </div>
          <div class="hint">
            按回车直接执行；上下键可翻最近执行过的命令。
          </div>
        </div>
        <div class="btn-row" style="margin-bottom: 8px">
          <button class="btn sm" type="button" @click="clearOutput">清空输出</button>
          <span class="hint" style="margin: 0">回复只显示在这里，不会发到群里；/say、/发图 这类主动发送命令仍会真的发出。</span>
        </div>
        <pre class="mono" style="white-space: pre-wrap; word-break: break-word; background: var(--surface-2); border: 1px solid var(--border); border-radius: 4px; padding: 10px; min-height: 120px; max-height: 420px; overflow: auto; margin: 0">{{ cmdOutput || '等待执行命令…' }}</pre>
      </div>
      <h2 style="margin-top: 22px">全部命令</h2>
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>命令</th><th>别名</th><th>说明</th><th>权限</th><th>冷却</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!commands.length"><td colspan="5">暂无命令</td></tr>
            <tr v-for="cmd in commands" :key="cmd.name">
              <td class="mono"><b>/{{ cmd.name }}</b></td>
              <td>
                <template v-if="cmd.aliases.length">
                  <span v-for="a in cmd.aliases" :key="a" class="tag">{{ a }}</span>
                </template>
                <span v-else class="tag">—</span>
              </td>
              <td>{{ cmd.description }}</td>
              <td>
                <span v-if="cmd.adminOnly" class="tag orange">管理员</span>
                <span v-else class="tag green">所有人</span>
              </td>
              <td class="mono">{{ cmd.cooldownMs ?? 0 }}ms</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
