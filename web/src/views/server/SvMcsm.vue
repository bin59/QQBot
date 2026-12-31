<!-- 服务器 · MCSM 面板：iframe 嵌入已部署的 MCSManager 网页，登录用面板自己的账号 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { api, showAlert } from '@/api/client';

const urlInput = ref('');
const frameSrc = ref('about:blank');
const hasUrl = ref(false);
const mixed = ref(false);
const full = ref(false);
const hint = ref('未配置');
const frameEl = ref<HTMLIFrameElement | null>(null);

let loaded = '';

function isMixed(url: string): boolean {
  return location.protocol === 'https:' && String(url || '').toLowerCase().startsWith('http://');
}

function setLoaded(url: string): void {
  hasUrl.value = !!url;
  if (!url) {
    frameSrc.value = 'about:blank';
    loaded = '';
    hint.value = '未配置';
  } else {
    frameSrc.value = url;
    loaded = url;
    hint.value = '已加载 · 登录用 MCSM 自己的账号';
  }
  mixed.value = false;
}

async function load(): Promise<void> {
  const settings = await api<{ settings?: { serverInfo?: { mcsmUrl?: string } } }>('/api/settings');
  const url = settings.settings?.serverInfo?.mcsmUrl || '';
  urlInput.value = url;
  if (!url) { setLoaded(''); return; }
  if (isMixed(url)) {
    frameSrc.value = 'about:blank';
    hasUrl.value = false;
    mixed.value = true;
    hint.value = '混合内容被拦截 · 需要 https 地址';
    return;
  }
  // 同一个地址切来切去不重载，保住面板里的登录态和当前页面
  if (loaded !== url) setLoaded(url);
}

async function save(): Promise<void> {
  const raw = urlInput.value.trim();
  if (raw && !/^https?:\/\/[^\s]+$/i.test(raw)) {
    showAlert('MCSM 地址需要以 http:// 或 https:// 开头，不能带空格', 'err');
    return;
  }
  if (raw && isMixed(raw)) {
    showAlert('当前后台是 HTTPS，浏览器会按混合内容拦截 http 地址的嵌入。请改填 https:// 地址（给 MCSM 配个 HTTPS 反代，比如 https://mcsm.你的域名），不要填 http://IP:端口', 'err');
    return;
  }
  try {
    const res = await api<{ settings?: { serverInfo?: { mcsmUrl?: string } } }>(
      '/api/settings', { method: 'POST', body: JSON.stringify({ serverInfo: { mcsmUrl: raw } }) });
    const saved = res.settings?.serverInfo?.mcsmUrl || '';
    urlInput.value = saved;
    if (saved) {
      if (loaded === saved) frameSrc.value = 'about:blank';
      setLoaded(saved);
    } else {
      setLoaded('');
    }
    showAlert(saved ? 'MCSM 地址已保存并加载' : '已清空 MCSM 地址', 'ok');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function reload(): void {
  if (!loaded || isMixed(loaded)) return;
  hasUrl.value = true;
  mixed.value = false;
  frameSrc.value = 'about:blank';
  setTimeout(() => { frameSrc.value = loaded; }, 30);
}

function openNewWindow(): void {
  if (loaded) window.open(loaded, '_blank', 'noopener');
}

function setFull(open: boolean): void { full.value = open; }

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && full.value) setFull(false);
}

onMounted(() => document.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));

defineExpose({ reload: () => { void load(); } });
</script>

<template>
  <div>
    <div class="card" style="margin-bottom: 14px">
      <h3 style="margin: 0 0 6px">MCSM 面板</h3>
      <p class="hint" style="margin: 0 0 8px">
        把已经部署好的 MCSManager 网页嵌进来：填面板地址（例如
        <span class="mono">https://mcsm.mchappyhut.club</span> 或
        <span class="mono">http://服务器IP:23333</span
        >），保存后直接在这里启停实例、看控制台、管文件；登录仍是 MCSM
        自己的账号密码，机器人不代存。
      </p>
      <p class="hint" style="margin: 0 0 10px">
        后台是 HTTPS 时只能嵌
        <span class="mono">https://</span> 地址：<span class="mono"
          >http://IP:端口</span
        >
        会被浏览器按混合内容直接拦掉（控制台报 Mixed Content），请给
        MCSM 配一个 HTTPS
        入口（反代到子域名）再填进来。如果面板拒绝被嵌入（空白 /
        提示拒绝连接），先用「新窗口打开」；长期方案是在反代里去掉
        <span class="mono">X-Frame-Options</span> 与
        <span class="mono">CSP frame-ancestors</span
        >，并让面板和后台同主域（Cookie 仍是第一方、登录更稳）。
      </p>
      <div class="mcsm-bar">
        <input
          v-model="urlInput"
          type="url"
          placeholder="https://你的 MCSM 面板地址"
          spellcheck="false"
          autocomplete="off"
        />
        <button class="btn sm primary" @click="save">保存并加载</button>
        <button class="btn sm" :disabled="!hasUrl || mixed" @click="reload">↻ 刷新</button>
        <button class="btn sm" :disabled="!hasUrl" @click="openNewWindow">↗ 新窗口打开</button>
        <button class="btn sm" :disabled="!hasUrl" @click="setFull(!full)">
          ⛶ {{ full ? '退出全屏' : '全屏' }}
        </button>
        <span class="hint" style="margin: 0">{{ hint }}</span>
      </div>
      <div v-if="mixed" class="hint" style="color: var(--red)">
        当前后台是 HTTPS，浏览器会拦截 http 地址的嵌入（混合内容）：{{ loaded }}。请在上面换成 https:// 地址再保存；临时可点「新窗口打开」。
      </div>
    </div>
    <div class="mcsm-wrap" :class="{ full }">
      <button
        v-show="full"
        class="btn sm"
        style="position: absolute; top: 10px; right: 10px; z-index: 2"
        @click="setFull(false)"
      >
        退出全屏（Esc）
      </button>
      <iframe
        v-show="hasUrl && !mixed"
        :src="frameSrc"
        title="MCSM 面板"
        referrerpolicy="no-referrer"
        allow="fullscreen; clipboard-read; clipboard-write"
      ></iframe>
      <div v-show="!hasUrl" class="mcsm-empty">
        {{ mixed ? 'http 地址被混合内容拦截，见上方说明。' : '还没有配置 MCSM 地址，在上面填好后点「保存并加载」。' }}
      </div>
    </div>
  </div>
</template>
