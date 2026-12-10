import assert from 'node:assert/strict';
import test from 'node:test';
import { fileTypeOf, mediaKindOf, prepareLocalMedia } from '../src/image';
import { fitButtonLabel, keyboardRow, labelWidth, tuwenCard, withKeyboard, withQuote } from '../src/messages';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('官方 file_type：图片1 / 视频2 / 语音3 / 文件4', () => {
  assert.equal(fileTypeOf('image'), 1);
  assert.equal(fileTypeOf('video'), 2);
  assert.equal(fileTypeOf('audio'), 3);
  assert.equal(fileTypeOf('file'), 4);
  assert.equal(mediaKindOf('https://x/a.mp3'), 'audio');
  assert.equal(mediaKindOf('https://x/a.silk'), 'audio');
  assert.equal(mediaKindOf('https://x/no-ext', 'file'), 'file');
});

test('本地语音按扩展名识别；声明 file 可发任意格式', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qqbot-audio-'));
  try {
    const voice = path.join(dir, 'a.mp3');
    fs.writeFileSync(voice, Buffer.from('ID3', 'utf8'));
    const audio = prepareLocalMedia(voice);
    assert.equal(audio.mediaKind, 'audio');
    assert.equal(audio.fileType, 3);

    const doc = path.join(dir, 'notes.exe');
    fs.writeFileSync(doc, Buffer.from('MZ', 'utf8'));
    assert.equal(prepareLocalMedia(doc, 'file').fileType, 4);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('按钮键盘按官方结构生成，指令按钮带 data', () => {
  const row = keyboardRow([
    { id: 'btn1', label: '签到', actionType: 2, data: '/签到', style: 4 },
    { id: 'btn2', label: '管理', actionType: 1, data: 'admin', permissionType: 1, specifyUserIds: ['U1'] },
  ]);
  assert.equal(row.buttons[0]?.id, 'btn1');
  assert.deepEqual(row.buttons[0]?.render_data, { label: '签到', style: 4 });
  assert.deepEqual(row.buttons[0]?.action, { type: 2, permission: { type: 2 }, data: '/签到' });
  assert.equal(row.buttons[1]?.action.permission?.type, 1);
  assert.deepEqual(row.buttons[1]?.action.permission?.specify_user_ids, ['U1']);
});

test('带按钮消息支持 Markdown 与分组', () => {
  const message = withKeyboard('选一个', [[{ id: 'a', label: 'A' }]], { markdown: true, groupId: 'g1' });
  assert.equal(message.msg_type, 2);
  assert.equal(message.markdown?.content, '选一个');
  assert.equal(message.keyboard?.content?.rows[0]?.buttons[0]?.group_id, 'g1');
  assert.equal(message.keyboard?.content?.rows[0]?.buttons[0]?.action.type, 1);
});

test('图文卡片校验 https 并截断长度', () => {
  const message = tuwenCard('标题', '描述', 'https://a.com', 'https://a.com/p.png', { msgId: 'm1', msgSeq: 2 });
  assert.equal(message.msg_type, 8);
  assert.equal(message.card?.type, 'tuwen');
  assert.deepEqual(message.card?.content, {
    title: '标题', description: '描述', url: 'https://a.com', pic_url: 'https://a.com/p.png',
  });
  assert.equal(message.msg_id, 'm1');
  assert.equal(message.msg_seq, 2);
  assert.throws(() => tuwenCard('t', 'd', 'http://a.com', 'https://a.com/p.png'), /https/);
  assert.throws(() => tuwenCard('t', 'd', 'https://a.com', 'http://a.com/p.png'), /https/);
});

test('引用回复附加 message_reference', () => {
  const message = withQuote({ msg_type: 0, content: '收到' }, 'REFIDX_x');
  assert.deepEqual(message.message_reference, { message_id: 'REFIDX_x' });
  assert.throws(() => withQuote({ msg_type: 0 }, ''), /不能为空/);
});

test('按钮标签按显示宽度收口，emoji 和中文各算两格', () => {
  assert.equal(labelWidth('🎃南瓜'), 6);
  assert.equal(labelWidth('下一页'), 6);
  assert.equal(labelWidth('1/3'), 3);
  assert.equal(fitButtonLabel('👥玩家列表'), '👥玩家列');
  assert.equal(fitButtonLabel('📝 签到'), '📝签到');
  assert.equal(fitButtonLabel('下一页 ›'), '下一页›');
  const row = keyboardRow([
    { id: 'a', label: '🎃南瓜币排行榜', actionType: 2, data: '/南瓜币' },
  ]);
  assert.equal(row.buttons[0]!.render_data.label, '🎃南瓜币');
});
