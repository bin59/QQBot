<!--
  通用「输入即搜」选择器：替代旧 data-pick 全局机制（server.ts 的 attachAnyPicker / createMemberPicker）。
  用法：<DataPicker v-model="openid" kind="member" @pick="..." /> 或 kind="player" @pick="自动填 uuid/平台" />
  member 走分页搜索接口（聚焦列全部、滚动/点按钮加载更多、带范围筛选）；
  group / groupcode / player / guild 一次拉列表本地过滤。
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { api, esc } from '@/api/client';

export interface PickItem {
  openid?: string;
  name?: string;
  groupName?: string;
  c2cName?: string;
  groupNames?: string;
  groupList?: string;
  groupOpenid?: string;
  groupCode?: string;
  memberCount?: number;
  displayName?: string;
  platform?: string;
  uuid?: string;
  note?: string;
  gameName?: string;
  guildId?: number;
  guildName?: string;
  ownerName?: string;
  messageCount?: number;
  lastSeen?: string;
  activeGroups?: number;
  groupCount?: number;
}

const props = withDefaults(defineProps<{
  kind: 'member' | 'group' | 'groupcode' | 'player' | 'guild';
  modelValue?: string;
  placeholder?: string;
  /** member 的固定范围（如 'c2c'），与 showScope 二选一 */
  fixedScope?: string;
  /** 显示「全部 / 私聊」范围下拉（member 用） */
  showScope?: boolean;
}>(), {
  modelValue: '',
  placeholder: '',
  fixedScope: '',
  showScope: false,
});

const emit = defineEmits<{
  (e: 'update:modelValue', v: string): void;
  (e: 'pick', item: PickItem): void;
  /** member 选中后把显示名发出去（给 data-pick-name 用） */
  (e: 'name', v: string): void;
  /** player 选中后顺带给 UUID / 平台（给 data-pick-uuid / data-pick-platform 用） */
  (e: 'uuid', v: string): void;
  (e: 'platform', v: string): void;
}>();

const input = ref<HTMLInputElement | null>(null);
const menuEl = ref<HTMLDivElement | null>(null);
const open = ref(false);
const items = ref<PickItem[]>([]);
const total = ref(0);
const active = ref(-1);
const scope = ref('');
const menuStyle = ref<Record<string, string>>({});

let timer = 0;
let seq = 0;
let loading = false;
const PAGE = 20;

const isMember = computed(() => props.kind === 'member');

function memberName(item: PickItem): string {
  return item.name || item.groupName || item.c2cName || '某位群友';
}
function groupLabel(g: PickItem): string {
  return g.displayName || g.name || ('群 ' + String(g.groupOpenid || '').slice(-6));
}

function esc2(v: unknown): string {
  return esc(v == null ? '' : String(v));
}

