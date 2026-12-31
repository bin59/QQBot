<!-- 图库：图片 / 视频 / 语音 / 文件统一管理（上传 / 外链 / 官方素材 / 历史资源导入） -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api, showAlert, uiConfirm, uiPrompt } from '@/api/client';
import { mediaSignUrl } from '@/utils/media';
import { galThumbOf, type GalThumb } from '@/utils/message';

// ---- 数据结构 ----
interface GalRow {
  id: number;
  kind?: string;
  mediaType?: string;
  mediaLabel?: string;
  name?: string;
  path?: string;
  url?: string;
  previewUrl?: string;
  width?: number;
  height?: number;
  useCount?: number;
  lastUsedAt?: string;
  sizeText?: string;
  oversized?: boolean;
  enabled?: boolean;
  isOfficial?: boolean;
  isLink?: boolean;
  linkExpired?: boolean;
  expiresAt?: string;
  warning?: string;
  isLocal?: boolean;
  [key: string]: unknown;
}

interface Retention { maxRows?: number; maxDays?: number }
interface AutoPrune { enabled?: boolean; intervalMin?: number; lastAt?: string; lastDeleted?: number }

const state = reactive({
  images: [] as GalRow[],
  total: 0,
  hasMore: false,
  offset: 0,
  filter: '',
  typeFilter: '',
  mediaCounts: {} as Record<string, number>,
  stats: {} as Record<string, number>,
  mediaBase: '',
  compressLimit: '500KB',
  ffmpeg: true,
  totalBytes: '',
  oversized: 0,
  mediaRetention: {} as Retention,
  mediaAutoPrune: {} as AutoPrune,
  uploading: false,
});

const picked = reactive<Record<string, boolean>>({});
const uploadHint = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const matFileInput = ref<HTMLInputElement | null>(null);

const kind = ref('both');
const urlInput = ref('');

// ---- 保留策略 / 媒体基址表单 ----
const retForm = reactive({ maxRows: 5000, maxDays: 7, auto: true, intervalMin: 30 });
const retHint = ref('');
const baseInput = ref('');
const baseHint = ref('本地上传的图存相对路径，发消息时拼上这个基址；QQ 平台会自己去下载，所以必须是外网能打开的 https 地址。官方素材走 qqbot-media:// 不受此限制。');

// ---- 加载 ----
async function loadGallery(append = false): Promise<void> {
  try {
    const offset = append ? state.offset : 0;
    const suffix = `${state.filter ? `?kind=${encodeURIComponent(state.filter)}&` : '?'}limit=200&offset=${offset}`;
    const data = await api<{
      images?: GalRow[]; total?: number; hasMore?: boolean; mediaCounts?: Record<string, number>;
      stats?: Record<string, number>; mediaBase?: string; compressLimitText?: string;
      ffmpeg?: boolean; totalBytesText?: string; oversizedCount?: number;
      mediaRetention?: Retention; mediaAutoPrune?: AutoPrune;
    }>(`/api/greeting/list${suffix}`);
    const page = data.images || [];
    state.offset = offset + page.length;
    state.total = Number(data.total) || 0;
    state.hasMore = Boolean(data.hasMore);
    state.images = append ? state.images.concat(page) : page;
    state.mediaCounts = data.mediaCounts || {};
    state.stats = data.stats || {};
    state.mediaBase = data.mediaBase || '';
    state.compressLimit = data.compressLimitText || '500KB';
    state.ffmpeg = data.ffmpeg !== false;
    state.totalBytes = data.totalBytesText || '';
    state.oversized = data.oversizedCount || 0;
    if (data.mediaRetention) state.mediaRetention = data.mediaRetention;
    if (data.mediaAutoPrune) state.mediaAutoPrune = data.mediaAutoPrune;
    fillDerived();
  } catch (error) {
    showAlert(`图库加载失败：${(error as Error).message}`, 'err');
  }
}

function fillDerived(): void {
  const ret = state.mediaRetention || {};
  const autoRet = state.mediaAutoPrune || {};
  retForm.maxRows = ret.maxRows || 5000;
  retForm.maxDays = ret.maxDays === undefined ? 7 : ret.maxDays;
  retForm.auto = autoRet.enabled !== false;
  retForm.intervalMin = autoRet.intervalMin || 30;
  const last = autoRet.lastAt
    ? `上次自动清除：${String(autoRet.lastAt).slice(5, 16)}，清掉 ${autoRet.lastDeleted || 0} 条。`
    : '还没自动清除过。';
  retHint.value = '只清还没缓存到磁盘的外链登记（消息里的 QQ 附件链接等），缓存到磁盘的图、本地上传的文件一律不动；链接本身已过期（约 2 小时后打不开）的会直接清掉，其余按保留条数 / 天数清。'
    + `${last} 想立刻清一次就点「🧹 清理过期链接」。`;
  baseInput.value = state.mediaBase || '';
  if (state.mediaBase) {
    baseHint.value = `当前：${state.mediaBase}　本地上传的图会拼成 ${state.mediaBase}/greetings/xxx.webp；换了域名或反代只改这里。`;
  } else {
    baseHint.value = '⚠ 还没配基址：本地上传的图发不出去（QQ 拉不到 127.0.0.1）。如果后台是从公网域名打开的，点「用当前地址」即可；外链图不受影响。';
  }
}

