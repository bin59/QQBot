/**
 * 本机 HTTP 层基准（不连网关 / 数据库，只测静态资源与路由开销）。
 * 用法：npx tsx scripts/bench-http.ts [次数]
 */
import http from 'node:http';
import { LocalHttpServer } from '../src/http';
import { Logger } from '../src/logger';

const ROUNDS = Number(process.argv[2] ?? 200);
const CONCURRENCY = 20;

const logger = new Logger('error');
const bot = { config: { http: { token: '', host: '127.0.0.1', port: 0 } }, mcBridgeHub: null } as any;
const server = new LocalHttpServer(bot, logger);
server.start();

function waitListening(): Promise<number> {
  return new Promise((resolve) => {
    if (server.server.listening) {
      resolve((server.server.address() as any).port);
      return;
    }
    server.server.once('listening', () => resolve((server.server.address() as any).port));
  });
}

function request(port: number, path: string, headers: Record<string, string>, agent: http.Agent): Promise<{
  status: number; bytes: number; ms: number; resHeaders: http.IncomingHttpHeaders;
}> {
  const started = process.hrtime.bigint();
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, headers, agent }, (res) => {
      let bytes = 0;
      res.on('data', (chunk: Buffer) => { bytes += chunk.length; });
      res.on('end', () => {
        const ms = Number(process.hrtime.bigint() - started) / 1e6;
        resolve({ status: res.statusCode ?? 0, bytes, ms, resHeaders: res.headers });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function pct(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx] ?? 0;
}

async function main(): Promise<void> {
  const port = await waitListening();
  const agent = new http.Agent({ keepAlive: true, maxSockets: CONCURRENCY });
  const headers = { 'Accept-Encoding': 'gzip, deflate' };
  const paths = ['/', '/admin.css', '/js/core.js', '/js/records-messages.js', '/bj-portal/portal.js'];

  console.log(`base http://127.0.0.1:${port} rounds=${ROUNDS}`);
  console.log('path'.padEnd(30), 'status', 'wire(KB)', 'CE'.padEnd(6), 'ETag', 'p50(ms)', 'p95(ms)');
  for (const path of paths) {
    const first = await request(port, path, headers, agent);
    const times: number[] = [];
    for (let i = 0; i < ROUNDS; i += 1) times.push((await request(port, path, headers, agent)).ms);
    console.log(
      path.padEnd(30),
      String(first.status).padEnd(6),
      (first.bytes / 1024).toFixed(1).padStart(7),
      String(first.resHeaders['content-encoding'] ?? '-').padEnd(6),
      first.resHeaders.etag ? 'yes' : 'no ',
      pct(times, 0.5).toFixed(2).padStart(7),
      pct(times, 0.95).toFixed(2).padStart(7),
    );
  }

  // 条件请求：带 If-None-Match 再取一次，看是否 304
  const firstPage = await request(port, '/', headers, agent);
  if (firstPage.resHeaders.etag) {
    const revalidate = await request(port, '/', { ...headers, 'If-None-Match': String(firstPage.resHeaders.etag) }, agent);
    console.log(`revalidate / -> ${revalidate.status} (${revalidate.bytes} bytes)`);
  } else {
    console.log('revalidate / -> 无 ETag，无法 304');
  }

  // 并发吞吐
  const started = Date.now();
  let done = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (true) {
      const i = done;
      if (i >= ROUNDS) return;
      done += 1;
      await request(port, '/', headers, agent);
    }
  });
  await Promise.all(workers);
  const elapsed = (Date.now() - started) / 1000;
  console.log(`throughput /: ${(done / elapsed).toFixed(0)} req/s (concurrency ${CONCURRENCY})`);

  agent.destroy();
  server.stop();
}

main().catch((error) => { console.error(error); process.exit(1); });
