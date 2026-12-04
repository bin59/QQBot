import fs from 'node:fs';
import path from 'node:path';
import type { LogEntry } from './logger';

function localDay(iso: string): string {
  const date = new Date(iso);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}`;
}

function localStamp(iso: string): string {
  const date = new Date(iso);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const pad = (value: number, size = 2): string => String(value).padStart(size, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())} ` +
    `${pad(safe.getHours())}:${pad(safe.getMinutes())}:${pad(safe.getSeconds())}.${pad(safe.getMilliseconds(), 3)}`;
}

/**
 * 运行日志文件存档：按天切分，写到 <dir>/qqbot-YYYY-MM-DD.log，追加不覆盖。
 * 与数据库日志互不影响，存储出问题也不会影响控制台输出。
 */
export function createFileLogSink(dir: string): (entry: LogEntry) => void {
  const target = path.resolve(process.cwd(), dir);
  fs.mkdirSync(target, { recursive: true });
  let day = '';
  let stream: fs.WriteStream | null = null;

  const open = (nextDay: string): fs.WriteStream => {
    const file = path.join(target, `qqbot-${nextDay}.log`);
    const next = fs.createWriteStream(file, { flags: 'a', encoding: 'utf8' });
    next.on('error', () => {
      // 磁盘满/权限问题不能让日志本身崩掉
    });
    return next;
  };

  return (entry: LogEntry): void => {
    const nextDay = localDay(entry.time);
    if (!stream || nextDay !== day) {
      stream?.end();
      day = nextDay;
      stream = open(nextDay);
    }
    let suffix = '';
    if (entry.fields && Object.keys(entry.fields).length > 0) {
      try {
        suffix = ' ' + JSON.stringify(entry.fields);
      } catch {
        suffix = ' [fields unavailable]';
      }
    }
    const scope = entry.scope ? ` [${entry.scope}]` : '';
    stream.write(`${localStamp(entry.time)} [${entry.level.toUpperCase()}]${scope} ${entry.message}${suffix}\n`);
  };
}
