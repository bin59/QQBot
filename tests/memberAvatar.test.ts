import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AVATAR_HOST_SUFFIXES, avatarCacheFile, avatarExtFromMime,
  avatarMimeFromBuffer, isValidAvatarUrl, isValidAvatarRef, isLocalAvatarRef,
  localAvatarFilePath, localAvatarBaseName,
} from '../src/features/avatar';
import { toMessageContext } from '../src/context';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
test('头像 URL 白名单：只允许 QQ 官方域名，拦住内网和伪装域名', () => {
  assert.equal(isValidAvatarUrl('https://thirdqq.qlogo.cn/bqqthird?key=abc'), true);
  assert.equal(isValidAvatarUrl('https://qlogo.cn/a.png'), true);
  assert.equal(isValidAvatarUrl('http://thirdqq.qlogo.cn/a.png'), false, '必须 https');
  assert.equal(isValidAvatarUrl('https://qlogo.cn.evil.com/a.png'), false);
  assert.equal(isValidAvatarUrl('https://127.0.0.1/a.png'), false);
  assert.equal(isValidAvatarUrl('https://evil.com/a.png'), false);
  assert.equal(isValidAvatarUrl(''), false);
  assert.deepEqual(AVATAR_HOST_SUFFIXES, ['.qlogo.cn', '.qq.com']);
  assert.equal(isLocalAvatarRef('local:/avatars/manual/' + 'a'.repeat(40) + '.png'), true);
  assert.equal(isLocalAvatarRef('local:/avatars/manual/../etc/passwd'), false);
  assert.equal(isValidAvatarRef('local:/avatars/manual/' + 'a'.repeat(40) + '.webp'), true);
  assert.equal(localAvatarFilePath('local:/avatars/manual/' + 'a'.repeat(40) + '.png'), '/avatars/manual/' + 'a'.repeat(40) + '.png');
  assert.equal(localAvatarBaseName('U1').length, 40);
});

test('头像缓存路径与文件头识别：只按真实格式命名，不让外链后缀乱来', () => {
  const url = 'https://thirdqq.qlogo.cn/bqqthird?key=abc&s=640';
  assert.equal(avatarCacheFile(url).ext, '');
  assert.equal(avatarCacheFile(url, 'image/png; charset=utf-8').ext, 'png');
  assert.equal(avatarMimeFromBuffer(PNG), 'image/png');
  assert.equal(avatarMimeFromBuffer(Buffer.from('not-an-image')), '');
  assert.equal(avatarExtFromMime('image/webp'), 'webp');
  assert.equal(avatarExtFromMime('text/html'), '');
  assert.equal(avatarCacheFile(url, 'image/png').filename, avatarCacheFile(url, 'image/jpeg').filename.split('.')[0] + '.png');
});

test('消息上下文解析：author.avatar 与 mentions[].avatar 一并采集', () => {
  const ctx = toMessageContext({
    t: 'GROUP_AT_MESSAGE_CREATE',
    id: 'evt1',
    d: {
      id: 'msg1',
      group_openid: 'G1',
      author: { id: 'U1', member_openid: 'U1', username: '南瓜', avatar: 'https://thirdqq.qlogo.cn/a.png' },
      content: '<@U2> 来玩',
      mentions: [{ member_openid: 'U2', avatar: 'https://thirdqq.qlogo.cn/b.png' }],
      timestamp: '2026-12-29 12:00:00',
    },
  } as any);
  assert.ok(ctx);
  assert.equal(ctx.avatar, 'https://thirdqq.qlogo.cn/a.png');
  assert.deepEqual(ctx.mentionAvatars, [{ openid: 'U2', avatar: 'https://thirdqq.qlogo.cn/b.png' }]);
});
