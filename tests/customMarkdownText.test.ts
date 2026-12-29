import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const md = require('../public/js/markdown-text.js') as {
  mobileSafe: (text: string) => string;
  hasCompatibilityRisk: (text: string) => boolean;
  stripLatexDecor: (text: string) => string;
  OFFICIAL_GROUPS: Array<{ name: string; tokens: string[] }>;
};

test('自定义文字：覆盖官方全部自定义 Markdown 语法与彩字/文本双模式', () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), 'public/index.html'), 'utf8').replace(/\r\n/g, '\n');
  const snippets = [...html.matchAll(/data-md-insert="([\s\S]*?)"/g)].map((m) =>
    m[1].replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/\\"/g, '"'),
  );
  assert.ok(snippets.length >= 40, `速插按钮应覆盖官方全部语法，当前只有 ${snippets.length} 个`);
  // 展开 {sel:默认} 占位后，应得到可直接发送的官方语法
  const expanded = snippets.map((s) => s.replace(/\{sel:([^}]*)\}/g, '$1'));
  const needed = [
    '# 一号标题', '## 二号标题', '### 三号标题',
    '#### 四号标题', '##### 五号标题', '###### 六号标题',
    '**加粗文本**', '__下划线加粗__', '_斜体文本_',
    '*星号斜体*', '***加粗斜体***', '~~删除线文本~~',
    '[腾讯网](https://www.qq.com)', '<https://qun.qq.com>',
    '![说明 #208px #320px](https://example.com/a.png)',
    '1. 第一项\n2. 第二项', '- 列表项一\n- 列表项二',
    '1. 嵌套一层\n    - 嵌套无序列表\n2. 嵌套二层',
    '> 引用内容', '***', '----', '\\u200B',
    '| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 行1 | 单元格1 | 单元格2 |',
    '`行内代码`', '```python\nprint("Hello, World!")\n```',
    '- [x] 已完成任务\n- [ ] 未完成任务',
    '$E = mc^2$', '$$\nE=mc^2\n$$',
    "'''哈哈哈哈'''", '$\\Huge{示例文字}$',
    '$\\small{小字}$', '$\\tiny{极小}$',
    '$\\boxed{重点内容}$', '$\\underline{\\text{下划线}}$',
    '$\\cancel{划掉的文字}$', '$\\overset{hàn}{\\text{汉}}\\overset{zì}{\\text{字}}$',
    '<qqbot-cmd-input text="/签到" show="点我签到" reference="false"/>',
    '<qqbot-at-user id="" />',
    '$\\color{red}{\\text{红色文字}}$',
    '$\\textcolor{#E74C3C}{\\text{红}}\\textcolor{#27AE60}{\\text{绿}}\\textcolor{#FF8C00}{\\text{橙}}$',
    '<font color="red">红字（仅电脑端）</font>',
  ];
  for (const snippet of needed) {
    assert.ok(expanded.includes(snippet), `缺少官方语法速插：${snippet}`);
  }
  assert.ok(html.includes('🎨\n                        自定义文字'), 'radio 应改名为「自定义文字」');
  assert.ok(html.includes('name="customMode" value="color"'), '应有彩字模式');
  assert.ok(html.includes('name="customMode" value="text"'), '应有文本模式');
  assert.ok(html.includes('id="mdMobileSafe"'), '应有手机兼容开关');
  assert.ok(md.OFFICIAL_GROUPS.length >= 10);
});

test('手机兼容：HTML <font> 与 LaTeX 颜色降级为纯文字，普通 Markdown 保留', () => {
  assert.equal(md.mobileSafe('<font color="#FF0000">红字</font>'), '红字');
  assert.equal(md.mobileSafe('$\\color{red}{\\text{红色文字}}$'), '红色文字');
  assert.equal(md.mobileSafe('$\\textcolor{#E5484D}{\\text{红}}\\textcolor{#27AE60}{\\text{绿}}$'), '红绿');
  assert.equal(md.mobileSafe('$\\Huge{大字}$ $\\small{小}$ $\\tiny{极小}$'), '大字 小 极小');
  assert.equal(md.mobileSafe('$\\underline{\\text{下划线}}$ $\\boxed{重点}$ $\\cancel{划掉}$'), '下划线 重点 划掉');
  assert.equal(md.mobileSafe('$\\overset{hàn}{\\text{汉}}\\overset{zì}{\\text{字}}$'), '汉字');
  assert.equal(md.mobileSafe('$$\nE=mc^2\n$$'), 'E=mc^2');
  assert.equal(md.mobileSafe('普通 {花括号} 文本'), '普通 {花括号} 文本');
  assert.equal(
    md.mobileSafe('# 标题\n\n**加粗** · ~~删除线~~ · [腾讯网](https://www.qq.com)\n\n> 引用\n\n- [x] 已完成'),
    '# 标题\n\n**加粗** · ~~删除线~~ · [腾讯网](https://www.qq.com)\n\n> 引用\n\n- [x] 已完成',
  );
  assert.equal(md.hasCompatibilityRisk('<font color="red">红</font>'), true);
  assert.equal(md.hasCompatibilityRisk('$\\textcolor{#E5484D}{\\text{红}}$'), true);
  assert.equal(md.hasCompatibilityRisk('**加粗**\n- 列表'), false);
});
