import type { Config } from '../config';
import type { BotDatabase } from '../db';
import type { Logger } from '../logger';

import { applySettingsPatch } from './patch';
import { SETTINGS_KEY, defaultSettings } from './types';
import type { RuntimeSettings } from './types';

/** 本地时间字符串（库里 DATETIME 也是本地时间，格式保持一致）。 */
function localNow(): string {
  const date = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 参数存储：内存里始终有一份当前生效值，写库只是持久化。 */
export class SettingsStore {
  private current: RuntimeSettings;
  private db?: BotDatabase;
  private log?: Logger;
  private updatedAtText = '';

  constructor(private readonly config: Config) {
    this.current = defaultSettings(config);
  }

  get(): RuntimeSettings {
    return this.current;
  }

  get defaults(): RuntimeSettings {
    return defaultSettings(this.config);
  }

  get updatedAt(): string {
    return this.updatedAtText;
  }

  /** 是否接上了能落库的数据库（空实现只能本次运行生效）。 */
  get persisted(): boolean {
    return this.db?.persistent === true;
  }

  get customized(): boolean {
    return JSON.stringify(this.current) !== JSON.stringify(this.defaults);
  }

  /** 启动时读库；读失败或值非法都退回默认值，不能因为一行脏数据起不来。 */
  async load(db: BotDatabase, logger?: Logger): Promise<void> {
    this.db = db;
    this.log = logger;
    try {
      const row = await db.getSetting(SETTINGS_KEY);
      if (!row?.value) return;
      const parsed: unknown = JSON.parse(row.value);
      const { value, errors } = applySettingsPatch(defaultSettings(this.config), parsed);
      if (errors.length > 0) this.log?.warn('网页参数有非法值，已按默认值处理', { errors });
      this.current = value;
      this.updatedAtText = row.updatedAt;
    } catch (error) {
      this.log?.warn('读取网页参数失败，使用 .env 默认值', { error: String(error) });
    }
  }

  /** 合并式更新：只改传上来的字段，其余保持不变。 */
  async update(
    patch: unknown,
    by = '网页后台',
  ): Promise<{ ok: boolean; errors: string[]; value: RuntimeSettings }> {
    const { value, errors } = applySettingsPatch(this.current, patch);
    if (errors.length > 0) return { ok: false, errors, value: this.current };
    this.current = value;
    await this.persist(by);
    return { ok: true, errors: [], value };
  }

  /** 恢复 .env / 代码里的默认值。 */
  async reset(by = '网页后台'): Promise<RuntimeSettings> {
    this.current = defaultSettings(this.config);
    await this.persist(by);
    return this.current;
  }

  private async persist(by: string): Promise<void> {
    this.updatedAtText = localNow();
    const db = this.db;
    if (!this.persisted || !db) return;
    try {
      const saved = await db.saveSetting(SETTINGS_KEY, JSON.stringify(this.current));
      if (saved) this.updatedAtText = saved;
      this.log?.info('运行参数已更新', {
        by,
        chat: `${this.current.chat.enabled ? '开' : '关'} / ${this.current.chat.nickname} / ${Math.round(this.current.chat.rate * 100)}% / 台词 ${this.current.chat.rules.length} 条`,
        ai: `${this.current.ai.enabled ? '开' : '关'} / ${this.current.ai.model} / 密钥${this.current.ai.apiKey ? '已配' : '未配'}`,
        games: `抽卡 ${this.current.games.gachaCost} 分 × ${this.current.games.gachaDailyLimit} 次，钓鱼 ${this.current.games.fishDailyLimit} 次`,
        repeat: `${this.current.repeat.enabled ? '开' : '关'} / 连续 ${this.current.repeat.repeatCount} 次 / 关键词 ${this.current.repeat.keywords.length} 个 / 禁言 ${this.current.repeat.muteSeconds} 秒`,
        wordcloud: `屏蔽词 ${this.current.wordcloud.blocked.length} 个`,
        serverInfo: `展示群 ${this.current.serverInfo.groups.length ? this.current.serverInfo.groups.length + ' 个' : '全部'}${this.current.serverInfo.mcsmUrl ? ' / MCSM 面板已配置' : ''}`,
        mcBridge: `群服互通 ${this.current.mcBridge.servers.length} 个服务器`,
      });
    } catch (error) {
      this.log?.warn('运行参数写库失败，仅本次运行生效', { error: String(error) });
    }
  }
}



