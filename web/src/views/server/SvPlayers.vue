<!-- 服务器 · 玩家：BlockJournal 面板（Shadow DOM 隔离样式），跟随后台深/浅色主题 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const host = ref<HTMLDivElement | null>(null);
const errorText = ref('');

let portalReady = false;
let portalLoading: Promise<void> | null = null;
let themeStyle: HTMLStyleElement | null = null;
let themeObserver: MutationObserver | null = null;

/** 把 QQBot 当前主题色映射进 BJ 面板的变量体系 */
function portalThemeCss(): string {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
  const light = root.dataset.theme === 'light';
  const bg = v('--bg', light ? '#eaf1f8' : '#070b14');
  const surface = v('--surface', light ? '#ffffff' : '#0e1626');
  const surface2 = v('--surface-2', light ? '#dfe9f4' : '#131e33');
  const border = v('--border', light ? '#bfd0e2' : '#223450');
  const text = v('--text', light ? '#102a42' : '#d6e7f5');
  const muted = v('--muted', light ? '#5b7691' : '#7d93b0');
  const accent = v('--accent', light ? '#0090c4' : '#00d9ff');
  const accentSoft = v('--accent-soft', light ? 'rgba(0,144,196,.12)' : 'rgba(0,217,255,.13)');
  const blue = v('--blue', light ? '#2f6fd0' : '#5b9dff');
  const orange = v('--orange', light ? '#c77600' : '#ffb547');
  const red = v('--red', light ? '#d43e63' : '#ff5f82');
  const purple = v('--purple', light ? '#7c50d0' : '#a678ff');
  const grid = v('--bg-grid', light ? 'rgba(0,110,160,.07)' : 'rgba(0,217,255,.05)');
  const redSoft = light ? 'rgba(212,62,99,.12)' : 'rgba(255,95,130,.16)';
  const blueSoft = light ? 'rgba(47,111,208,.12)' : 'rgba(91,157,255,.16)';
  const tapeYellow = light ? 'rgba(199,118,0,.14)' : 'rgba(255,181,71,.18)';
  const tapePink = light ? 'rgba(212,62,99,.14)' : 'rgba(255,95,130,.18)';
  const onAccent = light ? '#ffffff' : '#04121b';
  return '.bj-portal-shell{' +
    `--bg:${bg};--paper:${surface};--paper-solid:${surface2};--paper-warm:${surface2};--card:${surface};` +
    `--ink:${text};--ink-soft:${text};--muted:${muted};` +
    `--line:${border};--dash:${border};` +
    `--accent:${accent};--accent-strong:${accent};--accent-soft:${accentSoft};` +
    `--yellow:${orange};--orange:${orange};--orange-strong:${orange};` +
    `--blue:${blue};--blue-strong:${blue};--blue-soft:${blueSoft};` +
    `--violet:${purple};--red:${red};--red-soft:${redSoft};` +
    `--chip-1:${accent};--chip-2:${blue};--chip-3:${blue};--chip-4:${orange};` +
    `--chip-5:${red};--chip-6:${blue};--chip-7:${purple};--chip-8:${orange};` +
    `--tape-yellow:${tapeYellow};--tape-pink:${tapePink};--tape-green:${accentSoft};--tape-blue:${blueSoft};` +
    `--grid-line:${grid};--shadow-rgb:${light ? '16,42,66' : '0,0,0'};` +
    `--btn-bg:${surface2};--btn-hover:${border};--input-bg:${bg};` +
    `--gold:${orange};--pumpkin:${orange};` +
    `--text:${text};--text-soft:${text};--text-dim:${muted};--grass:${accent};` +
    `color-scheme:${light ? 'light' : 'dark'};` +
    '}' +
    `.bj-portal-shell .btn-primary,.bj-portal-shell .gate-btn,.bj-portal-shell .btn.accent{color:${onAccent} !important;}` +
    `.bj-portal-shell .btn-primary:hover{color:${onAccent} !important;}`;
}

function applyTheme(): void {
  if (themeStyle) themeStyle.textContent = portalThemeCss();
}

function mount(): Promise<void> {
  if (portalReady) return Promise.resolve();
  if (portalLoading) return portalLoading;
  const el = host.value;
  if (!el) return Promise.resolve();
  const assetMeta = document.querySelector('meta[name="asset-version"]');
  const assetQuery = assetMeta && assetMeta.content ? '?v=' + encodeURIComponent(assetMeta.content) : '';
  portalLoading = Promise.all([
    fetch('/bj-portal/assets/portal.css' + assetQuery).then((r) => {
      if (!r.ok) throw new Error('CSS 加载失败');
      return r.text();
    }),
    import(/* @vite-ignore */ '/bj-portal/portal.js' + assetQuery) as Promise<{ mountBjPortal: (el: HTMLElement) => void }>,
  ]).then(async (res) => {
    const css = res[0].replace(/:root/g, ':host');
    const shadow = el.shadowRoot || el.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<style>' + css + '</style><style id="bjThemeVars"></style><div id="bj-app"></div>';
    themeStyle = shadow.getElementById('bjThemeVars');
    applyTheme();
    if (!document.body.dataset.bjThemeWatch) {
      document.body.dataset.bjThemeWatch = '1';
      themeObserver = new MutationObserver(applyTheme);
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    const mod = await res[1];
    mod.mountBjPortal(shadow.getElementById('bj-app') as HTMLElement);
  }).then(() => {
    portalReady = true;
  }).catch((e: unknown) => {
    portalLoading = null;
    errorText.value = '玩家面板加载失败：' + (e instanceof Error ? e.message : String(e));
  });
  return portalLoading;
}

onMounted(() => { void mount(); });
onBeforeUnmount(() => { if (themeObserver) themeObserver.disconnect(); });

defineExpose({ reload: () => { void mount(); } });
</script>

<template>
  <div>
    <div v-if="errorText" class="hint" style="color: var(--red)">{{ errorText }}</div>
    <div ref="host" class="bj-portal-host">正在加载玩家面板…</div>
  </div>
</template>
