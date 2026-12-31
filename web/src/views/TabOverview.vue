<!-- 概览：运行状态统计卡 + 快捷操作 + 官方群资料与公告 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api, showAlert } from '@/api/client';
import { formatDuration } from '@/utils/format';
import { loadOverview, status } from '@/stores/status';
import { fetchGroupsWithNames, groupLabel, groups } from '@/stores/groups';
import { switchTab } from '@/stores/tabs';

// ---- 官方群资料与公告 ----
const PERM_LABELS: Record<string, string> = { remove_member: '移出成员', recall_others_message: '撤回他人消息', at_all_members: '@全部成员' };
const SCOPE_LABELS: Record<string, string> = { all: '全部消息', only_mention: '仅 @机器人 消息', mention_and_context: '@机器人 消息及上下文' };

function ovShort(v: string): string {
  const x = String(v || '');
  return x ? x.slice(0, 8) + '…' : '接口未返回';
}

function ovPerm(list: { permission?: string; group_authorized?: boolean; enabled?: boolean }[] | undefined): string {
  if (!Array.isArray(list) || !list.length) return '无权限快照';
  return list.map((p) => {
    const ok = p.group_authorized === undefined ? p.enabled : p.group_authorized;
    return (PERM_LABELS[p.permission || ''] || p.permission || '未知')
      + (ok === undefined ? '' : ok ? '（已授权）' : '（未授权）');
  }).join('、');
}

const ovGroupPick = ref('');
const ovGroupOut = ref('选个群再点上面的按钮。');

async function loadGroups(): Promise<void> {
  await fetchGroupsWithNames();
}

async function showGroupState(): Promise<void> {
  const g = ovGroupPick.value;
  if (!g) { showAlert('先在下拉里选个群', 'err'); return; }
  ovGroupOut.value = '查询中…';
  try {
    const data = await api<{ info?: Record<string, any>; state?: Record<string, any> }>(
      `/api/groups/state?groupOpenid=${encodeURIComponent(g)}`);
    const info = data.info || {};
    const state = data.state || {};
    const lines = [
      `群名：${info.group_name || info.name || '接口未返回'}`,
      `群主：${info.owner_openid ? ovShort(info.owner_openid) : '接口未返回'}${info.owner_union_openid ? `（union ${ovShort(info.owner_union_openid)}）` : ''}`,
    ];
    if (info.union_group_openid) lines.push(`群统一标识：${ovShort(info.union_group_openid)}`);
    if (state.admin_permissions !== undefined) lines.push(`管理员权限：${ovPerm(state.admin_permissions)}`);
    if (state.allow_proactive_msg !== undefined) lines.push(`主动消息：${state.allow_proactive_msg ? '允许' : '关闭'}`);
    if (state.recv_msg_setting !== undefined) lines.push(`接收范围：${SCOPE_LABELS[state.recv_msg_setting] || state.recv_msg_setting}`);
    ovGroupOut.value = lines.join('\n');
  } catch (error) {
    ovGroupOut.value = `失败：${(error as Error).message}`;
  }
}

async function showGroupAnnounces(): Promise<void> {
  const g = ovGroupPick.value;
  if (!g) { showAlert('先在下拉里选个群', 'err'); return; }
  ovGroupOut.value = '查询中…';
  try {
    const data = await api<{ announces?: Record<string, any>[]; nextCursor?: string }>(
      `/api/groups/announces?groupOpenid=${encodeURIComponent(g)}&limit=20`);
    const list = data.announces || [];
    if (!list.length) { ovGroupOut.value = '本群没有公告或入群须知'; return; }
    const lines = list.map((a, i) => {
      const kind = a.type === 'instruction' ? '入群须知' : '公告';
      return `${i + 1}. [${kind}]${a.pinned ? ' [置顶]' : ''} ${String(a.content || '').replace(/\s+/g, ' ')}`
        + `${a.type === 'instruction' ? '' : ` · ${Number(a.read_count || 0)} 人已读`}\n`
        + `   ${a.publisher_name || ''} · ${String(a.publish_time || '').replace('T', ' ').slice(0, 16)}`;
    });
    if (data.nextCursor) lines.push('还有更多（接口支持游标分页）');
    ovGroupOut.value = lines.join('\n');
  } catch (error) {
    ovGroupOut.value = `失败：${(error as Error).message}`;
  }
}

