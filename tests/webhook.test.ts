import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { buildValidationResponse, secretSeed, verifyWebhookSignature, webhookKeys } from '../src/webhook';

test('Bot Secret 重复到 32 字节作为 seed', () => {
  assert.equal(secretSeed('abc').length, 32);
  assert.equal(secretSeed('abc').toString('utf8'), 'abcabcabcabcabcabcabcabcabcabcab');
  assert.throws(() => secretSeed(''), /不能为空/);
});

test('op=13 校验响应与官方示例一致', () => {
  const result = buildValidationResponse('DG5g3B4j9X2KOErG', 'Arq0D5A61EgUu4OxUvOp', '1725442341');
  assert.equal(result.plain_token, 'Arq0D5A61EgUu4OxUvOp');
  assert.equal(
    result.signature,
    '87befc99c42c651b3aac0278e71ada338433ae26fcb24307bdc5ad38c1adc2d01bcfcadc0842edac85e85205028a1132afe09280305f13aa6909ffc2d652c706',
  );
});

test('普通事件签名校验：timestamp + 原始 body', () => {
  const secret = 'naOC0ocQE3shWLAfffVLB1rhYPG7';
  const timestamp = '1725442341';
  const body = '{"op":0,"d":{"content":"hi"},"t":"GROUP_AT_MESSAGE_CREATE"}';
  const { privateKey } = webhookKeys(secret);
  const signature = crypto
    .sign(null, Buffer.from(timestamp + body), privateKey)
    .toString('hex');
  assert.equal(verifyWebhookSignature(secret, timestamp, body, signature), true);
  assert.equal(verifyWebhookSignature(secret, timestamp, `${body} `, signature), false);
  assert.equal(verifyWebhookSignature(secret, '1725442342', body, signature), false);
  assert.equal(verifyWebhookSignature(secret, timestamp, body, undefined), false);
  assert.equal(verifyWebhookSignature(secret, timestamp, body, 'not-hex'), false);
  assert.equal(verifyWebhookSignature('other-secret', timestamp, body, signature), false);
});