/** 通用行：名称 + 标签 + 元信息（模板里直接渲染对象） */
const rows = computed(() => items.value.map((item, i) => {
  if (isMember.value) {
    let groups: { name: string; inGroup: boolean }[] = String(item.groupList || '').split('|').filter(Boolean)
      .map((raw: string) => ({ name: raw.slice(1), inGroup: raw.charAt(0) === '+' }));
    if (!groups.length) {
      groups = String(item.groupNames || '').split('|').filter(Boolean).map((name: string) => ({ name, inGroup: true }));
    }
    const left = !Number(item.activeGroups) && Number(item.groupCount) > 0;
    const meta = (item.messageCount ? memberCountText(item.messageCount) : '没发过言')
      + (item.lastSeen ? ' · ' + String(item.lastSeen).slice(5, 16) : '');
    return {
      key: i,
      name: memberName(item),
      left,
      groupTags: groups.slice(0, 2),
      groupMore: groups.length > 2 ? groups.map((g) => g.name + (g.inGroup ? '' : '（已退）')).join(' / ') : '',
      groupExtra: groups.length > 2 ? groups.length - 2 : 0,
      extraTags: [
        ...(item.c2cName ? [{ text: '私聊', cls: 'orange', title: '私聊过' }] : []),
        ...(item.gameName ? [{ text: item.gameName, cls: 'green', title: 'MC 角色' }] : []),
        ...(item.guildId ? [{ text: '已在 ' + (item.guildName || '其它公会'), cls: 'orange', title: '' }] : []),
      ],
      groupTagText: '',
      meta,
    };
  }
  if (props.kind === 'group' || props.kind === 'groupcode') {
    return {
      key: i,
      name: groupLabel(item),
      left: false,
      groupTags: [],
      groupMore: '',
      extraTags: item.groupCode ? [{ text: '群号 ' + item.groupCode, cls: '', title: '' }] : [],
      groupTagText: '',
      meta: (item.memberCount || 0) + ' 人'
        + (props.kind === 'groupcode' ? '' : ' · …' + String(item.groupOpenid || '').slice(-6)),
    };
  }
  if (props.kind === 'player') {
    return {
      key: i,
      name: item.name || '',
      left: false,
      groupTags: [],
      groupMore: '',
      extraTags: [{ text: item.platform === 'bedrock' ? '基岩' : 'Java', cls: item.platform === 'bedrock' ? 'orange' : 'green', title: '' }],
      groupTagText: '',
      meta: [item.note, item.uuid ? String(item.uuid).slice(0, 8) : ''].filter(Boolean).join(' · '),
    };
  }
  // guild
  return {
    key: i,
    name: item.name || '',
    left: false,
    groupTags: [],
    groupMore: '',
    extraTags: [],
    groupTagText: '',
    meta: (item.memberCount || 0) + ' 人' + (item.ownerName ? ' · 会长 ' + item.ownerName : ''),
  };
}));

function memberCountText(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' 条';
}

function scopeQuery(): string {
  const value = props.showScope ? scope.value : props.fixedScope;
  if (value === 'c2c') return '&scene=c2c';
  if (value === 'left') return '&status=left';
  if (value === 'all') return '&status=all';
  if (value.startsWith('group:')) return '&group=' + encodeURIComponent(value.slice(6));
  return '&status=active';
}

async function fetchMemberPage(reset: boolean): Promise<void> {
  if (loading) return;
  const mine = ++seq;
  const offset = reset ? 0 : items.value.length;
  loading = true;
  try {
    const data = await api<{ members?: PickItem[]; total?: number }>(
      '/api/members/search?limit=' + PAGE + '&offset=' + offset
      + '&q=' + encodeURIComponent(input.value?.value.trim() || '') + scopeQuery());
    if (mine !== seq) return;
    const list = data.members || [];
    items.value = reset ? list : items.value.concat(list);
    total.value = Number(data.total);
    if (!isFinite(total.value) || total.value < items.value.length) total.value = items.value.length;
    active.value = items.value.length ? (reset ? 0 : active.value) : -1;
  } catch (error) {
    if (mine !== seq) return;
    items.value = [];
    total.value = 0;
    active.value = -1;
    window.console?.warn?.('member picker:', (error as Error).message);
  } finally {
    if (mine === seq) loading = false;
  }
}

