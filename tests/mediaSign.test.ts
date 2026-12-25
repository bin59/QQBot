import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHmac } from 'node:crypto';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { QQBot } from '../src/bot';
import { NullDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { signMediaUrl, mediaSignature, verifyMediaSignature, MEDIA_SIGN_TTL_SECONDS, MEDIA_SIGN_MAX_TTL_SECONDS } from '../src/http/sign';
import { waitPort } from './support';

const TOKEN = 'media-sign-token';

test('短时签名链接：合法通过，过期 / 篡改 / 换路径 / 旧 ?token= 一律拒绝', () => {
  const now = 1798200000;
  const url = signMediaUrl('/api/greeting/view', { id: 7 }, TOKEN, MEDIA_SIGN_TTL_SECONDS, now);
  const parsed = new URL(url, 'http://localhost');
  assert.ok(verifyMediaSignature(parsed.pathname, parsed.searchParams, TOKEN, now));
  assert.equal(parsed.searchParams.get('token'), null, 'URL 里不含长期 Token');
  assert.equal(parsed.searchParams.get('exp'), String(now + MEDIA_SIGN_TTL_SECONDS));

  // 过期
  assert.equal(verifyMediaSignature(parsed.pathname, parsed.searchParams, TOKEN, now + MEDIA_SIGN_TTL_SECONDS + 1), false);
  // 换路径 / 改参数 / 改 exp / 改签名
  assert.equal(verifyMediaSignature('/api/greeting/download', parsed.searchParams, TOKEN, now), false);
  const changed = new URL(url, 'http://localhost');
  changed.searchParams.set('id', '8');
  assert.equal(verifyMediaSignature(changed.pathname, changed.searchParams, TOKEN, now), false);
  const tooFar = now + MEDIA_SIGN_MAX_TTL_SECONDS + 10000;
  const farQuery = new URLSearchParams(`id=7&exp=${tooFar}&sig=${mediaSignature('/api/greeting/view', 'id=7', tooFar, TOKEN)}`);
  assert.equal(verifyMediaSignature('/api/greeting/view', farQuery, TOKEN, now), false, '超过最大有效期也不放行');
  const noSig = new URL(url, 'http://localhost');
  noSig.searchParams.delete('sig');
  assert.equal(verifyMediaSignature(noSig.pathname, noSig.searchParams, TOKEN, now), false);
  const legacy = new URL('/api/greeting/view?id=7&token=' + TOKEN, 'http://localhost');
  assert.equal(verifyMediaSignature(legacy.pathname, legacy.searchParams, TOKEN, now), false, '旧 ?token= 不是签名');
  // 参数顺序变化不影响签名（与前端 Object.keys().sort() 规则一致）
  const reordered = new URL('/api/messages/attachment?mode=view&index=0&id=M1', 'http://localhost');
  const exp = now + 600;
  const canonical = 'id=M1&index=0&mode=view';
  const sig = createHmac('sha256', TOKEN).update(`${exp}\n${reordered.pathname}\n${canonical}`).digest('hex');
  reordered.searchParams.set('exp', String(exp));
  reordered.searchParams.set('sig', sig);
  assert.ok(verifyMediaSignature(reordered.pathname, reordered.searchParams, TOKEN, now));
  assert.equal(MEDIA_SIGN_MAX_TTL_SECONDS >= MEDIA_SIGN_TTL_SECONDS, true);
});

test('前端 public/js/hmac.js 与后端签名算法完全一致', () => {
  const source = fs.readFileSync(path.resolve(process.cwd(), 'public/js/hmac.js'), 'utf8');
  const ctx: Record<string, unknown> = { TextEncoder, Uint8Array, Uint32Array, DataView };
  vm.runInNewContext(source, ctx);
  const hmac = ctx.hmacSha256Hex as (key: string, message: string) => string;
  const now = 1798200000;
  const exp = now + 600;
  for (const [key, pathname, canonical] of [
    [TOKEN, '/api/messages/attachment', 'id=M1&index=0&mode=view'],
    ['x'.repeat(100), '/api/greeting/download', 'id=42'],
    ['中文密钥', '/api/greeting/view', 'id=7'],
  ]) {
    const message = `${exp}\n${pathname}\n${canonical}`;
    assert.equal(hmac(key, message), createHmac('sha256', key).update(message).digest('hex'));
  }
  // 用前端算出的签名回填 URL，后端必须认
  const canonical = 'id=7';
  const sig = hmac(TOKEN, `${exp}\n/api/greeting/view\n${canonical}`);
  const query = new URLSearchParams(`id=7&exp=${exp}&sig=${sig}`);
  assert.ok(verifyMediaSignature('/api/greeting/view', query, TOKEN, now));
});

test('媒体接口只认短时签名或 header，不再认 ?token=', async () => {
  const env = { ...process.env, QQBOT_HTTP_PORT: '0', QQBOT_DB_ENABLED: 'false', QQBOT_HTTP_TOKEN: TOKEN };
  const config = loadConfig({ dryRun: true }, env);
  const logger = new Logger('info', undefined, 50);
  const bot = new QQBot(config, logger);
  bot.logger = logger;
  const db: any = new NullDatabase();
  db.getGreetingImageById = async () => ({ id: 7, kind: 'media', path: '/greetings/missing.webp', mediaType: 'image', name: 'a.webp' });
  bot.db = db;
  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  try {
    const signedUrl = signMediaUrl('/api/greeting/view', { id: 7 }, TOKEN);
    const signed = await fetch(`${base}${signedUrl}`);
    assert.equal(signed.status, 404, '签名通过鉴权，进入业务处理（本地文件不存在才 404）');

    const header = await fetch(`${base}/api/greeting/view?id=7`, { headers: { 'X-Local-Token': TOKEN } });
    assert.equal(header.status, 404, 'header 仍可用');

    const legacy = await fetch(`${base}/api/greeting/view?id=7&token=${TOKEN}`);
    assert.equal(legacy.status, 401, '旧 ?token= 被拒绝');

    const tampered = signMediaUrl('/api/greeting/view', { id: 7 }, TOKEN).replace('id=7', 'id=8');
    assert.equal((await fetch(`${base}${tampered}`)).status, 401, '篡改参数被拒绝');

    const noAuth = await fetch(`${base}/api/greeting/view?id=7`);
    assert.equal(noAuth.status, 401);
  } finally {
    server.stop();
  }
});
