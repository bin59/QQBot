import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { askWithHistory } from '../src/features/ai';
import { registerAiCommands } from '../src/features/ai';
import { NullDatabase, type AiLogRow, type BotDatabase } from '../src/db';
import { LocalHttpServer } from '../src/http';
import { Router } from '../src/router';
import { Logger } from '../src/logger';
import { loadConfig } from '../src/config';
import { QQBot } from '../src/bot';
import type { MessageContext } from '../src/types';
import type { AiSettings } from '../src/settings';
import { waitPort } from './support';

const logger = new Logger('error');

/** 假模型服务：ok 返回固定回复，fail 返回 500。 */
function startModel(mode: 'ok' | 'fail' | 'slow'): Promise<{ baseUrl: string; close: () => void; calls: any[] }> {
  const calls: any[] = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { calls.push(JSON.parse(raw)); } catch { calls.push(raw); }
      if (mode === 'fail') {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: '上游模型炸了' } }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: '在的，鱼在这儿' } }] }));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        baseUrl: `http://127.0.0.1:${port}/v1`,
        close: () => server.close(),
        calls,
      });
    });
  });
}

function aiSettings(baseUrl: string): AiSettings {
  return {
    enabled: true, baseUrl, apiKey: 'sk-test-key', model: 'test-model',
    autoReply: false, maxHistory: 5, timeoutMs: 5000, systemPrompt: '你是一条鱼',
  };
}

interface FakeDb extends BotDatabase {
  logs: Array<Omit<AiLogRow, 'id' | 'createdAt'>>;
  history: Map<string, string>;
}

function makeDb(): FakeDb {
  const logs: Array<Omit<AiLogRow, 'id' | 'createdAt'>> = [];
  const history = new Map<string, string>();
  return Object.assign(new NullDatabase(), {
    logs,
    history,
    getAiHistory: async (openid: string) => {
      const json = history.get(openid);
      return json ? { userOpenid: openid, historyJson: json, updatedAt: '2026-12-04 18:00:00' } : null;
    },
    setAiHistory: async (openid: string, json: string) => { history.set(openid, json); },
    insertAiLog: async (entry: Omit<AiLogRow, 'id' | 'createdAt'>) => {
      logs.push(entry);
      return logs.length;
    },
    recordCommand: async () => {},
  }) as unknown as FakeDb;
}

function context(content: string, overrides: Partial<MessageContext> = {}): MessageContext {
  return {
    scene: 'group', eventId: 'e1', msgId: 'm1', targetOpenid: 'G1',
    userOpenid: 'U1', authorName: '阿鱼', content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: 'k1', payload: {} as any,
    ...overrides,
  };
}

test('AI 回复成功：历史照存，并落一条完整流水', async () => {
  const model = await startModel('ok');
  const db = makeDb();
  try {
    const answer = await askWithHistory({ ai: aiSettings(model.baseUrl) }, db, 'U1', '在吗', logger, {
      meta: { scene: 'group', groupOpenid: 'G1', userName: '阿鱼', source: 'chat' },
    });
    assert.equal(answer, '在的，鱼在这儿');
    assert.equal(db.logs.length, 1);
    const log = db.logs[0]!;
    assert.equal(log.scene, 'group');
    assert.equal(log.groupOpenid, 'G1');
    assert.equal(log.userOpenid, 'U1');
    assert.equal(log.userName, '阿鱼');
    assert.equal(log.source, 'chat');
    assert.equal(log.model, 'test-model');
    assert.equal(log.question, '在吗');
    assert.equal(log.answer, '在的，鱼在这儿');
    assert.equal(log.ok, true);
    assert.equal(log.error, '');
    assert.ok(log.latencyMs >= 0);
    // 上下文记忆还是要写回去
    assert.match(db.history.get('U1') ?? '', /在的，鱼在这儿/);
  } finally {
    model.close();
  }
});

test('AI 调用失败：照样落流水（ok=0 + 错误原因），异常继续抛给上层', async () => {
  const model = await startModel('fail');
  const db = makeDb();
  try {
    await assert.rejects(
      () => askWithHistory({ ai: aiSettings(model.baseUrl) }, db, 'U2', '在吗', logger, {
        meta: { source: 'auto', userName: '小鱼' },
      }),
      /AI 接口失败/,
    );
    assert.equal(db.logs.length, 1);
    const log = db.logs[0]!;
    assert.equal(log.ok, false);
    assert.match(log.error, /AI 接口失败/);
    assert.equal(log.answer, '');
    assert.equal(log.source, 'auto');
    assert.equal(db.history.has('U2'), false, '失败不该把半截对话写进记忆');
  } finally {
    model.close();
  }
});

