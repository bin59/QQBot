import assert from 'node:assert/strict';
import test from 'node:test';
import { INTENT_FLAGS, loadConfig, parseIntents } from '../src/config';

test('默认只订阅群聊与单聊事件', () => {
  assert.deepEqual(parseIntents(undefined), { bits: INTENT_FLAGS.GROUP_AND_C2C_EVENT, names: ['GROUP_AND_C2C_EVENT'] });
});

test('支持按名称和数值组合订阅', () => {
  const parsed = parseIntents('GROUP_AND_C2C_EVENT,INTERACTION');
  assert.equal(parsed.bits, INTENT_FLAGS.GROUP_AND_C2C_EVENT | INTENT_FLAGS.INTERACTION);
  assert.equal(parseIntents('4').bits, 4);
});

test('官方名 GROUP_MEMBER_EVENT 与 GROUP_MEMBER 同义（1<<24）', () => {
  const official = parseIntents('GROUP_AND_C2C_EVENT,GROUP_MEMBER_EVENT');
  const alias = parseIntents('GROUP_AND_C2C_EVENT,GROUP_MEMBER');
  assert.equal(INTENT_FLAGS.GROUP_MEMBER_EVENT, 1 << 24);
  assert.equal(official.bits, alias.bits);
  assert.equal(official.bits, INTENT_FLAGS.GROUP_AND_C2C_EVENT | (1 << 24));
});

test('未知 intent 抛错', () => {
  assert.throws(() => parseIntents('NO_SUCH_INTENT'), /未知的 intent/);
});

test('dry-run 允许无凭证启动', () => {
  const config = loadConfig({ dryRun: true }, {});
  assert.equal(config.dryRun, true);
  assert.equal(config.http.port, 8788);
  assert.equal(config.intents, INTENT_FLAGS.GROUP_AND_C2C_EVENT);
});

test('正式模式缺少凭证抛错', () => {
  assert.throws(() => loadConfig({}, {}), /缺少 QQBOT_APP_ID/);
});
