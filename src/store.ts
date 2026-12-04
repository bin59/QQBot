import fs from 'node:fs';
import path from 'node:path';
import type { Logger } from './logger';

export interface CheckinRecord {
  name: string;
  last: string;
  streak: number;
  total: number;
  points: number;
}

export interface Countdown {
  id: string;
  name: string;
  target: string;
  owner: string;
  createdAt: string;
}

interface StoreData {
  version: 1;
  checkins: Record<string, CheckinRecord>;
  countdowns: Countdown[];
}

/** 轻量本地 JSON 存储：内存读写 + 防抖落盘 + 原子替换。 */
export class JsonStore {
  private data: StoreData = { version: 1, checkins: {}, countdowns: [] };
  private timer?: NodeJS.Timeout;
  private readonly file: string;
  private readonly log: Logger;

  constructor(file: string, logger: Logger) {
    this.file = path.resolve(process.cwd(), file);
    this.log = logger.child('store');
    this.load();
  }

  get snapshot(): StoreData {
    return this.data;
  }

  update(mutator: (data: StoreData) => void): void {
    mutator(this.data);
    this.scheduleFlush();
  }

  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.data, null, 2), 'utf8');
    try {
      fs.renameSync(temporary, this.file);
    } catch {
      fs.rmSync(this.file, { force: true });
      fs.renameSync(temporary, this.file);
    }
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.file)) return;
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Partial<StoreData>;
      this.data = {
        version: 1,
        checkins: parsed.checkins && typeof parsed.checkins === 'object' ? parsed.checkins : {},
        countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : [],
      };
      this.log.info('本地数据已加载', { checkins: Object.keys(this.data.checkins).length, countdowns: this.data.countdowns.length });
    } catch (error) {
      this.log.warn('数据文件读取失败，已使用空数据', { error: String(error) });
    }
  }

  private scheduleFlush(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 500);
    this.timer.unref();
  }
}
