import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCommand, editDistance, suggestCommand } from '../src/router';

test('解析带前缀的命令', () => {
  assert.deepEqual(parseCommand('/ping', '/'), { name: 'ping', args: [], rawArgs: '' });
});

test('解析参数并保留原始参数文本', () => {
  assert.deepEqual(parseCommand('  /say group abc 你好 世界 ', '/'), {
    name: 'say',
    args: ['group', 'abc', '你好', '世界'],
    rawArgs: 'group abc 你好 世界',
  });
});

test('非命令内容返回 null', () => {
  assert.equal(parseCommand('你好', '/'), null);
  assert.equal(parseCommand('/', '/'), null);
});

test('群聊 @机器人事件的 @ 前缀会被剥离', () => {
  assert.deepEqual(parseCommand('<@A9CD3F0B12B54836D213AECAF34CBAD1> /签到', '/'), {
    name: '签到',
    args: [],
    rawArgs: '',
  });
  assert.deepEqual(parseCommand('<@AAA> <@BBB>\r\n/ping', '/'), {
    name: 'ping',
    args: [],
    rawArgs: '',
  });
  assert.deepEqual(parseCommand('<@AAA>\n/say group abc 你好', '/'), {
    name: 'say',
    args: ['group', 'abc', '你好'],
    rawArgs: 'group abc 你好',
  });
  // 没有斜杠的纯文本仍然不是命令，避免误触发
  assert.equal(parseCommand('<@AAA> 一言', '/'), null);
});

test('编辑距离计算', () => {
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('sign', 'sing'), 2);
  assert.equal(editDistance('签到', '签到'), 0);
  assert.equal(editDistance('', 'abc'), 3);
});

test('指令纠错推荐最接近的命令', () => {
  const names = ['help', 'ping', 'menu', '签到', '积分榜'];
  assert.equal(suggestCommand('pign', names), 'ping');
  assert.equal(suggestCommand('men', names), 'menu');
  assert.equal(suggestCommand('签到榜', names), '签到');
  assert.equal(suggestCommand('xyzxyz', names), null);
});
