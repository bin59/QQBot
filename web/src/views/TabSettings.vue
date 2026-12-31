<!-- 参数设置：闲聊 / 大模型 / 小游戏 / 自动禁言 / 词云屏蔽词（改完即时生效，值存 bot_settings） -->
<script setup lang="ts">
import { reactive, ref } from 'vue';
import { api, showAlert } from '@/api/client';
import { fmtSettingTime } from '@/utils/format';
import { uiConfirm } from '@/stores/session';

interface FloodTier { minutes: number; count: number; muteSeconds: number }

interface SettingsPayload {
  chat: {
    enabled: boolean; nickname: string; rate: number; cooldownMs: number;
    userCooldownMs: number; useAi: boolean; systemPrompt: string;
  };
  ai: {
    enabled: boolean; autoReply: boolean; baseUrl: string; model: string;
    maxHistory: number; timeoutMs: number; systemPrompt: string; clearApiKey: boolean;
    apiKey?: string;
  };
  games: { gachaCost: number; gachaDailyLimit: number; fishDailyLimit: number };
  repeat: {
    enabled: boolean; repeatCount: number; keywords: string; muteSeconds: number;
    floodTiers: FloodTier[];
  };
  wordcloud: { blocked: string };
}

interface SettingsResponse {
  settings: {
    chat: { enabled: boolean; nickname: string; rate: number; cooldownMs: number; userCooldownMs: number; useAi: boolean; systemPrompt: string };
    ai: { enabled: boolean; autoReply: boolean; baseUrl: string; model: string; maxHistory: number; timeoutMs: number; systemPrompt: string; apiKeySet?: boolean; apiKeyHint?: string };
    games: { gachaCost: number; gachaDailyLimit: number; fishDailyLimit: number };
    repeat: { enabled: boolean; repeatCount: number; keywords?: string[]; muteSeconds: number; floodTiers?: FloodTier[] };
    wordcloud?: { blocked?: string[] };
  };
  customized?: boolean;
  updatedAt?: string;
  persisted?: boolean;
}

const FLOOD_DEMO: FloodTier[] = [
  { minutes: 3, count: 4, muteSeconds: 60 },
  { minutes: 10, count: 6, muteSeconds: 300 },
];

const form = reactive({
  chatEnabled: '1',
  chatNickname: '',
  chatRate: 5,
  chatCooldown: 5,
  chatUserCooldown: 10,
  chatUseAi: '1',
  chatPrompt: '',
  aiEnabled: '1',
  aiAuto: '1',
  aiBase: '',
  aiModel: '',
  aiHistory: 10,
  aiTimeout: 60,
  aiPrompt: '',
  gachaCost: 10,
  gachaDaily: 3,
  fishDaily: 3,
  repeatEnabled: '1',
  repeatCount: 5,
  muteKeywords: '',
  repeatMute: 300,
  wordcloudBlocked: '',
});

const floodTiers = ref<FloodTier[]>([]);
const aiKey = ref('');
const aiKeyClear = ref(false);
const aiKeyHint = ref('未配置：填一个才能用 AI');
const settingsState = ref('加载中…');
const settingsStateColor = ref('');
const settingsHint = ref('保存后立即生效，不用重启机器人；改过的值写进 MySQL（bot_settings），重启也不会丢。');
const testing = ref(false);