// ---- 统计展示 ----
const statTotal = computed(() => state.stats.total || 0);
const statEnabled = computed(() => `启用 ${state.stats.enabled || 0} 个`);
const statMedia = computed(() => {
  const mc = state.mediaCounts;
  return `图片 ${mc.image || 0} · 视频 ${mc.video || 0} · 语音 ${mc.audio || 0} · 文件 ${mc.file || 0}`;
});
const statKind = computed(() => `${state.stats.both || 0} / ${state.stats.morning || 0} / ${state.stats.night || 0}`);
const statUsed = computed(() => String(state.stats.used || 0));
const statRound = computed(() => (!state.stats.total
  ? '还没有图，传几张就自动配图'
  : (Number(state.stats.used) >= Number(state.stats.total) ? '一轮走完，接着从头轮' : '轮转中，最少使用优先')));
const toolHint = computed(() => (state.ffmpeg
  ? `超过 ${state.compressLimit} 的图上传时自动压；老图点右边「压缩大图」补一刀`
  : '⚠ 本机没找到 ffmpeg，大图压不了（装好 ffmpeg 或配 FFMPEG_PATH 后自动生效）'));

const visibleRows = computed(() => (state.typeFilter
  ? state.images.filter((row) => String(row.mediaType || 'image') === state.typeFilter)
  : state.images));

const pickedIds = computed(() => Object.keys(picked).filter((k) => picked[k]).map(Number).filter((n) => n > 0));
const pickedCount = computed(() => pickedIds.value.length);
const allPicked = computed({
  get: () => visibleRows.value.length > 0 && visibleRows.value.every((row) => picked[String(row.id)]),
  set: (checked: boolean) => {
    visibleRows.value.forEach((row) => {
      const id = String(row.id);
      if (checked) picked[id] = true; else delete picked[id];
    });
  },
});

const showMoreBar = computed(() => state.hasMore || state.offset > 200);
const moreHint = computed(() => {
  const ret = state.mediaRetention || {};
  const autoRet = state.mediaAutoPrune || {};
  const policy = `自动登记的媒体链接：最多 ${ret.maxRows || 5000} 条`
    + `${(ret.maxDays || 0) > 0 ? `，保留 ${ret.maxDays} 天` : '，不限天数'}`
    + ` · 自动清除${autoRet.enabled === false ? '：关' : `：每 ${autoRet.intervalMin || 30} 分钟检查`}`;
  return `已显示 ${state.images.length} / ${state.total} 条 · ${policy}`;
});

// ---- 卡片展示 ----
function thumb(row: GalRow): GalThumb {
  return galThumbOf(row);
}
function kindLabel(row: GalRow): string {
  return row.kind === 'morning' ? '早安' : row.kind === 'night' ? '晚安' : row.kind === 'media' ? '媒体库' : '通用';
}
function mtLabel(row: GalRow): string {
  const mt = String(row.mediaType || 'image');
  return row.mediaLabel || (mt === 'video' ? '视频' : mt === 'audio' ? '语音' : mt === 'file' ? '文件' : '图片');
}
function dimsText(row: GalRow): string {
  const mt = String(row.mediaType || 'image');
  if (mt === 'image') return row.width && row.height ? `${row.width} × ${row.height}` : '尺寸未知（按 16:9 兜底）';
  return `${mtLabel(row)}${row.name ? ` · ${String(row.name).slice(-24)}` : ''}${row.width && row.height ? ` · ${row.width}×${row.height}` : ''}`;
}
function usedText(row: GalRow): string {
  return row.useCount ? `已用 ${row.useCount} 次` : '还没用过';
}
function bigText(row: GalRow): string {
  const mt = String(row.mediaType || 'image');
  if (row.oversized && mt === 'image') return `⚠ ${row.sizeText || ''} 偏大`;
  return row.sizeText ? ` · ${row.sizeText}` : '';
}
function expiryText(row: GalRow): string {
  if (row.isOfficial) return '📦 官方素材 · 滑动 90 天，每次引用顺延';
  if (!row.isLink) return '';
  if (!row.expiresAt) return '链接型（未缓存到磁盘）';
  return row.linkExpired ? '链接已过期 · 未缓存' : `有效期至 ${String(row.expiresAt).slice(5, 16)} · 未缓存`;
}
function viewUrl(row: GalRow): string {
  return mediaSignUrl('/api/greeting/view', { id: row.id });
}
function downloadUrl(row: GalRow): string {
  return mediaSignUrl('/api/greeting/download', { id: row.id });
}

