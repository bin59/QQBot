import assert from 'node:assert/strict';
import test from 'node:test';
import { Dedupe, parseExt } from '../src/utils';

test('重复事件会被过滤', () => {
  const dedupe = new Dedupe(1000);
  assert.equal(dedupe.check('a'), true);
  assert.equal(dedupe.check('a'), false);
  assert.equal(dedupe.check('b'), true);
});

test('过期事件可再次通过', async () => {
  const dedupe = new Dedupe(10);
  assert.equal(dedupe.check('a'), true);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(dedupe.check('a'), true);
});

test('解析 message_scene.ext', () => {
  assert.equal(parseExt(['msg_idx=REFIDX_123', 'auth_token=abc'], 'msg_idx'), 'REFIDX_123');
  assert.equal(parseExt(undefined, 'msg_idx'), undefined);
});
