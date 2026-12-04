import type { LogLevel } from './config';

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface LogEntry {
  time: string;
  level: LogLevel;
  scope: string;
  message: string;
  fields?: Record<string, unknown>;
}

function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[depth]';
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (/token|secret|password|authorization|cookie/i.test(key)) {
        output[key] = '***';
      } else {
        output[key] = redact(item, depth + 1);
      }
    }
    return output;
  }
  return value;
}

/** 控制台日志 + 共享环形缓冲，缓冲可供网页管理后台读取。 */
interface SinkHolder {
  fn?: (entry: LogEntry) => void;
}

export class Logger {
  private readonly history: LogEntry[];
  private readonly capacity: number;
  private readonly sinkHolder: SinkHolder;

  constructor(
    private level: LogLevel = 'info',
    history?: LogEntry[],
    capacity = 300,
    sinkHolder?: SinkHolder,
  ) {
    this.history = history ?? [];
    this.capacity = capacity;
    this.sinkHolder = sinkHolder ?? {};
  }

  child(scope: string): Logger {
    const child = new Logger(this.level, this.history, this.capacity, this.sinkHolder);
    child.scope = this.scope ? `${this.scope}:${scope}` : scope;
    return child;
  }

  /** 设置持久化回调，所有子 logger 自动共享。 */
  setSink(fn: (entry: LogEntry) => void): void {
    this.sinkHolder.fn = fn;
  }

  private scope = '';

  setLevel(level: LogLevel): void {
    this.level = level;
  }

  /** 返回日志副本，避免外部改动内部缓冲。 */
  get entries(): LogEntry[] {
    return [...this.history];
  }

  clearHistory(): void {
    this.history.length = 0;
  }

  debug(message: string, fields?: Record<string, unknown>): void {
    this.emit('debug', message, fields);
  }

  info(message: string, fields?: Record<string, unknown>): void {
    this.emit('info', message, fields);
  }

  warn(message: string, fields?: Record<string, unknown>): void {
    this.emit('warn', message, fields);
  }

  error(message: string, fields?: Record<string, unknown>): void {
    this.emit('error', message, fields);
  }

  private emit(level: LogLevel, message: string, fields?: Record<string, unknown>): void {
    if (LEVELS[level] < LEVELS[this.level]) return;
    const time = new Date().toISOString();
    const safeFields = fields && Object.keys(fields).length > 0
      ? (redact(fields) as Record<string, unknown>)
      : undefined;
    let suffix = '';
    if (safeFields) {
      try {
        suffix = ' ' + JSON.stringify(safeFields);
      } catch {
        suffix = ' [fields unavailable]';
      }
    }
    const line = `${time} [${level.toUpperCase()}]${this.scope ? ` [${this.scope}]` : ''} ${message}${suffix}`;

    const entry: LogEntry = { time, level, scope: this.scope, message, fields: safeFields };
    this.history.push(entry);
    if (this.history.length > this.capacity) {
      this.history.splice(0, this.history.length - this.capacity);
    }
    if (this.sinkHolder.fn) {
      try {
        this.sinkHolder.fn(entry);
      } catch {
        // 持久化失败不能影响日志本身
      }
    }

    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
  }
}