// ---- 单卡操作 ----
async function toggleEnable(row: GalRow): Promise<void> {
  try {
    await api('/api/greeting/enable', { method: 'POST', body: JSON.stringify({ id: row.id, enabled: !row.enabled }) });
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function copyRef(row: GalRow): Promise<void> {
  const ref = row.path || row.url || '';
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(ref)
      .then(() => showAlert('已复制官方素材引用'))
      .catch(() => void uiPrompt('复制这条官方素材引用', ref));
  } else void uiPrompt('复制这条官方素材引用', ref);
}

async function removeOne(row: GalRow): Promise<void> {
  if (!await uiConfirm('删除这张图？本地上传的会连文件一起删掉。')) return;
  try {
    await api('/api/greeting/delete', { method: 'POST', body: JSON.stringify({ id: row.id }) });
    showAlert('已删除');
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function changeKind(row: GalRow, value: string): Promise<void> {
  try {
    await api('/api/greeting/kind', { method: 'POST', body: JSON.stringify({ id: row.id, kind: value }) });
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---- 批量缓存 / 删除 ----
let caching = false;
async function cacheRows(ids: number[]): Promise<void> {
  if (!ids.length) { showAlert('先勾选要缓存的条目'); return; }
  if (caching) return;
  caching = true;
  try {
    const data = await api<{ cached?: number; skipped?: number; failed?: { id: number; error: string }[] }>('/api/greeting/cache', {
      method: 'POST',
      body: JSON.stringify({ ids: ids.slice(0, 200) }),
    });
    const failed = data.failed || [];
    const failText = failed.slice(0, 3).map((f) => `#${f.id} ${f.error}`).join('；');
    showAlert(`已缓存 ${data.cached || 0} 个到磁盘`
      + `${data.skipped ? `（跳过 ${data.skipped} 个已在本地的）` : ''}`
      + `${failed.length ? `；失败 ${failed.length} 个：${failText}` : ''}`, failed.length ? 'err' : 'ok');
    ids.forEach((id) => { delete picked[String(id)]; });
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  caching = false;
}

async function deletePicked(): Promise<void> {
  if (!pickedIds.value.length) { showAlert('先勾选要删除的条目'); return; }
  if (!await uiConfirm(`删除选中的 ${pickedIds.value.length} 条图库条目？\n本地上传的会连磁盘文件一起删掉，删掉后无法恢复；外链只删图库登记。\n确定删除吗？`)) return;
  try {
    const data = await api<{ deleted?: number; failed?: unknown[] }>('/api/greeting/delete-batch', {
      method: 'POST',
      body: JSON.stringify({ ids: pickedIds.value }),
    });
    pickedIds.value.forEach((id) => { delete picked[String(id)]; });
    showAlert(`已删除 ${data.deleted || 0} 条${data.failed && data.failed.length ? `，失败 ${data.failed.length} 条` : ''}`,
      data.failed && data.failed.length ? 'err' : 'ok');
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---- 上传 / 外链 ----
function readFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').replace(/^data:[^;]+;base64,/, ''));
    reader.onerror = () => reject(new Error(`读不了这个文件：${file.name}`));
    reader.readAsDataURL(file);
  });
}

function mediaTypeOfFile(file: File): string {
  const t = String(file.type || '');
  if (t.indexOf('image/') === 0) return 'image';
  if (t.indexOf('video/') === 0) return 'video';
  if (t.indexOf('audio/') === 0) return 'audio';
  const n = String(file.name || '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|avif)$/.test(n)) return 'image';
  if (/\.(mp4|mov|m4v|webm|mkv|avi)$/.test(n)) return 'video';
  if (/\.(mp3|wav|ogg|m4a|aac|flac|amr)$/.test(n)) return 'audio';
  return 'file';
}

async function uploadFiles(files: FileList | null): Promise<void> {
  if (state.uploading) return;
  const list = Array.from(files || []);
  if (!list.length) return;
  state.uploading = true;
  const uploadKind = kind.value || 'both';
  let doneCount = 0;
  let shrinkCount = 0;
  let savedBytes = 0;
  const failures: string[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const file = list[i];
    const mediaType = mediaTypeOfFile(file);
    uploadHint.value = `上传中 ${i + 1}/${list.length}：${file.name}（${Math.max(1, Math.round(file.size / 1024))}KB）`;
    try {
      const cap = mediaType === 'image' ? 8 : 32;
      if (file.size > cap * 1024 * 1024) throw new Error(`超过 ${cap}MB`);
      const base64 = await readFileBase64(file);
      const data = await api<{ compressed?: boolean; savedBytes?: number }>('/api/greeting/upload', {
        method: 'POST',
        body: JSON.stringify({ kind: uploadKind, data: base64, fileName: file.name, mediaType }),
      });
      if (data && data.compressed) {
        shrinkCount += 1;
        savedBytes += Number(data.savedBytes) || 0;
      }
      doneCount += 1;
    } catch (error) {
      failures.push(`${file.name}（${(error as Error).message}）`);
    }
  }
  state.uploading = false;
  const tail = shrinkCount ? `，其中 ${shrinkCount} 张压过（省 ${Math.max(1, Math.round(savedBytes / 1024))}KB）` : '';
  uploadHint.value = failures.length
    ? `成功 ${doneCount} 个${tail}，失败：${failures.join('、')}`
    : `已上传 ${doneCount} 个${tail} · 图片自动读宽高、超 500KB 自动压`;
  if (fileInput.value) fileInput.value.value = '';
  void loadGallery();
}

async function addUrl(): Promise<void> {
  const url = urlInput.value.trim();
  if (!/^https?:\/\//i.test(url) && !/^qqbot-media:\/\/image\/v1\//i.test(url)) {
    showAlert('外链要用 http:// 或 https:// 开头，或填官方 qqbot-media:// 引用', 'err');
    return;
  }
  try {
    const data = await api<{ stored?: string; compressed?: boolean; image?: { sizeText?: string }; note?: string }>('/api/greeting/add', {
      method: 'POST',
      body: JSON.stringify({ url, kind: kind.value || 'both' }),
    });
    urlInput.value = '';
    const extra = data.compressed ? `，已压到 ${data.image && data.image.sizeText ? data.image.sizeText : '500KB 内'}` : '';
    showAlert(`${data.stored === 'local' ? '已下载并转存到图库' : '已加入图库'}${extra}${data.note ? `（${data.note}）` : ''}`);
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---- 工具操作 ----
async function compress(): Promise<void> {
  const tip = state.oversized
    ? `有 ${state.oversized} 张超过 ${state.compressLimit}，现在压到 ${state.compressLimit} 以内？\n转 webp / 动图缩宽度，尺寸和用途都不变。`
    : `目前没有超过 ${state.compressLimit} 的图，还是全部重新检查一遍？`;
  if (!await uiConfirm(tip)) return;
  try {
    const data = await api<{ report?: { compressed?: number; checked?: number; skipped?: number; savedText?: string; limitText?: string } }>('/api/greeting/compress', { method: 'POST', body: JSON.stringify({}) });
    const r = (data && data.report) || {};
    if (!r.compressed) showAlert(`没有需要压的：检查 ${r.checked || 0} 张，都在 ${r.limitText || state.compressLimit} 以内`);
    else showAlert(`压好 ${r.compressed} 张，省了 ${r.savedText || '0B'}（检查 ${r.checked || 0} 张，跳过 ${r.skipped || 0}）`);
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function resetUsage(): Promise<void> {
  if (!await uiConfirm('把所有图的用量归零？下次从第一张重新轮，不影响图片本身。')) return;
  try {
    const data = await api<{ affected?: number }>('/api/greeting/reset', { method: 'POST', body: JSON.stringify({}) });
    showAlert(`已清零 ${data.affected || 0} 张`);
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function prune(): Promise<void> {
  if (!await uiConfirm('按当前保留策略清理过期媒体链接？\n链接本身已过期（约 2 小时后打不开）的记录会直接清掉，再清超过保留条数 / 天数的；只删外链记录，不动已缓存到磁盘的文件。')) return;
  try {
    const data = await api<{ deleted?: number; expired?: number; remaining?: number }>('/api/greeting/cleanup', { method: 'POST', body: '{}' });
    showAlert(`已清理 ${data.deleted || 0} 条过期媒体链接`
      + `${(data.expired || 0) > 0 ? `（其中链接已过期 ${data.expired} 条）` : ''}`
      + `，剩余 ${data.remaining || 0} 条`);
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function saveRetention(): Promise<void> {
  const maxRows = Math.trunc(Number(retForm.maxRows));
  const maxDays = Math.trunc(Number(retForm.maxDays));
  const intervalMin = Math.trunc(Number(retForm.intervalMin));
  const enabled = !!retForm.auto;
  if (!isFinite(maxRows) || maxRows < 100 || maxRows > 50000) { showAlert('保留条数要在 100 ~ 50000 之间', 'err'); return; }
  if (!isFinite(maxDays) || maxDays < 0 || maxDays > 365) { showAlert('保留天数要在 0 ~ 365 之间（0 = 不限天数）', 'err'); return; }
  if (!isFinite(intervalMin) || intervalMin < 5 || intervalMin > 1440) { showAlert('检查间隔要在 5 ~ 1440 分钟之间', 'err'); return; }
  if (enabled && !await uiConfirm(`保存后自动清除会按新策略（最多 ${maxRows} 条 / 保留 ${maxDays} 天，每 ${intervalMin} 分钟检查）删除还没缓存到磁盘的外链登记（链接已过期的会直接清掉），删掉的内容无法恢复。\n已缓存到磁盘的图和本地文件不受影响，确定保存吗？`)) return;
  try {
    const data = await api<{ mediaRetention?: Retention; mediaAutoPrune?: AutoPrune }>('/api/greeting/retention', {
      method: 'POST',
      body: JSON.stringify({ maxRows, maxDays, enabled, intervalMin }),
    });
    if (data.mediaRetention) state.mediaRetention = data.mediaRetention;
    if (data.mediaAutoPrune) state.mediaAutoPrune = data.mediaAutoPrune;
    showAlert(`保留策略已保存：最多 ${data.mediaRetention ? data.mediaRetention.maxRows : maxRows} 条 / 保留 ${data.mediaRetention ? data.mediaRetention.maxDays : maxDays} 天，${enabled ? `每 ${data.mediaAutoPrune ? data.mediaAutoPrune.intervalMin : intervalMin} 分钟自动清除` : '自动清除已关闭'}`);
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function fillBaseFromOrigin(): void {
  const origin = location.origin;
  if (/^https?:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0)/.test(origin)) {
    showAlert('当前是本地地址，QQ 访问不到。请用公网域名打开后台再点，或手动填反代地址。', 'err');
  }
  baseInput.value = origin;
}

async function saveBase(): Promise<void> {
  try {
    const data = await api<{ mediaBase?: string }>('/api/greeting/base', { method: 'POST', body: JSON.stringify({ base: baseInput.value.trim() }) });
    showAlert(data.mediaBase ? `已保存：${data.mediaBase}` : '已清空媒体基址');
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

// ---- 历史资源 ----
interface HistItem {
  url: string;
  local?: string;
  scene?: string;
  groupName?: string;
  groupOpenid?: string;
  authorName?: string;
  receivedAt?: string;
  width?: number;
  height?: number;
  filename?: string;
  mediaType?: string;
  mediaTypeLabel?: string;
  expiresAt?: string;
  imported?: boolean;
  inGallery?: boolean;
  importing?: boolean;
}

const galHist = ref<HistItem[]>([]);
const galHistBusy = ref(false);
const galHistStatus = ref('');
const galHistKind = ref('both');
const galHistHint = ref('扫描收过的图片 / 视频 / 语音 / 文件链接；导入只记链接，之后可缓存到磁盘');

function histFrom(item: HistItem): string {
  return item.scene === 'c2c' ? '私聊' : (item.groupName || `群 ${String(item.groupOpenid || '').slice(-6)}`);
}

function histExpiry(item: HistItem): string {
  if (!item.expiresAt) return '';
  const expMs = Date.parse(String(item.expiresAt).replace(' ', 'T'));
  const gone = isFinite(expMs) && expMs < Date.now();
  return gone ? '链接已过期' : `有效期至 ${String(item.expiresAt).slice(5, 16)}`;
}

function histThumb(item: HistItem): GalThumb {
  return galThumbOf({ url: item.local || item.url, mediaType: item.mediaType, name: item.filename });
}

const histPending = computed(() => galHist.value.filter((x) => !x.imported && !x.inGallery).length);

async function scanHistory(): Promise<void> {
  galHistStatus.value = '';
  try {
    const data = await api<{ items?: HistItem[] }>('/api/greeting/history?limit=60');
    galHist.value = data.items || [];
    galHistHint.value = '消息里收到过的媒体（图片 / 视频 / 语音 / 文件，按 url 去重，新的在前）';
  } catch (error) {
    showAlert(`扫描失败：${(error as Error).message}`, 'err');
  }
}

async function importHistoryItem(item: HistItem): Promise<void> {
  if (!item || item.importing || item.imported || item.inGallery) return;
  item.importing = true;
  try {
    const data = await api<{ note?: string }>('/api/greeting/add', {
      method: 'POST',
      body: JSON.stringify({ url: item.url, kind: galHistKind.value || 'media', from: 'history', mediaType: item.mediaType || '', name: item.filename || '', expiresAt: item.expiresAt || '' }),
    });
    item.imported = true;
    showAlert(`已加入图库（只记链接）${data.note ? `：${data.note}` : ''}\n要留到本地的话，在图库列表里勾选后点「缓存到磁盘」。`);
    void loadGallery();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
  item.importing = false;
}

async function importHistoryAll(): Promise<void> {
  const targets = galHist.value.filter((x) => !x.imported && !x.inGallery);
  if (!targets.length) return;
  if (!await uiConfirm(`把这 ${targets.length} 个媒体导入图库？\n图片会下载转存（单张最大 8MB），视频 / 语音 / 文件只记链接，稍等一下…`)) return;
  galHistBusy.value = true;
  let ok = 0;
  let fail = 0;
  for (let k = 0; k < targets.length; k += 1) {
    galHistStatus.value = `导入中 ${k + 1} / ${targets.length}…`;
    const item = targets[k];
    try {
      await api('/api/greeting/add', {
        method: 'POST',
        body: JSON.stringify({ url: item.url, kind: galHistKind.value || 'media', from: 'history', mediaType: item.mediaType || '', name: item.filename || '', expiresAt: item.expiresAt || '' }),
      });
      item.imported = true;
      ok += 1;
    } catch {
      fail += 1;
    }
  }
  galHistBusy.value = false;
  galHistStatus.value = '';
  showAlert(`导入完成：成功 ${ok} 个${fail ? `，失败 ${fail} 个` : ''}`);
  void loadGallery();
}

// ---- 官方素材管理 ----
interface MatItem {
  imageId: string;
  fileName?: string;
  url?: string;
  previewUrl?: string;
  markdown?: string;
  inGallery?: boolean;
}

const matState = reactive({ items: [] as MatItem[], total: 0, maxCount: 100, loading: false, uploading: false });
const matHint = ref('');

async function matList(): Promise<void> {
  if (matState.loading) return;
  matState.loading = true;
  matHint.value = '拉取中…';
  try {
    const data = await api<{ images?: MatItem[]; total?: number; maxCount?: number }>('/api/greeting/official-list');
    matState.items = data.images || [];
    matState.total = Number(data.total) || 0;
    matState.maxCount = Number(data.maxCount) || 100;
    matHint.value = '拉取成功（临时预览链接 10 分钟内有效，不落库）';
  } catch (error) {
    matHint.value = '';
    showAlert((error as Error).message, 'err');
  }
  matState.loading = false;
}

async function matImport(ids: string[] | 'all'): Promise<void> {
  try {
    const data = await api<{ added?: number; skipped?: number }>('/api/greeting/official-import', {
      method: 'POST',
      body: JSON.stringify(ids === 'all' ? { all: true, kind: kind.value || 'both' } : { imageIds: ids, kind: kind.value || 'both' }),
    });
    showAlert(`导入完成：新增 ${data.added || 0} 张，跳过 ${data.skipped || 0} 张（已在图库）`);
    void loadGallery();
    void matList();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

async function matUpload(files: FileList | null): Promise<void> {
  const list = Array.from(files || []);
  if (!list.length || matState.uploading) return;
  matState.uploading = true;
  const uploadKind = kind.value || 'both';
  let okCount = 0;
  const fails: string[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const file = list[i];
    matHint.value = `上传中 ${i + 1}/${list.length}：${file.name}`;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('超过 10MB');
      const base64 = await readFileBase64(file);
      const data = await api<{ markdown?: string }>('/api/greeting/official-upload', {
        method: 'POST',
        body: JSON.stringify({ kind: uploadKind, fileName: file.name, contentType: file.type, data: base64 }),
      });
      okCount += 1;
      if (data.markdown) copyText(data.markdown, '已复制 Markdown 引用');
    } catch (error) {
      fails.push(`${file.name}（${(error as Error).message}）`);
    }
  }
  matState.uploading = false;
  if (matFileInput.value) matFileInput.value.value = '';
  matHint.value = fails.length
    ? `成功 ${okCount} 张，失败：${fails.join('、')}`
    : `成功上传 ${okCount} 张到官方素材，已自动加入图库`;
  if (fails.length) showAlert(matHint.value, 'err');
  void loadGallery();
  void matList();
}

async function matDelete(item: MatItem): Promise<void> {
  if (!await uiConfirm(`删除官方素材「${item.fileName || item.imageId}」？将释放平台配额，图库里的对应条目也会一并删除。`)) return;
  try {
    await api('/api/greeting/official-delete', { method: 'POST', body: JSON.stringify({ imageId: item.imageId, url: item.url }) });
    showAlert('已删除官方素材');
    void loadGallery();
    void matList();
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

function copyText(text: string, okMsg: string): void {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => showAlert(okMsg))
      .catch(() => void uiPrompt('复制这条 Markdown 引用', text));
  } else void uiPrompt('复制这条 Markdown 引用', text);
}

onMounted(() => void loadGallery());
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="gal-hero">
        <div class="crest">🖼</div>
        <div class="grow">
          <h2>图库</h2>
          <p class="hint">图片 / 视频 / 语音 / 文件都能存，消息附件自动登记；支持本地上传、外链和官方 <code>qqbot-media://</code> 素材。图片当早晚安配图池，每发一次换一张。</p>
          <details class="gal-doc"><summary>详细说明</summary>
            <p class="hint">本地上传落盘并自动等比缩放（宽 ≤ 600、高 ≤ 800，超 500KB 转 webp 压缩）；视频 / 语音 / 文件原样保存。外链只记链接，勾选后可点「缓存到磁盘」。官方素材由 QQ 平台托管，无需公网基址，发送时自动转存。</p>
          </details>
        </div>
        <button class="btn sm" @click="loadGallery()">↻ 刷新</button>
      </div>

      <div class="grid gal-stats">
        <div class="card"><h3>媒体总数</h3><div class="stat">{{ statTotal }}</div><div class="hint">{{ statEnabled }}</div><div class="hint">{{ statMedia }}</div></div>
        <div class="card"><h3>通用 / 早安 / 晚安</h3><div class="stat">{{ statKind }}</div><div class="hint">通用 = 早晚都能用</div></div>
        <div class="card"><h3>已用过</h3><div class="stat">{{ statUsed }}</div><div class="hint">{{ statRound }}</div></div>
        <div class="card"><h3>占用空间</h3><div class="stat">{{ state.totalBytes || '0B' }}</div><div class="hint">{{ state.oversized ? `有 ${state.oversized} 张超 ${state.compressLimit}，建议压一下` : `都在 ${state.compressLimit} 以内` }}</div></div>
      </div>

      <div class="card gal-card-panel">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">📦 官方素材管理 · <code>qqbot-media://</code><span class="hint" style="margin-left: 6px">{{ matState.total ? `有效 ${matState.total} / ${matState.maxCount} 张` : '' }}</span></h3>
          <div class="btn-row">
            <button class="btn sm primary" @click="matFileInput?.click()">⬆ 上传图片到官方素材</button>
            <input ref="matFileInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden @change="matUpload($event.target.files)">
            <button class="btn sm" @click="matList">🔄 拉取素材列表</button>
            <button class="btn sm" :disabled="!matState.items.length" @click="matImport('all')">导入到图库</button>
            <span class="hint" style="margin: 0">{{ matHint }}</span>
          </div>
        </div>
        <details class="gal-doc">
          <summary>使用流程与限制（QQ 官方 20261021）</summary>
          <ol class="gal-steps">
            <li><code>POST /v2/media-images/prepare</code> 申请上传，获得预签名 URL</li>
            <li><code>PUT &lt;presigned_url&gt;</code> 使用返回的预签名 URL 直传图片二进制</li>
            <li><code>POST /v2/media-images/complete</code> 完成上传，获得图片引用与 <code>image_id</code></li>
            <li>在 Markdown 中引用：<code>![说明 #宽px #高px](qqbot-media://image/v1/&lt;token&gt;)</code></li>
          </ol>
          <p class="hint">开发者可将 Markdown 消息所需的图片预先上传到平台，获得 <code>qqbot-media://</code> 引用后写入 Markdown 消息，无需依赖网络资源；图片在有效期内可反复引用，发送时由平台自动转存。单张 ≤ 10MB · png / jpeg / gif / webp（扩展名与 Content-Type 须一致）· 单机器人最多 100 张（删除可释放）· 滑动过期：最后一次被消息引用起 90 天内未使用才失效，预签名 URL 以 prepare 的 <code>expires_in</code> 为准。</p>
        </details>
        <div class="gal-mat-list">
          <div v-if="!matState.items.length" class="hint">官方平台还没有素材，点「⬆ 上传图片到官方素材」传一张，或点「🔄 拉取素材列表」查看已有图片。</div>
          <template v-else>
            <div v-for="item in matState.items" :key="item.imageId" class="gal-mat-row">
              <img v-if="item.previewUrl" :src="item.previewUrl" alt="" loading="lazy" referrerpolicy="no-referrer">
              <span v-else class="gal-media-ico" style="font-size: 18px">📦</span>
              <div class="grow">
                <b>{{ item.fileName || '未命名' }}</b>
                <span class="hint" style="margin: 0">{{ item.imageId }}</span>
                <span v-if="item.inGallery" class="tag green">已在图库</span>
                <br>
                <span class="gal-link" :title="item.url">{{ item.url }}</span>
              </div>
              <button class="btn sm" @click="copyText(item.markdown || `![${item.fileName || '图片'}](${item.url})`, '已复制 Markdown 引用')">复制引用</button>
              <button v-if="!item.inGallery" class="btn sm primary" @click="matImport([item.imageId])">导入图库</button>
              <button class="btn sm danger" @click="matDelete(item)">删除</button>
            </div>
          </template>
        </div>
      </div>

      <div class="card gal-card-panel">
        <div class="gal-line">
          <select v-model="kind" title="这张图给谁用">
            <option value="both">通用（早晚都用）</option>
            <option value="morning">只早安</option>
            <option value="night">只晚安</option>
            <option value="media">媒体库（消息附件）</option>
          </select>
          <label class="btn sm primary">⬆ 上传本地媒体（图片 / 视频 / 语音 / 文件）
            <input ref="fileInput" type="file" multiple hidden @change="uploadFiles($event.target.files)">
          </label>
          <input v-model="urlInput" placeholder="或填外链 https://… / 官方 qqbot-media://…" style="min-width: 220px">
          <button class="btn sm" @click="addUrl">加外链</button>
          <span class="hint" style="margin: 0">{{ uploadHint }}</span>
        </div>
      </div>

      <details class="card gal-card-panel gal-opt">
        <summary>高级设置 · 过期链接自动清除 / 媒体基址</summary>
        <div class="gal-line" style="margin-top: 8px">
          <label class="hint" style="margin: 0">最多 <input v-model.number="retForm.maxRows" type="number" min="100" max="50000" step="100" style="width: 88px"> 条</label>
          <label class="hint" style="margin: 0">保留 <input v-model.number="retForm.maxDays" type="number" min="0" max="365" style="width: 68px"> 天（0 = 不限）</label>
          <label class="kick-check" style="margin: 0"><input v-model="retForm.auto" type="checkbox"> 自动清除</label>
          <label class="hint" style="margin: 0">每 <input v-model.number="retForm.intervalMin" type="number" min="5" max="1440" style="width: 68px"> 分钟检查</label>
          <button class="btn sm primary" @click="saveRetention">保存策略</button>
        </div>
        <p class="hint">{{ retHint }}</p>
        <div class="gal-line">
          <input v-model="baseInput" placeholder="https://bot.example.com">
          <button class="btn sm" title="把当前浏览器地址的 origin 填进去" @click="fillBaseFromOrigin">用当前地址</button>
          <button class="btn sm primary" @click="saveBase">保存</button>
        </div>
        <p class="hint">{{ baseHint }}</p>
      </details>

      <div class="act-toolbar">
        <select v-model="state.typeFilter" title="按媒体类型筛选">
          <option value="">全部类型</option>
          <option value="image">图片</option>
          <option value="video">视频</option>
          <option value="audio">语音</option>
          <option value="file">文件</option>
        </select>
        <select v-model="state.filter" title="按用途筛选" @change="loadGallery()">
          <option value="">全部用途</option>
          <option value="both">通用</option>
          <option value="morning">早安</option>
          <option value="night">晚安</option>
          <option value="media">媒体库（消息附件）</option>
        </select>
        <span class="hint grow">{{ toolHint }}</span>
        <label class="kick-check" style="margin: 0" title="全选 / 取消当前列表"><input v-model="allPicked" type="checkbox"> 全选</label>
        <span class="hint">已选 {{ pickedCount }}</span>
        <button class="btn sm primary" title="把勾选的链接型条目下载缓存到磁盘（图片会压缩；视频/语音/文件原样保存）" @click="cacheRows(pickedIds)">⬇ 缓存到磁盘（选中）</button>
        <button class="btn sm" style="color: var(--red)" title="删除勾选的图库条目（本地上传的会连文件一起删掉，需确认）" @click="deletePicked">🗑 删除（选中）</button>
        <button class="btn sm" title="把超过 500KB 的图压到 500KB 以内（转 webp，动图缩宽度）" @click="compress">🗜 压缩大图</button>
        <button class="btn sm" title="清理过期媒体链接：链接已过期的直接清，再按保留策略清（只删外链记录，不动本地文件）" @click="prune">🧹 清理过期链接</button>
        <button class="btn sm" title="把所有图的用量归零，下次从第一张重新轮" @click="resetUsage">用量清零</button>
      </div>

      <div class="gal-grid">
        <div v-if="!visibleRows.length" class="guild-empty">
          {{ state.images.length ? '这个类型下还没有媒体，换一个筛选看看。' : '图库还是空的。上面选好用途，拖几张图片 / 视频 / 语音 / 文件上来就完事。' }}
        </div>
        <div
          v-for="row in visibleRows"
          v-else
          :key="row.id"
          class="gal-card"
          :class="{ off: !row.enabled, picked: picked[String(row.id)] }"
        >
          <div class="gal-shot">
            <img v-if="thumb(row).type === 'image' && thumb(row).src" :src="thumb(row).src" alt="" loading="lazy" referrerpolicy="no-referrer">
            <video v-else-if="thumb(row).type === 'video' && thumb(row).src" :src="thumb(row).src" muted preload="metadata" playsinline></video>
            <span v-else class="gal-media-ico">{{ thumb(row).icon }}<em>{{ thumb(row).label }}</em></span>
            <label class="gal-pick-box" title="勾选后可批量缓存到磁盘或删除">
              <input v-model="picked[String(row.id)]" type="checkbox" class="gal-pick">
            </label>
            <span class="gal-badge" :class="{ gone: !row.enabled }">
              {{ `${row.isOfficial ? '📦 官方 · ' : ''}${mtLabel(row) !== '图片' ? `${mtLabel(row)} · ` : ''}${kindLabel(row)}${!row.enabled ? ' · 已停用' : ''}` }}
            </span>
          </div>
          <div class="gal-meta">
            <b>{{ dimsText(row) }}</b>{{ bigText(row) }}<br>
            {{ usedText(row) }}
            <br><span v-if="expiryText(row)" class="gal-exp" :class="{ expired: row.linkExpired }" :title="row.isLink ? '按 QQ 附件链接常见 2 小时有效期估算' : undefined">{{ expiryText(row) }}</span>
            <br v-if="row.lastUsedAt">最近：{{ row.lastUsedAt ? row.lastUsedAt.slice(5, 16) : '' }}
            <br v-if="row.warning">⚠ {{ row.warning }}
            <br v-if="row.isLink"><span class="gal-link" :title="row.path">{{ String(row.path || '').slice(0, 60) }}</span>
          </div>
          <div class="gal-acts">
            <select :value="row.kind || 'both'" title="换用途" @change="changeKind(row, ($event.target as HTMLSelectElement).value)">
              <option value="both">通用</option>
              <option value="morning">早安</option>
              <option value="night">晚安</option>
              <option value="media">媒体库</option>
            </select>
            <a v-if="!row.isOfficial" class="btn sm" :href="viewUrl(row)" target="_blank" rel="noopener noreferrer" title="新窗口打开查看（10 分钟短时签名，视频直接播放）">查看</a>
            <a v-if="!row.isOfficial" class="btn sm" :href="downloadUrl(row)" target="_blank" rel="noopener noreferrer" title="下载到本地（文件名带正确后缀，10 分钟有效）">⬇ 下载</a>
            <button v-if="row.isOfficial" class="btn sm" title="复制 qqbot-media:// 引用，可直接写进 Markdown 消息" @click="copyRef(row)">复制引用</button>
            <button v-if="row.isLink && !row.isOfficial" class="btn sm" title="下载到磁盘并压到 500KB 内（视频/语音/文件原样存）" @click="cacheRows([row.id])">缓存到磁盘</button>
            <button class="btn sm" @click="toggleEnable(row)">{{ row.enabled ? '停用' : '启用' }}</button>
            <button class="btn sm danger" @click="removeOne(row)">删除</button>
          </div>
        </div>
      </div>
      <div v-show="showMoreBar" class="act-toolbar" style="margin-top: 6px">
        <span class="hint grow">{{ moreHint }}</span>
        <button class="btn sm" @click="loadGallery(true)">加载更多</button>
      </div>

      <div class="card gal-card-panel" style="margin-top: 8px">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">历史资源（消息记录里的媒体）<span class="hint" style="margin-left: 6px">{{ galHistHint }}</span></h3>
          <div class="btn-row">
            <button class="btn sm" @click="scanHistory">🔍 扫描消息里的媒体</button>
            <select v-model="galHistKind" title="导入后的用途" style="width: auto">
              <option value="both">通用（早晚都用）</option>
              <option value="morning">只早安</option>
              <option value="night">只晚安</option>
              <option value="media">媒体库</option>
            </select>
            <button class="btn sm primary" :disabled="histPending === 0 || galHistBusy" @click="importHistoryAll">全部导入图库（仅链接）</button>
            <span class="hint">{{ galHistStatus }}</span>
          </div>
        </div>
        <div class="gal-grid" style="margin-top: 8px">
          <div v-if="!galHist.length" class="guild-empty">没扫到媒体：消息记录里暂时没有附件（或改完后还没收到带附件的新消息）。</div>
          <div v-for="(item, idx) in galHist" v-else :key="idx" class="gal-card" :class="{ off: item.imported || item.inGallery }">
            <div class="gal-shot">
              <img v-if="histThumb(item).type === 'image' && histThumb(item).src" :src="histThumb(item).src" alt="" loading="lazy" referrerpolicy="no-referrer">
              <video v-else-if="histThumb(item).type === 'video' && histThumb(item).src" :src="histThumb(item).src" muted preload="metadata" playsinline></video>
              <span v-else class="gal-media-ico">{{ histThumb(item).icon }}<em>{{ histThumb(item).label }}</em></span>
            </div>
            <div class="gal-meta">
              <span v-if="item.imported" class="tag green">已导入</span>
              <span v-else-if="item.inGallery" class="tag">已在图库</span>
              <span class="tag">{{ item.mediaTypeLabel || (item.mediaType === 'video' ? '视频' : item.mediaType === 'audio' ? '语音' : item.mediaType === 'file' ? '文件' : '图片') }}</span>
              {{ histFrom(item) }} · {{ item.authorName || '未知群友' }}{{ item.width && item.height ? ` · ${item.width}×${item.height}` : '' }}
              <br>{{ String(item.receivedAt || '').slice(5, 16) }}
              <span v-if="histExpiry(item)" class="gal-exp" :class="{ expired: item.expiresAt ? Date.parse(String(item.expiresAt).replace(' ', 'T')) < Date.now() : false }" title="按 QQ 附件链接常见 2 小时有效期估算">{{ histExpiry(item) }}</span>
            </div>
            <div class="gal-acts">
              <button
                class="btn sm primary"
                :disabled="item.imported || item.inGallery || item.importing"
                @click="importHistoryItem(item)"
              >{{ item.importing ? '导入中…' : item.imported ? '已导入' : item.inGallery ? '已在图库' : '导入（仅链接）' }}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
