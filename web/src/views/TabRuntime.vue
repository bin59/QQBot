<!-- 运行配置：功能模块总览 + 只读配置清单 + 浏览器访问 Token -->
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api, showAlert, uiPrompt } from '@/api/client';
import { clearToken, setToken } from '@/stores/session';
import { configItems, loadModules, loadOverview, moduleRows, moduleSummary } from '@/stores/status';

const tokenBusy = ref(false);

async function editToken(): Promise<void> {
  tokenBusy.value = true;
  try {
    const value = await uiPrompt('输入 X-Local-Token（留空表示清除）：', sessionToken());
    if (value === null) return;
    setToken(value);
    showAlert('Token 已保存到当前浏览器');
    void loadOverview();
  } finally {
    tokenBusy.value = false;
  }
}

function sessionToken(): string {
  return localStorage.getItem('qqbot-http-token') || '';
}

function wipeToken(): void {
  clearToken();
  showAlert('已清除浏览器 Token');
}

onMounted(() => {
  void loadModules();
  void loadOverview();
});
void api;
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>🧩 功能模块总览</h2>
      <div class="card">
        <div class="hint">{{ moduleSummary }}</div>
        <div style="margin-top: 8px">
          <div v-for="m in moduleRows" :key="m.id" class="config-item">
            <span><b>{{ m.title }}</b> <span class="hint">{{ m.id }}</span></span>
            <span class="hint">{{ m.counts.commands }} 命令 · {{ m.counts.apiPatterns }} 路由 · {{ m.counts.tabs }} 页 · {{ m.counts.scripts }} 脚本 · {{ m.counts.tables }} 表</span>
          </div>
        </div>
      </div>
    </div>
    <div class="section">
      <h2>运行配置（只读，脱敏）</h2>
      <div class="card">
        <div class="config-list">
          <div v-for="item in configItems" :key="item[0]" class="config-item">
            <span>{{ item[0] }}</span><span class="mono">{{ item[1] }}</span>
          </div>
        </div>
      </div>
      <div class="hint" style="margin-top: 10px">
        这一块来自项目根目录
        .env（端口、数据库、密钥等），修改后需重启机器人；参数设置里的可调项已单独存库，不用重启。
      </div>
    </div>
    <div class="section">
      <h2>访问 Token</h2>
      <div class="card">
        <p class="hint" style="margin-top: 0">
          设置
          <span class="mono">QQBOT_HTTP_TOKEN</span>
          后，本机所有接口都需要带
          <span class="mono">X-Local-Token</span>。Token
          保存在当前浏览器本地存储中。
        </p>
        <div class="btn-row">
          <button class="btn" :disabled="tokenBusy" @click="editToken">设置 / 修改 Token</button>
          <button class="btn danger" @click="wipeToken">清除浏览器 Token</button>
        </div>
      </div>
    </div>
  </section>
</template>
