import type { AddressInfo } from 'node:net';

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