function refresh(): void {
  void loadOverview();
  showAlert('已刷新');
}

onMounted(loadGroups);
</script>

<template>
  <section class="tab active">
    <div class="grid">
      <div class="card">
        <h3>连接状态</h3>
        <div class="stat" :style="{ color: status.connected ? 'var(--accent)' : 'var(--red)' }">{{ status.connected ? '在线' : '离线' }}</div>
        <div class="hint">WebSocket 网关</div>
      </div>
      <div class="card">
        <h3>运行时长</h3>
        <div class="stat">{{ formatDuration(status.uptimeMs) }}</div>
        <div class="hint">本次启动至今</div>
      </div>
      <div class="card">
        <h3>收到事件</h3>
        <div class="stat">{{ status.eventCount }}</div>
        <div class="hint">含心跳之外的所有事件</div>
      </div>
      <div class="card">
        <h3>可用命令</h3>
        <div class="stat">{{ status.commandCount }}</div>
        <div class="hint">内置 + 热门 + 插件</div>
      </div>
      <div class="card">
        <h3>签到人数</h3>
        <div class="stat">{{ status.checkinCount }}</div>
        <div class="hint">MySQL 数据表</div>
      </div>
      <div class="card">
        <h3>倒计时</h3>
        <div class="stat">{{ status.countdownCount }}</div>
        <div class="hint">MySQL 数据表</div>
      </div>
      <div class="card">
        <h3>入库消息</h3>
        <div class="stat">{{ status.messageCount }}</div>
        <div class="hint">MySQL 消息表</div>
      </div>
      <div class="card">
        <h3>群友档案</h3>
        <div class="stat">{{ status.memberCount }}</div>
        <div class="hint">MySQL 成员表</div>
      </div>
      <div class="card">
        <h3>入库日志</h3>
        <div class="stat">{{ status.logCount }}</div>
        <div class="hint">MySQL 日志表</div>
      </div>
      <div class="card">
        <h3>MC 绑定</h3>
        <div class="stat">{{ status.mcBindingCount }}</div>
        <div class="hint">Java + 基岩角色</div>
      </div>
    </div>

    <div class="section" style="margin-top: 18px">
      <h2>快捷操作</h2>
      <div class="btn-row">
        <button class="btn primary" @click="switchTab('send')">发送一条消息</button>
        <button class="btn" @click="switchTab('logs')">查看运行日志</button>
        <button class="btn" @click="refresh">立即刷新</button>
        <button class="btn" @click="switchTab('settings')">查看配置</button>
      </div>
      <div class="hint" style="margin-top: 10px">
        页面每 10 秒自动刷新概览；打开「运行日志」时每 3 秒刷新日志。
      </div>
    </div>

    <div class="section" style="margin-top: 18px">
      <div class="card">
        <div class="btn-row" style="justify-content: space-between">
          <h3 style="margin: 0">官方群资料与公告</h3>
          <div class="btn-row">
            <select v-model="ovGroupPick" style="max-width: 220px">
              <option value="">选择群…</option>
              <option v-for="g in groups.list" :key="g.groupOpenid" :value="g.groupOpenid" :title="groupLabel(g)">
                {{ groupLabel(g) }}
              </option>
            </select>
            <button class="btn sm" @click="showGroupState">群状态</button>
            <button class="btn sm" @click="showGroupAnnounces">群公告</button>
          </div>
        </div>
        <pre class="mono" style="white-space: pre-wrap; word-break: break-all; color: var(--muted); margin: 10px 0 0">{{ ovGroupOut }}</pre>
        <div class="hint">
          官方 20261211 新增：群公告列表（公告 + 入群须知）、群主
          openid、统一标识与机器人管理员权限。群公告接口需平台白名单（11253）。
        </div>
      </div>
    </div>
  </section>
</template>
