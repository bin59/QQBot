import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';

/** 读取全部前端源码（web/src 下 .vue / .ts），key 为仓库相对路径（正斜杠）。 */
export function vueSources(root = process.cwd()): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!entry.name.endsWith('.vue') && !entry.name.endsWith('.ts')) continue;
      out.set(
        path.relative(root, full).replace(/\\/g, '/'),
        fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n'),
      );
    }
  };
  walk(path.join(root, 'web/src'));
  return out;
}

/**
 * 测试用：等 `server.start()` 真正监听上再返回端口。
 * 原来固定 sleep 150ms，机器一忙就偶发 `fetch failed`，这里改成轮询端口直到就绪。
 */
export async function waitPort(
  server: unknown,
  timeoutMs = 3000,
): Promise<number> {
  const internal = (server as { server: { address: () => AddressInfo | string | null } }).server;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const address = internal.address();
    if (address && typeof address === 'object' && address.port) return address.port;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('测试服务器启动超时（端口一直没监听上）');
}