async function fetchSimple(): Promise<void> {
  const mine = ++seq;
  const kw = (input.value?.value.trim() || '').toLowerCase();
  let list: PickItem[] = [];
  try {
    if (props.kind === 'group' || props.kind === 'groupcode') {
      const data = await api<{ groups?: PickItem[] }>('/api/groups');
      list = (data.groups || []).filter((g) => {
        if (props.kind === 'groupcode' && !g.groupCode) return false;
        if (!kw) return true;
        return (groupLabel(g) + ' ' + (g.groupOpenid || '') + ' ' + (g.groupCode || '')).toLowerCase().includes(kw);
      });
    } else if (props.kind === 'guild') {
      const data = await api<{ guilds?: PickItem[] }>('/api/guilds?limit=200');
      list = (data.guilds || []).filter((g) => {
        if (!kw) return true;
        return (String(g.name || '') + ' ' + String(g.ownerName || '')).toLowerCase().includes(kw);
      });
    } else if (props.kind === 'player') {
      const seen = new Set<string>();
      const push = (name: string, platform: string, uuid: string, note: string) => {
        const key = String(name).toLowerCase();
        if (!name || seen.has(key)) return;
        seen.add(key);
        list.push({ name, platform: platform || 'java', uuid: uuid || '', note: note || '' });
      };
      try {
        const bd = await api<{ bindings?: PickItem[] }>('/api/mc/bindings?limit=500');
        (bd.bindings || []).forEach((b) => push(b.playerName, b.platform, b.uuid, b.memberName ? '已绑定 ' + b.memberName : '已绑定'));
      } catch { /* 读不到绑定表也能手填 */ }
      if (kw) {
        try {
          const found = await api<{ rows?: PickItem[] }>('/api/server/psearch?q=' + encodeURIComponent(kw));
          (found.rows || []).forEach((p) => push(p.name, p.platform, p.uuid, p.nickname ? '昵称 ' + p.nickname : 'Plan 玩家'));
        } catch { /* Plan 没开就只列本地绑定过的玩家 */ }
      }
      list = list.filter((r) => !kw || (r.name || '').toLowerCase().includes(kw)).slice(0, 40);
    }
  } catch (error) {
    if (mine !== seq) return;
    items.value = [];
    total.value = 0;
    active.value = -1;
    window.console?.warn?.('picker:', (error as Error).message);
    return;
  }
  if (mine !== seq) return;
  items.value = list;
  total.value = list.length;
  active.value = list.length ? 0 : -1;
}

function load(): void {
  if (isMember.value) void fetchMemberPage(true);
  else void fetchSimple();
}

function onMore(): void {
  void fetchMemberPage(false);
}

function onMenuScroll(): void {
  if (!isMember.value || !menuEl.value) return;
  if (loading || items.value.length >= total.value) return;
  const el = menuEl.value;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) onMore();
}

function place(): void {
  const el = input.value;
  const menu = menuEl.value;
  if (!el || !menu) return;
  const rect = el.getBoundingClientRect();
  const width = Math.min(Math.max(rect.width, 300), window.innerWidth - 16);
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
  const height = Math.min(menu.scrollHeight || 240, 340);
  let top = rect.bottom + 4;
  if (top + height > window.innerHeight - 8 && rect.top > height + 12) top = rect.top - height - 4;
  menuStyle.value = {
    position: 'fixed', zIndex: '9999', left: left + 'px', top: Math.max(8, top) + 'px', width: width + 'px',
  };
}

async function show(): Promise<void> {
  open.value = true;
  await nextTick();
  place();
  load();
}

function hide(): void {
  open.value = false;
  items.value = [];
  total.value = 0;
  active.value = -1;
}

function onInput(): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(show, 160);
}

function onScopeChange(): void {
  items.value = [];
  total.value = 0;
  active.value = -1;
  load();
  input.value?.focus();
}

function pick(item: PickItem | undefined): void {
  if (!item) return;
  hide();
  if (isMember.value) {
    emit('update:modelValue', item.openid || '');
    emit('name', memberName(item));
  } else if (props.kind === 'group') {
    emit('update:modelValue', item.groupOpenid || '');
  } else if (props.kind === 'groupcode') {
    emit('update:modelValue', item.groupCode || '');
  } else if (props.kind === 'player') {
    emit('update:modelValue', item.name || '');
    if (item.uuid) emit('uuid', item.uuid);
    if (item.platform) emit('platform', item.platform);
  } else {
    emit('update:modelValue', item.name || '');
  }
  emit('pick', item);
}

function onKeydown(event: KeyboardEvent): void {
  if (!open.value) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!items.value.length) return;
    event.preventDefault();
    active.value = (active.value + (event.key === 'ArrowDown' ? 1 : -1) + items.value.length) % items.value.length;
    void nextTick(() => {
      menuEl.value?.querySelector('.picker-opt.active')?.scrollIntoView({ block: 'nearest' });
    });
    return;
  }
  if (event.key === 'Enter') {
    if (isMember.value && active.value < 0 && items.value.length) active.value = 0;
    if (active.value >= 0) {
      event.preventDefault();
      pick(items.value[active.value]);
    }
    return;
  }
  if (event.key === 'Escape') {
    hide();
    input.value?.blur();
  }
}

