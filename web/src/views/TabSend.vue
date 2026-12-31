<!-- 发消息：文本 / Markdown / 媒体 / 语音 / 自定义彩字与 Markdown 文本 -->
<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { api, esc, showAlert, uiConfirm } from '@/api/client';
import { fetchGroups } from '@/stores/groups';
import { MAX_MEDIA_MB, fileToBase64, isAudioFile, isVideoFile } from '@/utils/format';
import { galThumbOf, type GalThumb } from '@/utils/message';
import { hasCompatibilityRisk, mobileSafe } from '@/utils/qqmd';

// ---- 常用目标 ----
interface SendTarget { id: number; openid: string; label?: string; useCount: number }
const sendScene = ref<'group' | 'c2c'>('group');
const sendOpenid = ref('');
const sendLabel = ref('');
const targets = ref<SendTarget[]>([]);

async function loadTargets(): Promise<void> {
  try {
    const data = await api<{ targets?: SendTarget[] }>(`/api/send/targets?scene=${encodeURIComponent(sendScene.value)}`);
    targets.value = data.targets || [];
    if (!sendOpenid.value.trim() && targets.value.length) sendOpenid.value = targets.value[0].openid;
  } catch (error) {
    targets.value = [];
    showAlert((error as Error).message, 'err');
  }
}

