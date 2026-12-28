import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 守门测试：网页后台里所有「删除 / 移除 / 清理」类接口调用，前面必须先弹确认框
 * （uiConfirm，或本身就是在对话框里输入后再执行的 uiPrompt）。
 * 新增删除功能时如果忘了确认，这里会第一时间报出来。
 */
const DELETE_API = /['"`]\/api\/[a-z0-9/_-]*(?:delete|remove|clear|reset|prune|cleanup|cancel)[a-z0-9/_-]*['"`]|\/api\/logs['"`][^;\n]{0,60}method:\s*['"]DELETE['"]/gi;
const CONFIRM_HINT = /uiConfirm|uiPrompt/;
const WINDOW = 900;

test('网页后台每个删除 / 移除 / 清理操作都有确认框', () => {
  const dir = path.resolve(process.cwd(), 'public', 'js');
  const missing: string[] = [];
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.js'))) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    let match: RegExpExecArray | null;
    DELETE_API.lastIndex = 0;
    while ((match = DELETE_API.exec(source))) {
      const before = source.slice(Math.max(0, match.index - WINDOW), match.index);
      if (!CONFIRM_HINT.test(before)) {
        const line = source.slice(0, match.index).split(/\r?\n/).length;
        missing.push(`${file}:${line} ${match[0]}`);
      }
    }
  }
  assert.deepEqual(missing, [], '这些删除调用前面没有 uiConfirm / uiPrompt 确认：\n' + missing.join('\n'));
});

test('新补的三处确认框：活动移除报名、公会战取消报名、清理旧附件', () => {
  const dir = path.resolve(process.cwd(), 'public', 'js');
  const read = (prefix: string) => prefix.endsWith('.js')
    ? fs.readFileSync(path.join(dir, prefix), 'utf8')
    : fs.readdirSync(dir)
      .filter((name) => name.startsWith(prefix + '-') && name.endsWith('.js'))
      .sort()
      .map((name) => fs.readFileSync(path.join(dir, name), 'utf8'))
      .join('\n');
  const activity = read('activity');
  const removeIdx = activity.indexOf('/api/activity/signup/remove');
  assert.ok(removeIdx > 0);
  assert.ok(activity.slice(removeIdx - 600, removeIdx).includes('uiConfirm')) &&
    assert.ok(activity.slice(removeIdx - 600, removeIdx).includes('移出这场活动的报名名单'));

  const guild = read('guild');
  const cancelIdx = guild.indexOf('/api/guild/war/cancel');
  assert.ok(cancelIdx > 0);
  assert.ok(guild.slice(cancelIdx - 600, cancelIdx).includes('uiConfirm'));
  assert.ok(guild.slice(cancelIdx - 600, cancelIdx).includes('公会战报名名单'));

  const gallery = read('gallery');
  const pruneIdx = gallery.indexOf('/api/messages/prune');
  assert.ok(pruneIdx > 0);
  assert.ok(gallery.slice(pruneIdx - 800, pruneIdx).includes('uiConfirm'));
  assert.ok(gallery.slice(pruneIdx - 800, pruneIdx).includes('消息附件'));

  const soup = read('welcome-soup.js');
  const logsIdx = soup.indexOf("api('/api/logs', { method: 'DELETE' })");
  assert.ok(logsIdx > 0);
  assert.ok(soup.slice(logsIdx - 400, logsIdx).includes('uiConfirm'));
});