function onDocMousedown(event: MouseEvent): void {
  if (!open.value) return;
  const t = event.target as Node;
  if (menuEl.value?.contains(t) || input.value === t) return;
  hide();
}

function onDocScroll(event: Event): void {
  const target = event.target as HTMLElement | null;
  if (target && target.classList && target.classList.contains('picker-menu')) return;
  if (open.value) hide();
}

function onResize(): void {
  if (open.value) place();
}

document.addEventListener('mousedown', onDocMousedown, true);
document.addEventListener('scroll', onDocScroll, true);
window.addEventListener('resize', onResize);
onBeforeUnmount(() => {
  window.clearTimeout(timer);
  document.removeEventListener('mousedown', onDocMousedown, true);
  document.removeEventListener('scroll', onDocScroll, true);
  window.removeEventListener('resize', onResize);
});

defineExpose({ focus: () => input.value?.focus() });
</script>

<style scoped>
.member-picker { display: flex; gap: 8px; align-items: center; }
.member-picker input { flex: 1 1 auto; min-width: 0; }
.picker-scope { flex: 0 0 auto; width: auto; min-width: 132px; }
</style>

<template>
  <div class="member-picker">
    <input
      ref="input"
      :value="modelValue"
      autocomplete="off"
      :placeholder="placeholder || '输入即搜，↑↓ 选，回车确认，也能手填'"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value); onInput()"
      @focus="show"
      @keydown="onKeydown"
    />
    <select
      v-if="showScope"
      class="picker-scope"
      title="按群 / 私聊筛选候选人"
      :value="scope"
      @change="scope = ($event.target as HTMLSelectElement).value; onScopeChange()"
    >
      <option value="">全部群聊与私聊</option>
      <option value="c2c">只看私聊</option>
    </select>
    <Teleport to="body">
      <div
        v-if="open"
        ref="menuEl"
        class="picker-menu pf-float"
        :style="menuStyle"
        @scroll="onMenuScroll"
      >
        <template v-if="items.length">
          <div class="picker-head">
            <span>{{ isMember ? `匹配 ${total} 位群友` : `找到 ${items.length} 项` }}</span>
            <span>{{ isMember ? `已显示 ${items.length}` : '↑↓ 选 · 回车确认 · 也能手填' }}</span>
          </div>
          <button
            v-for="(row, i) in rows"
            :key="row.key"
            type="button"
            class="picker-opt"
            :class="{ active: i === active }"
            @mousedown.prevent="pick(items[i])"
          >
            <span class="picker-name">{{ esc2(row.name) }}</span>
            <span v-if="row.left" class="tag ghost">已退群</span>
            <span v-for="(g, gi) in row.groupTags" :key="'g' + gi" class="tag" :class="g.inGroup ? 'green' : 'ghost'" :title="g.name + (g.inGroup ? '' : ' · 已退群')">{{ esc2(g.name) }}</span>
            <span v-if="row.groupExtra" class="tag" :title="row.groupMore">+{{ row.groupExtra }}</span>
            <span v-for="(t, ti) in row.extraTags" :key="'t' + ti" class="tag" :class="t.cls" :title="t.title">{{ esc2(t.text) }}</span>
            <span class="picker-meta">{{ esc2(row.meta) }}</span>
          </button>
          <button v-if="isMember && total > items.length" type="button" class="picker-more" @mousedown.prevent="onMore">
            加载更多（还有 {{ total - items.length }} 位）
          </button>
        </template>
        <div v-else class="picker-empty">
          {{ isMember
            ? ((input && input.value.trim()) ? '这个范围里没搜到匹配的群友' : '本地还没有群友档案：先在群里聊两句，或去「群友档案」点同步群成员')
            : '没找到匹配的，直接手填也可以' }}
        </div>
      </div>
    </Teleport>
  </div>
</template>
