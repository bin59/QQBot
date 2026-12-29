'use strict';

  /**
   * 发消息 → 自定义文字 → 文本模式：官方 Markdown 手机兼容辅助（纯函数）。
   *
   * 官方「Markdown 消息」支持标题 / 文字样式 / 链接 / 图片 / 列表 / 引用 /
   * 分割线 / 表格 / 代码块 / 交互文本 / @群友；「Markdown 扩展语法」支持
   * 任务列表、LaTeX 公式，以及用 $\color{...}{\text{...}}$ / $\textcolor{...}{...}$
   * 替代 HTML <font color> 标签。
   *
   * 实测兼容差异：电脑版 QQNT 容忍 HTML <font color="red"> 所以能看到红字，
   * 手机 QQ 不渲染 HTML 颜色标签（甚至可能原样显示标签文本）；LaTeX 颜色在
   * 部分手机版本同样不生效。开启「手机兼容」时把这类效果降级为纯文字内容，
   * 保证手机 / 电脑都能干净显示；需要确定性的彩色字请改用「彩字」PNG 模式。
   */
  var QQMarkdownText = (function () {
    /** 读一个 {...} 花括号组，返回 { content, next }；没有匹配花括号就返回空。 */
    function readGroup(src, start) {
      var i = start;
      while (i < src.length && /\s/.test(src[i])) i += 1;
      if (src[i] !== '{') return null;
      var depth = 1;
      var j = i + 1;
      var inner = '';
      while (j < src.length && depth > 0) {
        var ch = src[j];
        if (ch === '{') { depth += 1; inner += ch; }
        else if (ch === '}') { depth -= 1; if (depth > 0) inner += ch; }
        else inner += ch;
        j += 1;
      }
      return { content: inner, next: j };
    }

    /**
     * 递归去掉 LaTeX 装饰命令，只保留文字内容：
     *   \color{红}{文字} / \textcolor{#E5484D}{文字} / \fcolorbox{..}{..}{文字} → 文字
     *   \Huge{文字} / \small{文字} / \underline{文字} / \boxed{文字} / \cancel{文字} → 文字
     *   \overset{hàn}{汉} → 汉；\text{文字} → 文字
     * 普通花括号文本原样保留，不会误删。
     */
    function stripLatexDecor(src) {
      var text = String(src == null ? '' : src);
      var out = '';
      var i = 0;
      var COLOR_SKIP = { color: 1, textcolor: 1, colorbox: 1, fcolorbox: 2, overset: 1 };
      var KEEP_CONTENT = {
        text: 1, mathrm: 1, textbf: 1, textit: 1, mathbf: 1, rm: 1,
        Huge: 1, huge: 1, Large: 1, large: 1, small: 1, tiny: 1, scriptsize: 1,
        underline: 1, boxed: 1, cancel: 1, overline: 1,
      };
      while (i < text.length) {
        if (text[i] !== '\\') { out += text[i]; i += 1; continue; }
        var m = /^\\([A-Za-z]+)/.exec(text.slice(i));
        if (!m) {
          // \; \, \! 等 LaTeX 间距命令直接吞掉
          if (/^\\[;,!\s]/.test(text.slice(i))) { i += 2; continue; }
          out += text[i]; i += 1; continue;
        }
        var cmd = m[1];
        var pos = i + m[0].length;
        if (Object.prototype.hasOwnProperty.call(COLOR_SKIP, cmd)) {
          var skipped = 0;
          var ok = true;
          while (skipped < COLOR_SKIP[cmd]) {
            var skipGroup = readGroup(text, pos);
            if (!skipGroup) { ok = false; break; }
            pos = skipGroup.next; skipped += 1;
          }
          if (ok) {
            var keepGroup = readGroup(text, pos);
            if (keepGroup) { out += stripLatexDecor(keepGroup.content); i = keepGroup.next; continue; }
          }
        }
        if (Object.prototype.hasOwnProperty.call(KEEP_CONTENT, cmd)) {
          var g = readGroup(text, pos);
          if (g) { out += stripLatexDecor(g.content); i = g.next; continue; }
        }
        out += m[0];
        i = pos;
      }
      return out;
    }

    /** 手机兼容降级：把只在电脑端可靠的效果转成纯文字，其余官方 Markdown 原样保留。 */
    function mobileSafe(text) {
      var out = String(text == null ? '' : text).replace(/\r/g, '');
      // HTML <font color="red">红字</font> / <u> 下划线 / <span style=...> → 只留内文
      out = out.replace(/<font\b[^>]*>([\s\S]*?)<\/font>/gi, '$1');
      out = out.replace(/<u\b[^>]*>([\s\S]*?)<\/u>/gi, '$1');
      out = out.replace(/<span\b[^>]*>([\s\S]*?)<\/span>/gi, '$1');
      // 独立公式块 $$...$$ → 内容本身
      out = out.replace(/\$\$([\s\S]*?)\$\$/g, function (_, body) {
        return stripLatexDecor(body).trim();
      });
      // 行内公式 $...$ → 只留文字（颜色 / 字号 / 下划线 / 拼音等装饰全去掉）
      out = out.replace(/\$([^$\n]+)\$/g, function (_, body) {
        return stripLatexDecor(body);
      });
      // 兜底：残留的单独 $...$ 或 \u200B 占位
      out = stripLatexDecor(out);
      return out;
    }

    /** 文本里是否含手机端可能显示异常 / 不生效的写法。 */
    function hasCompatibilityRisk(text) {
      var s = String(text == null ? '' : text);
      return /<font\b|<u\b|<span\b|\\(?:color|textcolor|colorbox|Huge|huge|Large|large|small|tiny|scriptsize|underline|boxed|cancel|overset)|\$\$|\$[^$\n]+\$/i.test(s);
    }

    /** 官方 Markdown 语法分组（供后台提示与测试核验覆盖完整性）。 */
    var OFFICIAL_GROUPS = [
      { name: '标题', tokens: ['# ', '## ', '### ', '#### ', '##### ', '###### '] },
      { name: '文字样式', tokens: ['**', '__', '_', '*', '***', '~~'] },
      { name: '链接', tokens: ['[text](url)', '<url>'] },
      { name: '图片', tokens: ['![text #208px #320px](url)', 'qqbot-media://image/v1/'] },
      { name: '列表', tokens: ['1. ', '- ', '    - ', '    - [ ] ', '- [x] '] },
      { name: '引用与分割线', tokens: ['> ', '***', '----'] },
      { name: '换多行', tokens: ['\\u200B'] },
      { name: '表格与代码块', tokens: ['| --- |', '`code`', '```'] },
      { name: 'LaTeX 与扩展', tokens: ['$...$', '$$', '$\\color{red}{\\text{}}', '$\\textcolor{#E5484D}{\\text{}}', '$\\underline{}', '$\\boxed{}', '$\\cancel{}', '$\\overset{}'] },
      { name: '特殊文本与交互', tokens: ["'''", '$\\Huge{}$', '$\\small{}$', '$\\tiny{}$', '<qqbot-cmd-input', '<qqbot-at-user'] },
    ];

    return {
      mobileSafe: mobileSafe,
      hasCompatibilityRisk: hasCompatibilityRisk,
      stripLatexDecor: stripLatexDecor,
      OFFICIAL_GROUPS: OFFICIAL_GROUPS,
    };
  })();

  if (typeof window !== 'undefined') window.QQMarkdownText = QQMarkdownText;
  if (typeof module !== 'undefined' && module.exports) module.exports = QQMarkdownText;