function fill(data: SettingsResponse): void {
  const s = data.settings;
  form.chatEnabled = s.chat.enabled ? '1' : '0';
  form.chatNickname = s.chat.nickname;
  form.chatRate = Math.round(s.chat.rate * 1000) / 10;
  form.chatCooldown = Math.round(s.chat.cooldownMs / 1000);
  form.chatUserCooldown = Math.round(s.chat.userCooldownMs / 1000);
  form.chatUseAi = s.chat.useAi ? '1' : '0';
  form.chatPrompt = s.chat.systemPrompt;
  form.aiEnabled = s.ai.enabled ? '1' : '0';
  form.aiAuto = s.ai.autoReply ? '1' : '0';
  form.aiBase = s.ai.baseUrl;
  form.aiModel = s.ai.model;
  form.aiHistory = s.ai.maxHistory;
  form.aiTimeout = Math.round(s.ai.timeoutMs / 1000);
  form.aiPrompt = s.ai.systemPrompt;
  aiKeyClear.value = false;
  aiKey.value = '';
  aiKeyHint.value = s.ai.apiKeySet
    ? `已保存：${s.ai.apiKeyHint}（留空不修改；密钥不会回显）`
    : '未配置：填一个才能用 AI';
  form.gachaCost = s.games.gachaCost;
  form.gachaDaily = s.games.gachaDailyLimit;
  form.fishDaily = s.games.fishDailyLimit;
  form.repeatEnabled = s.repeat.enabled ? '1' : '0';
  form.repeatCount = s.repeat.repeatCount;
  form.muteKeywords = (s.repeat.keywords || []).join('\n');
  form.repeatMute = s.repeat.muteSeconds;
  floodTiers.value = (s.repeat.floodTiers || []).map((t) => ({ ...t }));
  form.wordcloudBlocked = ((s.wordcloud && s.wordcloud.blocked) || []).join('\n');
  if (data.customized) {
    settingsState.value = `已自定义${data.updatedAt ? ` · ${fmtSettingTime(data.updatedAt)} 修改` : ''}`;
    settingsStateColor.value = 'var(--accent)';
  } else {
    settingsState.value = '当前为 .env 默认值';
    settingsStateColor.value = '';
  }
  settingsHint.value = data.persisted === false
    ? '数据库未启用：改动只在本次运行生效，重启会回到 .env 默认值。'
    : '保存后立即生效，不用重启机器人；改过的值写进 MySQL（bot_settings），重启也不会丢。';
}

async function load(): Promise<void> {
  try { fill(await api<SettingsResponse>('/api/settings')); } catch (error) { showAlert((error as Error).message, 'err'); }
}

function payload(): SettingsPayload {
  const result: SettingsPayload = {
    chat: {
      enabled: form.chatEnabled === '1',
      nickname: form.chatNickname.trim(),
      rate: Math.round(Number(form.chatRate) * 10) / 1000,
      cooldownMs: Math.round(Number(form.chatCooldown) * 1000),
      userCooldownMs: Math.round(Number(form.chatUserCooldown) * 1000),
      useAi: form.chatUseAi === '1',
      systemPrompt: form.chatPrompt.trim(),
    },
    ai: {
      enabled: form.aiEnabled === '1',
      autoReply: form.aiAuto === '1',
      baseUrl: form.aiBase.trim(),
      model: form.aiModel.trim(),
      maxHistory: Number(form.aiHistory),
      timeoutMs: Math.round(Number(form.aiTimeout) * 1000),
      systemPrompt: form.aiPrompt.trim(),
      clearApiKey: aiKeyClear.value,
    },
    games: {
      gachaCost: Number(form.gachaCost),
      gachaDailyLimit: Number(form.gachaDaily),
      fishDailyLimit: Number(form.fishDaily),
    },
    repeat: {
      enabled: form.repeatEnabled === '1',
      repeatCount: Number(form.repeatCount),
      keywords: form.muteKeywords,
      muteSeconds: Number(form.repeatMute),
      floodTiers: floodTiers.value.map((t) => ({ ...t })),
    },
    wordcloud: { blocked: form.wordcloudBlocked },
  };
  const key = aiKey.value.trim();
  if (key) result.ai.apiKey = key;
  return result;
}

async function save(): Promise<SettingsResponse & { updatedAt?: string; persisted?: boolean }> {
  const res = await api<{ settings: SettingsResponse['settings']; updatedAt?: string; persisted?: boolean }>('/api/settings', {
    method: 'POST',
    body: JSON.stringify(payload()),
  });
  fill({ settings: res.settings, customized: true, updatedAt: res.updatedAt, persisted: res.persisted });
  return res as SettingsResponse & { updatedAt?: string; persisted?: boolean };
}

