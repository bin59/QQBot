import assert from 'node:assert/strict';
import test from 'node:test';
import { vueSources } from './support';

/**
 * 守门测试：网页后台里所有「删除 / 移除 / 清理」类接口调用，前面必须先弹确认框
 * （uiConfirm，或本身就是在对话框里输入后再执行的 uiPrompt）。
 * 前端已全面 Vue 3 化，扫描 web/src 下全部 .vue / .ts 源码；
 * 新增删除功能忘记确认时第一时间报出。
 */
const DELETE_API = /['"`]\/api\/[a-z0-9/_-]*(?:delete|remove|clear|reset|prune|cleanup|cancel)[a-z0-9/_-]*['"`]|\/api\/logs['"`][^;\n]{0,60}method:\s*['"]DELETE['"]/gi;
const CONFIRM_HINT = /uiConfirm|uiPrompt/;
const WINDOW = 900;

const sources = vueSources();

test('网页后台每个删除 / 移除 / 清理操作都有确认框', () => {
  assert.ok(sources.size >= 60, `应扫描全部前端源码文件，实际 ${sources.size}`);
  const missing: string[] = [];
  for (const [file, source] of sources) {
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

test('三处关键确认框：活动移除报名、公会战取消报名、清理旧附件', () => {
  const activity = sources.get('web/src/views/TabActivity.vue') || '';
  const removeIdx = activity.indexOf('/api/activity/signup/remove');
  assert.ok(removeIdx > 0, 'TabActivity.vue 应包含移出报名调用');
  assert.ok(activity.slice(removeIdx - 600, removeIdx).includes('uiConfirm'));
  assert.ok(activity.slice(removeIdx - 600, removeIdx).includes('移出这场活动的报名名单'));

  const guild = sources.get('web/src/views/server/SvGuild.vue') || '';
  const cancelIdx = guild.indexOf('/api/guild/war/cancel');
  assert.ok(cancelIdx > 0, 'SvGuild.vue 应包含取消公会战报名调用');
  assert.ok(guild.slice(cancelIdx - 600, cancelIdx).includes('uiConfirm'));
  assert.ok(guild.slice(cancelIdx - 600, cancelIdx).includes('公会战报名名单'));

  const messages = sources.get('web/src/views/TabMessages.vue') || '';
  const pruneIdx = messages.indexOf('/api/messages/prune');
  assert.ok(pruneIdx > 0, 'TabMessages.vue 应包含旧附件清理调用');
  assert.ok(messages.slice(pruneIdx - 600, pruneIdx).includes('uiConfirm'));
});