test('流水写库失败不影响 AI 回复本身', async () => {
  const model = await startModel('ok');
  const db = makeDb();
  db.insertAiLog = async () => { throw new Error('db down'); };
  try {
    const answer = await askWithHistory({ ai: aiSettings(model.baseUrl) }, db, 'U3', '在吗', logger);
    assert.equal(answer, '在的，鱼在这儿');
    assert.match(db.history.get('U3') ?? '', /在的，鱼在这儿/);
  } finally {
    model.close();
  }
});

test('/ai 命令的流水来源标成 ai，闲聊是 chat', async () => {
  const model = await startModel('ok');
  const db = makeDb();
  const config = loadConfig({ dryRun: true }, { ...process.env, QQBOT_AI_API_KEY: '' });
  const ai = aiSettings(model.baseUrl);

  const router = new Router({ commandPrefix: '/' } as any, logger);
  registerAiCommands(router, config, db, logger);

  const bot = {
    config: { commandPrefix: '/', adminUsers: new Set<string>() },
    db,
    settings: { get: () => ({ ai }) },
    isAdmin: () => false,
    reply: async () => ({}),
    sendTo: async () => ({}),
  } as unknown as QQBot;

  try {
    await router.handle(context('/ai 在吗'), bot);
    assert.equal(db.logs.length, 1);
    assert.equal(db.logs[0]!.source, 'ai');
    assert.equal(db.logs[0]!.scene, 'group');
    assert.equal(db.logs[0]!.groupOpenid, 'G1');
  } finally {
    model.close();
  }
});

test('接口：查询带筛选参数、清空返回删除条数', async () => {
  const config = loadConfig({ dryRun: true }, {
    ...process.env,
    QQBOT_HTTP_PORT: '0',
    QQBOT_HTTP_TOKEN: 'test-token',
  });
  const bot = new QQBot(config, logger);
  const db = makeDb();
  const seen: any[] = [];
  let deleted = 3;
  const sample = {
    id: 7, scene: 'group', groupOpenid: 'G1', userOpenid: 'U1', userName: '阿鱼',
    source: 'chat', model: 'test-model', question: '在吗', answer: '在的',
    ok: true, error: '', latencyMs: 120, createdAt: '2026-12-04 18:00:00',
  };
  db.queryAiLogs = async (query: any) => {
    seen.push(query);
    return { total: 1, rows: [sample as AiLogRow] };
  };
  db.clearAiLogs = async (before?: string) => {
    seen.push({ cleared: before ?? '' });
    return deleted;
  };
  bot.db = db;

  const server = new LocalHttpServer(bot, logger);
  server.start();
  const base = `http://127.0.0.1:${await waitPort(server)}`;
  const headers = { 'X-Local-Token': 'test-token', 'Content-Type': 'application/json' };

  try {
    const listed = await (await fetch(`${base}/api/ai/logs?user=%E9%98%BF%E9%B1%BC&keyword=%E5%9C%A8&source=chat&ok=1&limit=50&offset=100`, { headers })).json();
    assert.equal(listed.ok, true);
    assert.equal(listed.total, 1);
    assert.equal(listed.logs[0].answer, '在的');
    const query = seen[0];
    assert.equal(query.user, '阿鱼');
    assert.equal(query.keyword, '在');
    assert.equal(query.source, 'chat');
    assert.equal(query.ok, true);
    assert.equal(query.limit, 50);
    assert.equal(query.offset, 100);

    // 不传 ok 时不该被当成 false
    await (await fetch(`${base}/api/ai/logs`, { headers })).json();
    assert.equal(seen[1].ok, undefined);

    const cleared = await (await fetch(`${base}/api/ai/logs/clear`, {
      method: 'POST', headers, body: JSON.stringify({}),
    })).json();
    assert.equal(cleared.deleted, 3);

    deleted = 0;
    const second = await (await fetch(`${base}/api/ai/logs/clear`, {
      method: 'POST', headers, body: '{}',
    })).json();
    assert.equal(second.deleted, 0);
  } finally {
    server.stop();
  }
});