async function saveTarget(): Promise<void> {
  const openid = sendOpenid.value.trim();
  if (!openid) { showAlert('先填写 OpenID 再保存', 'err'); return; }
  try {
    const data = await api<{ target: SendTarget }>('/api/send/target/add', {
      method: 'POST',
      body: JSON.stringify({ scene: sendScene.value, openid, label: sendLabel.value.trim() }),
    });
    sendLabel.value = '';
    showAlert(`已保存：${data.target.label || `目标 #${data.target.id}`}`);
    await loadTargets();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function removeTarget(id: number): Promise<void> {
  if (!await uiConfirm('删除这个常用目标？')) return;
  try {
    await api('/api/send/target/delete', { method: 'POST', body: JSON.stringify({ id }) });
    showAlert('已删除');
    await loadTargets();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function pickTarget(item: SendTarget): void {
  sendOpenid.value = item.openid;
  sendLabel.value = '';
}

function onSceneChange(): void {
  sendOpenid.value = '';
  sendLabel.value = '';
  void loadTargets();
}

// ---- 消息类型 ----
const msgType = ref<'0' | '2' | '7' | 'audio' | 'custom'>('0');
const customMode = ref<'color' | 'text'>('color');
const suggest = ref('');
const content = ref('');
const mediaUrl = ref('');
const sendResult = ref('尚未发送');

const isMedia = computed(() => msgType.value === '7' || msgType.value === 'audio');
const isCustom = computed(() => msgType.value === 'custom');
const canSuggest = computed(() => !isMedia.value && !isCustom.value && sendScene.value === 'c2c');

const MEDIA_HINT_AUDIO = '语音支持 mp3 / wav / ogg / m4a / aac / amr / flac / silk（本地文件 ≤5MB，QQ 语音条上限 60 秒）；非 SILK 自动转成 QQ 语音条，超过 59 秒自动截断。点「从图库选择」只列图库里的语音。';
const MEDIA_HINT_IMAGE = '支持 png/jpg/gif/webp/bmp 图片与 mp4/mov/webm/mkv 视频；选了文件就优先用文件，不填来源也行。点「从图库选择」可以直接挑图库里存好的图。';
const mediaHint = computed(() => (msgType.value === 'audio' ? MEDIA_HINT_AUDIO : MEDIA_HINT_IMAGE));

// ---- 媒体来源 ----
const pickedMedia = ref<File | null>(null);
const pickedGallery = ref<GalRow | null>(null);
const mediaPickInfo = ref('');
const mediaFile = ref<HTMLInputElement | null>(null);
const showGalleryPicker = ref(false);
const galleryRows = ref<GalRow[]>([]);

interface GalRow { id: number; mediaType?: string; kind?: string; mediaLabel?: string; useCount?: number; width?: number; height?: number; sizeText?: string; isLocal?: boolean; [key: string]: unknown }

function galThumb(row: GalRow): GalThumb {
  return galThumbOf(row);
}

function galTag(row: GalRow): string {
  const mt = String(row.mediaType || 'image');
  return mt === 'image'
    ? (row.kind === 'morning' ? '早安' : row.kind === 'night' ? '晚安' : '通用')
    : (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : '文件');
}

function pickMedia(): void {
  if (!mediaFile.value) return;
  mediaFile.value.value = '';
  mediaFile.value.click();
}

function onMediaFileChange(event: Event): void {
  const files = (event.target as HTMLInputElement).files;
  const file = files && files[0];
  pickedMedia.value = file || null;
  if (file) pickedGallery.value = null;
  if (!file) { mediaPickInfo.value = ''; return; }
  const mb = file.size / 1024 / 1024;
  mediaPickInfo.value = `${file.name} · ${mb.toFixed(2)}MB${mb > MAX_MEDIA_MB ? '（超过 5MB，发不出去）' : ''}`;
}

function clearPickedMedia(): void {
  pickedMedia.value = null;
  pickedGallery.value = null;
  if (mediaFile.value) mediaFile.value.value = '';
  mediaPickInfo.value = '';
}

async function toggleGalleryPicker(): Promise<void> {
  if (showGalleryPicker.value) { showGalleryPicker.value = false; return; }
  showGalleryPicker.value = true;
  galleryRows.value = [];
  const wantAudio = msgType.value === 'audio';
  try {
    const data = await api<{ images?: GalRow[] }>('/api/greeting/list');
    // 只列已经缓存到磁盘的（链接型条目过期就发不出去了）；语音模式只列语音
    galleryRows.value = (data.images || []).filter((r) => {
      if (r.isLocal === false) return false;
      return wantAudio ? String(r.mediaType || 'image') === 'audio' : true;
    });
  } catch (error) {
    showAlert(`图库加载失败：${(error as Error).message}`, 'err');
  }
}

function chooseGallery(row: GalRow): void {
  pickedGallery.value = row;
  pickedMedia.value = null;
  if (mediaFile.value) mediaFile.value.value = '';
  const dims = row.width && row.height ? ` · ${row.width}×${row.height}` : '';
  const mtLabel = row.mediaLabel || '图片';
  mediaPickInfo.value = `已选图库 #${row.id}（${mtLabel}）${dims}${row.sizeText ? ` · ${row.sizeText}` : ''}`;
  showGalleryPicker.value = false;
}

watch(msgType, () => {
  if (pickedMedia.value || pickedGallery.value) clearPickedMedia();
  if (!isMedia.value) showGalleryPicker.value = false;
});

// ---- 自定义彩字（Canvas 实时预览 → 导出 PNG） ----
const custom = reactive({
  text: '🎉 重磅消息',
  size: 96,
  pad: 48,
  radius: 16,
  color: '#ffffff',
  color2: '#5abeff',
  bg: '#e62828',
  bg2: '#1e5ac8',
  strokeColor: '#ffb400',
  bold: true,
  shadow: true,
  stroke: false,
  gradient: false,
  rainbow: false,
  bgGradient: false,
  transparent: false,
});

const customCanvas = ref<HTMLCanvasElement | null>(null);

const CUSTOM_PRESETS: Record<string, Partial<typeof custom>> = {
  red: { color: '#ffffff', bg: '#e62828', bold: true, shadow: true, stroke: false, gradient: false, rainbow: false, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
  gradient: { color: '#ff5aa0', color2: '#5abeff', bg: '#1c1e30', bold: true, shadow: false, stroke: false, gradient: true, rainbow: false, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
  stroke: { color: '#dc1e1e', strokeColor: '#ffb400', bg: '#fffaf0', bold: true, shadow: false, stroke: true, gradient: false, rainbow: false, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
  poster: { color: '#ffe178', bg: '#5a28a0', bg2: '#1e5ac8', bold: true, shadow: true, stroke: false, gradient: false, rainbow: false, bgGradient: true, transparent: false, radius: 20, pad: 56, size: 96 },
  rainbow: { bg: '#f5f6fa', bold: true, shadow: false, stroke: false, gradient: false, rainbow: true, bgGradient: false, transparent: false, radius: 16, pad: 48, size: 96 },
};

function applyPreset(name: string): void {
  const p = CUSTOM_PRESETS[name];
  if (!p) return;
  Object.assign(custom, p);
}

function customFont(size: number, bold: boolean): string {
  return `${bold ? 'bold ' : ''}${size}px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawCustomPreview(): void {
  const canvas = customCanvas.value;
  if (!canvas) return;
  const cfg = { ...custom };
  const lines = cfg.text.split('\n');
  if (!lines.length) lines.push('');

  // 用基准尺寸量宽度，再整体乘 scale 导出高清图
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) return;
  measure.font = customFont(cfg.size, cfg.bold);
  let maxW = 0;
  lines.forEach((line) => { maxW = Math.max(maxW, measure.measureText(line).width); });
  maxW = Math.max(maxW, cfg.size);
  const lineH = Math.round(cfg.size * 1.3);
  const W = Math.ceil(maxW + cfg.pad * 2);
  const H = Math.ceil(lines.length * lineH + cfg.pad * 2);
  let scale = Math.min(2, 1800 / Math.max(W, 1));
  if (scale < 0.5) scale = 0.5;

  canvas.width = Math.max(1, Math.round(W * scale));
  canvas.height = Math.max(1, Math.round(H * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);

  // 背景（圆角矩形 / 背景渐变 / 透明）
  if (!cfg.transparent) {
    if (cfg.bgGradient) {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, cfg.bg);
      bgGrad.addColorStop(1, cfg.bg2);
      ctx.fillStyle = bgGrad;
    } else {
      ctx.fillStyle = cfg.bg;
    }
    roundRectPath(ctx, 0, 0, W, H, cfg.radius);
    ctx.fill();
  }

  // 文字
  ctx.font = customFont(cfg.size, cfg.bold);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  if (cfg.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = cfg.size * 0.08;
    ctx.shadowOffsetY = cfg.size * 0.05;
  }

  lines.forEach((line, i) => {
    const cy = cfg.pad + lineH * i + lineH / 2;
    if (cfg.rainbow) {
      // 逐字上彩虹色（Array.from 按字符拆分，避免 emoji 被拆成两半）
      ctx.textAlign = 'left';
      const total = measure.measureText(line).width;
      let x = (W - total) / 2;
      const chars = Array.from(line);
      for (let k = 0; k < chars.length; k++) {
        const ch = chars[k];
        const cw = measure.measureText(ch).width;
        ctx.fillStyle = `hsl(${((i * 47 + k * 31) % 360)}, 85%, 62%)`;
        if (cfg.stroke) {
          ctx.strokeStyle = cfg.strokeColor;
          ctx.lineWidth = Math.max(2, cfg.size * 0.07);
          ctx.lineJoin = 'round';
          ctx.strokeText(ch, x, cy);
        }
        ctx.fillText(ch, x, cy);
        x += cw;
      }
      ctx.textAlign = 'center';
      return;
    }
    if (cfg.gradient) {
      const lineW = measure.measureText(line).width;
      const gx = (W - lineW) / 2;
      const grad = ctx.createLinearGradient(gx, 0, gx + Math.max(lineW, 1), 0);
      grad.addColorStop(0, cfg.color);
      grad.addColorStop(1, cfg.color2);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = cfg.color;
    }
    if (cfg.stroke) {
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = Math.max(2, cfg.size * 0.07);
      ctx.lineJoin = 'round';
      ctx.strokeText(line, W / 2, cy);
    }
    ctx.fillText(line, W / 2, cy);
  });
}

watch(
  () => ({ ...custom, mode: customMode.value, type: msgType.value }),
  () => {
    if (msgType.value !== 'custom') return;
    if (customMode.value === 'text') { void nextTick(renderMdPreview); } else { void nextTick(drawCustomPreview); }
  },
);

// ---- 自定义 Markdown 文本模式 ----
const mdText = ref('# 自定义文字\n\n**加粗** · _斜体_ · ~~删除线~~ · <https://qun.qq.com>');
const mdColorHex = ref('#E5484D');
const mdMobileSafe = ref(false);
const mdTextArea = ref<HTMLTextAreaElement | null>(null);
const mdPreviewHtml = ref('');

const MD_SNIPPETS: { label: string; snippet: string; title?: string }[] = [
  { label: '标题 H1', snippet: '# {sel:一号标题}' },
  { label: 'H2', snippet: '## {sel:二号标题}' },
  { label: 'H3', snippet: '### {sel:三号标题}' },
  { label: 'H4', snippet: '#### {sel:四号标题}' },
  { label: 'H5', snippet: '##### {sel:五号标题}' },
  { label: 'H6', snippet: '###### {sel:六号标题}' },
  { label: '加粗', snippet: '**{sel:加粗文本}**' },
  { label: '下划线加粗', snippet: '__{sel:下划线加粗}__' },
  { label: '斜体', snippet: '_{sel:斜体文本}_' },
  { label: '星号斜体', snippet: '*{sel:星号斜体}*' },
  { label: '加粗斜体', snippet: '***{sel:加粗斜体}***' },
  { label: '删除线', snippet: '~~{sel:删除线文本}~~' },
  { label: '链接', snippet: '[{sel:腾讯网}](https://www.qq.com)' },
  { label: '裸链接', snippet: '<https://qun.qq.com>' },
  { label: '图片', snippet: '![{sel:说明} #208px #320px](https://example.com/a.png)' },
  { label: '有序列表', snippet: '1. {sel:第一项}\n2. 第二项' },
  { label: '无序列表', snippet: '- {sel:列表项一}\n- 列表项二' },
  { label: '列表嵌套', snippet: '1. 嵌套一层\n    - {sel:嵌套无序列表}\n2. 嵌套二层' },
  { label: '块引用', snippet: '> {sel:引用内容}' },
  { label: '分割线 ***', snippet: '***' },
  { label: '分割线 ----', snippet: '----' },
  { label: '空行占位', snippet: '\\u200B' },
  { label: '表格', snippet: '| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| {sel:行1} | 单元格1 | 单元格2 |' },
  { label: '行内代码', snippet: '`{sel:行内代码}`' },
  { label: '代码块', snippet: '```python\n{sel:print("Hello, World!")}\n```' },
  { label: '任务列表', snippet: '- [x] {sel:已完成任务}\n- [ ] 未完成任务' },
  { label: '行内公式', snippet: '${sel:E = mc^2}$' },
  { label: '独立公式', snippet: '$$\n{sel:E=mc^2}\n$$' },
  { label: "特殊文本 '''", snippet: "'''{sel:哈哈哈哈}'''" },
  { label: '超大字', snippet: '$\\Huge{{sel:示例文字}}$' },
  { label: '小字', snippet: '$\\small{{sel:小字}}$' },
  { label: '极小字', snippet: '$\\tiny{{sel:极小}}$' },
  { label: '加框高亮', snippet: '$\\boxed{{sel:重点内容}}$' },
  { label: '下划线', snippet: '$\\underline{\\text{{sel:下划线}}}$' },
  { label: '划掉', snippet: '$\\cancel{{sel:划掉的文字}}$' },
  { label: '拼音标注', snippet: '$\\overset{hàn}{\\text{{sel:汉}}}\\overset{zì}{\\text{字}}$' },
  { label: '交互文本', snippet: '<qqbot-cmd-input text="/签到" show="{sel:点我签到}" reference="false"/>' },
  { label: '@群友', snippet: '<qqbot-at-user id="" />' },
];

const MD_COLORS: { label: string; snippet: string; title?: string }[] = [
  { label: '红', snippet: '$\\color{red}{\\text{{sel:红色文字}}}$' },
  { label: '蓝', snippet: '$\\color{blue}{\\text{{sel:蓝色文字}}}$' },
  { label: '绿', snippet: '$\\color{green}{\\text{{sel:绿色文字}}}$' },
  { label: '彩虹字', snippet: '$\\textcolor{#E74C3C}{\\text{{sel:红}}}\\textcolor{#27AE60}{\\text{{sel:绿}}}\\textcolor{#FF8C00}{\\text{{sel:橙}}}$' },
  { label: 'HTML font（仅电脑）', snippet: '<font color="red">{sel:红字（仅电脑端）}</font>', title: '电脑版 QQNT 兼容 HTML 标签，手机 QQ 不会显示颜色' },
];

/** 把官方语法片段插到光标处；{sel:默认} 用选中的文字替换，没有选中就用默认值。 */
function mdInsert(snippet: string): void {
  const box = mdTextArea.value;
  if (!box) return;
  const selected = box.value.slice(box.selectionStart, box.selectionEnd);
  let text = snippet.replace(/\{sel:([^}]*)\}/g, (_, fallback: string) => selected || fallback);
  text = text.replace(/\\u200B/g, '\u200B');
  const start = box.selectionStart;
  const end = box.selectionEnd;
  box.value = box.value.slice(0, start) + text + box.value.slice(end);
  mdText.value = box.value;
  box.focus();
  box.setSelectionRange(start + text.length, start + text.length);
  renderMdPreview();
}

function insertMdColor(): void {
  const hex = (mdColorHex.value || '#E5484D').toUpperCase();
  mdInsert(`$\\textcolor{${hex}}{\\text{{sel:彩色文字}}}$`);
}

/** 轻量预览（纯文本转义后套基础样式，实际渲染以 QQ 客户端为准）。 */
function renderMdPreview(): void {
  const raw = mdText.value;
  if (!raw.trim()) { mdPreviewHtml.value = '<span class="hint">输入内容后在这里预览…</span>'; return; }
  const lines = esc(raw.replace(/\u200B/g, '')).split('\n');
  let html = lines.map((line) => {
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) return `<h${h[1].length}>${h[2]}</h${h[1].length}>`;
    if (/^>\s?/.test(line)) return `<blockquote>${line.replace(/^>\s?/, '')}</blockquote>`;
    if (/^\s*```/.test(line)) return `<code>${line.trim() || '代码块'}</code>`;
    return line;
  }).join('\n');
  if (hasCompatibilityRisk(raw)) {
    html += '\n<div class="md-warn">⚠ 含颜色 / LaTeX / HTML 效果：电脑 QQ 可能显示，手机 QQ 可能不显色或原样显示标签；可勾选「手机兼容」或改用「彩字」PNG。</div>';
  }
  mdPreviewHtml.value = html;
}

watch(mdText, renderMdPreview);
watch(mdMobileSafe, renderMdPreview);

// ---- 发送 ----
function suggestItems(text: string): { text: string }[] {
  return text.split(/[,，]/).map((x) => x.trim()).filter(Boolean).map((x) => ({ text: x }));
}

async function onSubmit(): Promise<void> {
  const openid = sendOpenid.value.trim();
  if (!openid) { showAlert('目标 OpenID 不能为空', 'err'); return; }
  const payload: Record<string, unknown> = { scene: sendScene.value, openid, msg_type: Number(msgType.value) };
  if (msgType.value === 'custom') {
    if (customMode.value === 'text') {
      let md = mdText.value;
      if (!md.trim()) { showAlert('文本内容不能为空', 'err'); return; }
      if (mdMobileSafe.value) md = mobileSafe(md);
      payload.msg_type = 2;
      payload.markdown = md;
    } else {
      if (!custom.text.trim()) { showAlert('彩字内容不能为空', 'err'); return; }
      drawCustomPreview();
      const canvas = customCanvas.value;
      if (!canvas) return;
      const dataUrl = canvas.toDataURL('image/png');
      payload.msg_type = 7;
      payload.media_type = 'image';
      payload.media_base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    }
  } else if (msgType.value === '7' || msgType.value === 'audio') {
    const wantAudio = msgType.value === 'audio';
    if (wantAudio) {
      payload.msg_type = 7;
      payload.media_type = 'audio';
    }
    if (pickedGallery.value) {
      // 从图库里选的：后端按 id 自己找文件（本地图 / 外链都可以），媒体类型按图库那条记录
      payload.media_gallery_id = pickedGallery.value.id;
      payload.media_type = wantAudio ? 'audio' : (pickedGallery.value.mediaType || 'image');
    } else if (pickedMedia.value) {
      const file = pickedMedia.value;
      if (wantAudio && !isAudioFile(file)) {
        showAlert('当前是语音模式，请选择音频文件（mp3 / wav / ogg / m4a / silk 等），或切回「图片 / GIF / 视频」', 'err');
        return;
      }
      if (file.size > MAX_MEDIA_MB * 1024 * 1024) {
        showAlert(`文件 ${(file.size / 1024 / 1024).toFixed(2)}MB 超过 5MB 直传上限，请压缩或改用公网 URL`, 'err');
        return;
      }
      if (!wantAudio) payload.media_type = isVideoFile(file) ? 'video' : 'image';
      try {
        payload.media_base64 = await fileToBase64(file);
      } catch (error) {
        showAlert((error as Error).message, 'err');
        return;
      }
    } else {
      const source = mediaUrl.value.trim();
      if (!source) { showAlert('媒体来源不能为空，或点「选择文件」', 'err'); return; }
      payload.media_url = source;
      if (!wantAudio && /\.(mp4|mov|m4v|webm|mkv|avi|flv|wmv|mpe?g|3gp)(\?|#|$)/i.test(source)) payload.media_type = 'video';
    }
  } else {
    const text = content.value;
    if (!text) { showAlert('内容不能为空', 'err'); return; }
    payload.content = text;
    if (suggest.value.trim() && sendScene.value === 'c2c') {
      const items = suggestItems(suggest.value);
      if (items.length > 3 || items.some((x) => x.text.length > 20)) {
        showAlert('自动建议最多 3 条、每条最多 20 字', 'err');
        return;
      }
      payload.suggest_prompt = items;
    }
  }
  sendResult.value = '发送中…';
  try {
    const data = await api<{ result: unknown }>('/send', { method: 'POST', body: JSON.stringify(payload) });
    sendResult.value = JSON.stringify(data.result, null, 2);
    showAlert('消息已发送');
    void loadTargets();
  } catch (error) {
    sendResult.value = `失败：${(error as Error).message}`;
    showAlert((error as Error).message, 'err');
  }
}

onMounted(async () => {
  void loadTargets();
  await fetchGroups();
  renderMdPreview();
  drawCustomPreview();
});
</script>

<template>
  <section class="tab">
    <div class="section">
      <h2>主动发送消息</h2>
      <div class="row">
        <div class="card">
          <form @submit.prevent="onSubmit">
            <div class="field">
              <label>场景</label>
              <div class="radio-group">
                <label><input v-model="sendScene" type="radio" name="scene" value="group" @change="onSceneChange">群聊</label>
                <label><input v-model="sendScene" type="radio" name="scene" value="c2c" @change="onSceneChange">私聊</label>
              </div>
            </div>
            <div class="field">
              <label for="sendOpenid">目标 OpenID（群里 @机器人 发 /id 获取）</label>
              <div class="input-row">
                <input v-model="sendOpenid" placeholder="例如 1234567890abcdef...（或聚焦后直接选）">
                <input v-model="sendLabel" class="label-input" placeholder="备注名（可选）" maxlength="40">
                <button class="btn sm" type="button" @click="saveTarget">保存</button>
              </div>
              <div class="chip-list">
                <span v-if="!targets.length" class="chip-empty">还没有保存的目标，填好 OpenID 后点「保存」就能一键切换</span>
                <template v-else>
                  <span
                    v-for="item in targets"
                    :key="item.id"
                    class="chip"
                    :class="{ active: item.openid === sendOpenid }"
                    :title="`${item.label || `目标 #${item.id}`}（已发 ${item.useCount} 次）`"
                    @click="pickTarget(item)"
                  >
                    <span class="chip-name">{{ item.label || `目标 #${item.id}` }}</span>
                    <span class="chip-count">×{{ item.useCount }}</span>
                    <button class="chip-x" type="button" title="删除" @click.stop="removeTarget(item.id)">×</button>
                  </span>
                </template>
              </div>
              <div class="hint">
                点标签直接切换目标，不用每次粘贴；群聊与私聊各自保存各自的。
              </div>
            </div>
            <div class="field">
              <label>消息类型</label>
              <div class="radio-group">
                <label><input v-model="msgType" type="radio" name="msgType" value="0">文本</label>
                <label><input v-model="msgType" type="radio" name="msgType" value="2">Markdown</label>
                <label><input v-model="msgType" type="radio" name="msgType" value="7">图片 / GIF / 视频</label>
                <label><input v-model="msgType" type="radio" name="msgType" value="audio">语音</label>
                <label><input v-model="msgType" type="radio" name="msgType" value="custom">🎨 自定义文字</label>
              </div>
            </div>

            <div v-show="isMedia" class="field">
              <label for="sendImage">媒体来源（公网 URL / 本地路径 / base64，本地 ≤5MB）</label>
              <input v-model="mediaUrl" placeholder="https://example.com/a.gif 或 D:/video/clip.mp4">
              <div class="btn-row" style="margin-top: 8px">
                <button class="btn sm" type="button" @click="pickMedia">📂 选择文件</button>
                <button class="btn sm" type="button" @click="toggleGalleryPicker">🖼 从图库选择</button>
                <button v-show="pickedMedia || pickedGallery" class="btn sm" type="button" @click="clearPickedMedia">清除</button>
                <span class="hint" style="margin: 0">{{ mediaPickInfo }}</span>
              </div>
              <div v-show="showGalleryPicker" class="send-gallery-picker">
                <div v-if="!galleryRows.length" class="hint" style="padding: 6px">
                  {{ msgType === 'audio'
                    ? '图库还没有缓存在本地的语音：先去「图库」页上传语音（mp3 / wav / ogg 等）。'
                    : '图库还没有缓存在本地的媒体：先去「图库」页上传，或把链接型条目勾选后「缓存到磁盘」。' }}
                </div>
                <div v-else class="send-gal-grid">
                  <button
                    v-for="row in galleryRows"
                    :key="row.id"
                    type="button"
                    class="send-gal-item"
                    :title="`#${row.id} · ${galTag(row)} · 已用 ${row.useCount || 0} 次`"
                    @click="chooseGallery(row)"
                  >
                    <img v-if="galThumb(row).type === 'image' && galThumb(row).src" :src="galThumb(row).src" alt="" loading="lazy" referrerpolicy="no-referrer">
                    <video v-else-if="galThumb(row).type === 'video' && galThumb(row).src" :src="galThumb(row).src" muted preload="metadata" playsinline></video>
                    <span v-else class="gal-media-ico">{{ galThumb(row).icon }}<em>{{ galThumb(row).label }}</em></span>
                    <span>{{ galTag(row) }}</span>
                  </button>
                </div>
              </div>
              <input ref="mediaFile" type="file" accept="image/*,video/*,audio/*,.gif,.webp,.bmp,.mp4,.mov,.mkv,.webm,.mp3,.wav,.ogg,.m4a,.aac,.amr,.flac,.silk" style="display: none" @change="onMediaFileChange">
              <div class="hint">{{ mediaHint }}</div>
            </div>

            <div v-show="!isMedia && !isCustom" class="field">
              <label for="sendContent">内容</label>
              <textarea v-model="content" placeholder="要发送的内容…"></textarea>
            </div>

            <div v-show="isCustom" class="field">
              <div class="custom-mode-row">
                <label><input v-model="customMode" type="radio" name="customMode" value="color"> 🎨 彩字（生成 PNG 图片，手机 / 电脑都显示）</label>
                <label><input v-model="customMode" type="radio" name="customMode" value="text"> 📝 文本（官方自定义 Markdown，msg_type=2）</label>
              </div>

              <div v-show="customMode === 'color'">
                <label for="customText">彩字内容（换行分成多行，发送时生成 PNG 图片）</label>
                <textarea v-model="custom.text" placeholder="输入要生成的彩字…"></textarea>
                <div class="custom-presets">
                  <span class="hint" style="margin: 0">预设：</span>
                  <button class="btn sm" type="button" @click="applyPreset('red')">红底白字</button>
                  <button class="btn sm" type="button" @click="applyPreset('gradient')">渐变彩字</button>
                  <button class="btn sm" type="button" @click="applyPreset('stroke')">描边高亮</button>
                  <button class="btn sm" type="button" @click="applyPreset('poster')">渐变海报</button>
                  <button class="btn sm" type="button" @click="applyPreset('rainbow')">彩虹</button>
                </div>
                <div class="custom-grid">
                  <div>
                    <label for="customSize">字号 <b>{{ custom.size }}</b></label>
                    <input v-model.number="custom.size" type="range" min="24" max="160">
                  </div>
                  <div>
                    <label for="customPad">内边距</label>
                    <input v-model.number="custom.pad" type="range" min="8" max="120">
                  </div>
                  <div>
                    <label for="customRadius">圆角</label>
                    <input v-model.number="custom.radius" type="range" min="0" max="60">
                  </div>
                  <div>
                    <label for="customColor">文字颜色</label>
                    <input v-model="custom.color" type="color">
                  </div>
                  <div>
                    <label for="customColor2">渐变终点色</label>
                    <input v-model="custom.color2" type="color">
                  </div>
                  <div>
                    <label for="customBg">背景颜色</label>
                    <input v-model="custom.bg" type="color">
                  </div>
                  <div>
                    <label for="customBg2">背景渐变终点</label>
                    <input v-model="custom.bg2" type="color">
                  </div>
                  <div>
                    <label for="customStrokeColor">描边颜色</label>
                    <input v-model="custom.strokeColor" type="color">
                  </div>
                </div>
                <div class="custom-toggles">
                  <label><input v-model="custom.bold" type="checkbox"> 粗体</label>
                  <label><input v-model="custom.shadow" type="checkbox"> 阴影</label>
                  <label><input v-model="custom.stroke" type="checkbox"> 描边</label>
                  <label><input v-model="custom.gradient" type="checkbox"> 文字渐变</label>
                  <label><input v-model="custom.rainbow" type="checkbox"> 彩虹文字</label>
                  <label><input v-model="custom.bgGradient" type="checkbox"> 背景渐变</label>
                  <label><input v-model="custom.transparent" type="checkbox"> 透明背景</label>
                </div>
                <div class="custom-preview">
                  <canvas ref="customCanvas"></canvas>
                </div>
                <div class="hint">
                  预览实时更新；发送时按预览生成 PNG 图片，走富媒体（msg_type=7）发出。
                </div>
              </div>

              <div v-show="customMode === 'text'">
                <label for="customMdText">文本内容（官方自定义 Markdown，直接发 msg_type=2）</label>
                <textarea ref="mdTextArea" v-model="mdText" rows="7" placeholder="点下面的语法按钮插入，或直接手写官方 Markdown…"></textarea>
                <div class="custom-md-toolbar">
                  <span class="hint" style="margin: 0">官方语法速插：</span>
                  <button v-for="s in MD_SNIPPETS" :key="s.label" class="btn sm" type="button" :title="s.title" @click="mdInsert(s.snippet)">{{ s.label }}</button>
                </div>
                <div class="custom-md-color">
                  <span class="hint" style="margin: 0">文字颜色（官方 LaTeX 写法）：</span>
                  <input v-model="mdColorHex" type="color" title="选颜色">
                  <button class="btn sm" type="button" @click="insertMdColor">插入彩色文字</button>
                  <button
                    v-for="s in MD_COLORS"
                    :key="s.label"
                    class="btn sm"
                    type="button"
                    :title="s.title"
                    @click="mdInsert(s.snippet)"
                  >{{ s.label }}</button>
                </div>
                <div class="custom-toggles">
                  <label><input v-model="mdMobileSafe" type="checkbox"> 手机兼容（发送时去掉颜色 / LaTeX 特殊效果，避免手机端显示异常）</label>
                </div>
                <!-- eslint-disable-next-line vue/no-v-html：内容已 esc 转义 -->
                <div class="custom-md-preview" v-html="mdPreviewHtml"></div>
                <div class="hint">
                  完整支持官方 Markdown 消息与扩展语法（标题、文字样式、链接、图片、列表、引用、分割线、表格、代码块、任务列表、LaTeX 公式 / 颜色 / 下划线 / 拼音 / 加框、交互文本、@群友）。<b>手机兼容提示</b>：电脑版 QQNT 支持 HTML <code>&lt;font color="red"&gt;</code> 所以能看到红字，手机 QQ 不渲染 HTML 颜色标签；官方推荐用 LaTeX <code>$\textcolor{#E5484D}{\text{红字}}$</code>，但部分手机版本仍可能不显色。需要红字在手机和电脑都稳定显示，请切回「彩字」模式发 PNG。
                </div>
              </div>
            </div>

            <div v-show="canSuggest" class="field">
              <label for="sendSuggest">自动建议（官方 20261218，私聊文本 / Markdown 可用）</label>
              <input v-model="suggest" placeholder="最多 3 条，用逗号分隔，每条不超过 20 字">
              <div class="hint">
                点建议会直接作为用户消息发出；例如「讲个笑话，推荐一部电影」。
              </div>
            </div>
            <button class="btn primary" type="submit">发送</button>
          </form>
        </div>
        <div class="card">
          <h3>接口返回</h3>
          <pre class="mono" style="white-space: pre-wrap; word-break: break-all; color: var(--muted); margin: 0">{{ sendResult }}</pre>
          <div class="hint">
            对应本地接口 POST /send，也可供其他本机程序直接调用。
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