async function onSubmit(): Promise<void> {
  try {
    await save();
    showAlert('参数已保存并生效');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

let savedKeyHint = '';

function toggleAiKeyClear(): void {
  aiKeyClear.value = !aiKeyClear.value;
  aiKey.value = '';
  if (aiKeyClear.value) {
    savedKeyHint = aiKeyHint.value;
    aiKeyHint.value = '保存后 API Key 会被清空，AI 需要重新配置';
  } else {
    aiKeyHint.value = savedKeyHint || aiKeyHint.value;
  }
}

async function testAi(): Promise<void> {
  testing.value = true;
  try {
    await save();
    const test = await api<{ model: string; reply: string }>('/api/settings/ai/test', { method: 'POST' });
    showAlert(`连接成功 · ${test.model} 回复：${test.reply}`);
  } catch (error) {
    showAlert((error as Error).message, 'err');
  } finally {
    testing.value = false;
  }
}

function addFloodTier(): void {
  if (floodTiers.value.length >= 10) { showAlert('最多添加 10 段', 'err'); return; }
  floodTiers.value.push({ minutes: 3, count: 4, muteSeconds: Number(form.repeatMute) || 300 });
}

function loadFloodDemo(): void {
  floodTiers.value = FLOOD_DEMO.map((t) => ({ ...t }));
}

async function removeFloodTier(idx: number): Promise<void> {
  const t = floodTiers.value[idx];
  if (!t) return;
  if (!await uiConfirm(`删除第 ${idx + 1} 段（${t.minutes} 分钟 ${t.count} 条）？`)) return;
  floodTiers.value.splice(idx, 1);
}

async function resetDefaults(): Promise<void> {
  if (!await uiConfirm('恢复成 .env / 代码里的默认值？当前自定义的参数会被覆盖。')) return;
  try {
    const res = await api<{ settings: SettingsResponse['settings']; persisted?: boolean }>('/api/settings/reset', { method: 'POST' });
    fill({ settings: res.settings, customized: false, updatedAt: '', persisted: res.persisted });
    showAlert('已恢复默认值');
  } catch (error) {
    showAlert((error as Error).message, 'err');
  }
}

void load();
</script>

<template>
  <section class="tab">
    <div class="section">
      <div class="btn-row" style="justify-content: space-between">
        <h2 style="margin: 0">玩法与闲聊参数</h2>
        <span class="hint" :style="settingsStateColor ? { color: settingsStateColor } : undefined">{{ settingsState }}</span>
      </div>
      <div class="card">
        <form @submit.prevent="onSubmit">
          <div class="settings-block">
            <h3>群聊闲聊</h3>
            <div class="settings-grid">
              <div class="field">
                <label for="setChatEnabled">接话开关</label>
                <select id="setChatEnabled" v-model="form.chatEnabled">
                  <option value="1">开启</option>
                  <option value="0">关闭</option>
                </select>
              </div>
              <div class="field">
                <label for="setChatNickname">机器人的名字</label>
                <input id="setChatNickname" v-model="form.chatNickname" maxlength="20" placeholder="叫到这个名字就会接话" required>
              </div>
              <div class="field">
                <label for="setChatRate">随机接话概率（%）</label>
                <input id="setChatRate" v-model.number="form.chatRate" type="number" min="0" max="100" step="0.5" required>
              </div>
              <div class="field">
                <label for="setChatCooldown">同群冷却（秒）</label>
                <input id="setChatCooldown" v-model.number="form.chatCooldown" type="number" min="0" max="3600" step="1" required>
              </div>
              <div class="field">
                <label for="setChatUserCooldown">同人冷却（秒）</label>
                <input id="setChatUserCooldown" v-model.number="form.chatUserCooldown" type="number" min="0" max="3600" step="1" required>
              </div>
              <div class="field">
                <label for="setChatUseAi">用大模型回复</label>
                <select id="setChatUseAi" v-model="form.chatUseAi">
                  <option value="1">开启（失败自动退回台词）</option>
                  <option value="0">关闭（只用内置台词）</option>
                </select>
              </div>
            </div>
            <div class="field" style="margin-bottom: 4px">
              <label for="setChatPrompt">闲聊人设提示词</label>
              <textarea id="setChatPrompt" v-model="form.chatPrompt" maxlength="800" style="min-height: 76px" required></textarea>
            </div>
          </div>

          <div class="settings-block" style="margin-top: 14px">
            <h3>大模型接入</h3>
            <div class="settings-grid">
              <div class="field">
                <label for="setAiEnabled">启用 AI</label>
                <select id="setAiEnabled" v-model="form.aiEnabled">
                  <option value="1">开启</option>
                  <option value="0">关闭</option>
                </select>
              </div>
              <div class="field">
                <label for="setAiAuto">自动回复普通消息</label>
                <select id="setAiAuto" v-model="form.aiAuto">
                  <option value="1">开启</option>
                  <option value="0">关闭</option>
                </select>
              </div>
              <div class="field">
                <label for="setAiModel">模型</label>
                <input id="setAiModel" v-model="form.aiModel" maxlength="100" placeholder="deepseek-chat" required>
              </div>
              <div class="field">
                <label for="setAiHistory">上下文轮数</label>
                <input id="setAiHistory" v-model.number="form.aiHistory" type="number" min="0" max="50" step="1" required>
              </div>
              <div class="field">
                <label for="setAiTimeout">超时（秒）</label>
                <input id="setAiTimeout" v-model.number="form.aiTimeout" type="number" min="1" max="120" step="1" required>
              </div>
            </div>
            <div class="field">
              <label for="setAiBase">接口地址（OpenAI 兼容，末尾不用带 /）</label>
              <input id="setAiBase" v-model="form.aiBase" maxlength="300" placeholder="https://api.deepseek.com/v1" required>
            </div>
            <div class="field">
              <label for="setAiKey">API Key</label>
              <div class="input-row">
                <input
                  id="setAiKey"
                  v-model="aiKey"
                  type="password"
                  autocomplete="new-password"
                  maxlength="200"
                  placeholder="留空表示不修改"
                  :disabled="aiKeyClear"
                >
                <button class="btn sm" type="button" @click="toggleAiKeyClear">{{ aiKeyClear ? '取消清除' : '清除已保存的 Key' }}</button>
                <button class="btn sm" type="button" :disabled="testing" @click="testAi">{{ testing ? '测试中…' : '测试连接' }}</button>
              </div>
              <div class="hint">{{ aiKeyHint }}</div>
            </div>
            <div class="field" style="margin-bottom: 4px">
              <label for="setAiPrompt">系统提示词（<span class="mono">/ai</span> 用；闲聊另有自己的人设）</label>
              <textarea id="setAiPrompt" v-model="form.aiPrompt" maxlength="1000" style="min-height: 64px" required></textarea>
            </div>
          </div>

          <div class="settings-block" style="margin-top: 14px">
            <h3>小游戏</h3>
            <div class="settings-grid">
              <div class="field">
                <label for="setGachaCost">抽卡消耗积分</label>
                <input id="setGachaCost" v-model.number="form.gachaCost" type="number" min="0" max="1000" step="1" required>
              </div>
              <div class="field">
                <label for="setGachaDaily">每人每天抽卡次数</label>
                <input id="setGachaDaily" v-model.number="form.gachaDaily" type="number" min="1" max="100" step="1" required>
              </div>
              <div class="field">
                <label for="setFishDaily">每人每天钓鱼次数</label>
                <input id="setFishDaily" v-model.number="form.fishDaily" type="number" min="1" max="100" step="1" required>
              </div>
            </div>
          </div>

          <div class="settings-block" style="margin-top: 14px">
            <h3>自动禁言（重复刷屏 / 触发关键词）</h3>
            <div class="settings-grid">
              <div class="field">
                <label for="setRepeatEnabled">自动禁言</label>
                <select id="setRepeatEnabled" v-model="form.repeatEnabled">
                  <option value="1">开启</option>
                  <option value="0">关闭</option>
                </select>
              </div>
              <div class="field">
                <label for="setRepeatCount">连续重复几次触发</label>
                <input id="setRepeatCount" v-model.number="form.repeatCount" type="number" min="2" max="50" step="1" required>
              </div>
              <div class="field">
                <label for="setRepeatMute">禁言秒数</label>
                <input id="setRepeatMute" v-model.number="form.repeatMute" type="number" min="1" max="2592000" step="1" required>
              </div>
            </div>
            <div class="field">
              <label>分段连续刷屏（同一人在 N 分钟内连发 ≥ M 条 → 禁言）</label>
              <div class="flood-tier-list">
                <div v-if="!floodTiers.length" class="hint">还没有分段规则（只有「连续重复」与「1 分钟频率」生效）</div>
                <div v-for="(tier, idx) in floodTiers" :key="idx" class="flood-tier-row">
                  <span class="hint">第 {{ idx + 1 }} 段</span>
                  <input v-model.number="tier.minutes" type="number" min="1" max="1440" title="时间窗口（分钟）">
                  <span class="hint">分钟内连发</span>
                  <input v-model.number="tier.count" type="number" min="2" max="200" title="条数阈值">
                  <span class="hint">条 → 禁言</span>
                  <input v-model.number="tier.muteSeconds" type="number" min="1" max="2592000" title="禁言秒数">
                  <span class="hint">秒</span>
                  <button class="flood-tier-del" type="button" title="删除这一段" @click="removeFloodTier(idx)">×</button>
                </div>
              </div>
              <div class="btn-row" style="margin-top: 6px">
                <button class="btn sm" type="button" @click="addFloodTier">➕ 添加一段</button>
                <button class="btn sm" type="button" @click="loadFloodDemo">载入示例（4条/3分、6条/10分）</button>
                <span class="hint">可加多段、随时改窗口 / 条数 / 禁言秒数；同时命中多段取窗口最长的一段；全部删掉即关闭分段规则</span>
              </div>
            </div>
            <div class="field">
              <label for="setMuteKeywords">触发关键词（可选，多个）</label>
              <textarea
                id="setMuteKeywords"
                v-model="form.muteKeywords"
                rows="3"
                placeholder="每行一个，也可以用逗号隔开。例如：&#10;广告&#10;加群&#10;刷单"
              ></textarea>
              <div class="hint">
                消息里包含任意一个关键词就按下面的秒数禁言（不分大小写）。留空
                = 不启用关键词禁言；最多 50 个，每个 50
                字以内。命令不会被关键词误伤。
              </div>
            </div>
            <div class="hint">
              同一人连发 N 条完全相同的内容（间隔 30
              秒内）就禁言；关键词命中同理。两者都优先于
              <span class="mono">/防刷</span> 里的 warn / silent
              动作；默认 5 次 / 300 秒（5 分钟），QQ 官方上限 30 天。
            </div>
          </div>

          <div class="settings-block" style="margin-top: 14px">
            <h3>词云屏蔽词</h3>
            <div class="field">
              <label for="setWordcloudBlocked">不参与热词统计的词</label>
              <textarea id="setWordcloudBlocked" v-model="form.wordcloudBlocked" rows="6" placeholder="每行一个，也可以用逗号隔开；数量不限"></textarea>
              <div class="hint">
                屏蔽词与统计出的词相同或互相包含就会被过滤（屏蔽「南瓜」也会挡掉「南瓜生存」这类长词拆出的片段）。默认已过滤常见口水词；这里留空
                =
                一个都不屏蔽。<b>数量和长度都不限</b>，重复的词会自动去重。保存后
                <span class="mono">/词云</span> 立即生效；群里管理员也能用
                <span class="mono">/词云屏蔽 加 词</span> 修改。
              </div>
            </div>
          </div>

          <div class="btn-row" style="margin-top: 4px">
            <button class="btn primary" type="submit">保存并生效</button>
            <button class="btn" type="button" @click="load">重新读取</button>
            <button class="btn danger" type="button" @click="resetDefaults">恢复 .env 默认</button>
          </div>
          <div class="hint">{{ settingsHint }}</div>
        </form>
      </div>
    </div>
  </section>
</template>
