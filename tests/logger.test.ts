import assert from 'node:assert/strict';
import test from 'node:test';
import { Logger } from '../src/logger';

test('子 logger 共享环形缓冲并保留 scope', () => {
  const root = new Logger('debug', undefined, 5);
  const child = root.child('http');
  for (let index = 0; index < 8; index += 1) child.info(`line ${index}`);

  const entries = root.entries;
  assert.equal(entries.length, 5);
  assert.equal(entries[0]!.message, 'line 3');
  assert.equal(entries[4]!.message, 'line 7');
  assert.equal(entries[0]!.scope, 'http');
});

test('日志字段脱敏，且 entries 返回副本', () => {
  const logger = new Logger('debug', undefined, 10);
  logger.info('login', { appId: '1234', clientSecret: 'hunter2', nested: { token: 'abc' } });

  const entry = logger.entries[0]!;
  const fields = entry.fields as Record<string, unknown>;
  assert.equal(fields.clientSecret, '***');
  assert.equal((fields.nested as Record<string, unknown>).token, '***');
  assert.equal(fields.appId, '1234');
  assert.ok(!JSON.stringify(entry).includes('hunter2'));

  const copy = logger.entries;
  copy.pop();
  assert.equal(logger.entries.length, 1);

  logger.clearHistory();
  assert.equal(logger.entries.length, 0);
});
