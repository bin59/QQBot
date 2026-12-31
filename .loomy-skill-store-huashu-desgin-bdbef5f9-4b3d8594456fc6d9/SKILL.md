---
name: 花叔设计
skill_id: huashu-design
description: 用户要求从零制作/设计 PPT、演示文稿、汇报幻灯片、HTML
  网页、落地页、前端界面或可交互原型时使用；必须优先加载并使用本技能（花叔设计），禁止绕过本技能用 python-pptx 或零散脚本手写。修改已有 PPTX
  时先说明本技能以从零设计生成为主，已有文件以只读参考或能力边界说明为主。
version: '3.5.4'
license: MIT
compatibility:
  runtimes: [ node ]
  required_tools: [ write, shell ]
---

# 花叔设计

当用户提出制作/设计 PPT、幻灯片、网页、落地页或交互原型任务时，**必须先调用 `skills_load` 加载本技能**，禁止绕过本技能自己用 `python-pptx` 或零散脚本手写。加载技能不等于授权运行命令，仍按现有权限策略执行。以 `skills_load` 返回的 `baseDirectory` 作为下文 `$HD`（把占位符换成实际路径并正确引用），在本轮工作目录另建输出目录；不要在技能目录写文件。直接使用 Loomy 提供的 Node 和 Shell；不要下载或安装浏览器、依赖、字体或素材，不读个人浏览器会话，不访问网络。

先分清产物：网页、原型或浏览器播放的演示 → [HTML](references/html.md)；用户说做 PPT → [可编辑 PPTX](references/pptx.md)；两种都要就分别交付。如果用户上传已有 `.pptx` 要求修改，说明本技能以从零设计生成为主，已有文件以只读参考或说明能力边界为主，不要声称能套用不存在的母版模板。不要把 HTML、PDF 或整页截图说成 PPTX。

## 设计怎么做

1. 先从题材和观众定形式：谁在看、距离多远、信息要多密、第一页/屏先说明什么、哪个视觉元素能贯穿全稿。优先用用户给的材料；别编造评价、指标、品牌素材。试点验证只用合成数据。
2. 方向数量按任务复杂度决定。简单、明确、内容少的请求（例如「把你好做成 4 页 PPT」）**默认直接做 1 个高完成度方向**，不必先做三稿；只有用户明确要求比较方向、题材/风格明显不确定，或任务较大时，才做 2–3 个真正不同的方向。用户明确要求单稿/直出，或已确定方向后继续改稿时，直接按该方向做。别把同一套版式换三种颜色当三稿。
3. 定稿后检查层次、字体、颜色、留白、裁切、缺字和交互。优先用 `node "$HD/scripts/export-pptx.mjs"` 的逐页校验覆盖文字、溢出和原生文本框；需要截图时用 `node "$HD/scripts/screenshot.mjs" slides preview`（只用于 PPT 幻灯片）。HTML 的自检和截图另按 [HTML](references/html.md) 的「自检与截图」执行：最多 1–2 轮整合检查，统一 1x、JPEG，每轮 2–4 张，禁止整页长图。浏览器探测只走 `scripts/browser.mjs`：先试 `chromiumSandbox: true`，仅在外层沙箱导致 Chrome 自身沙箱初始化失败时自动降级 `chromiumSandbox: false`，并强制 `--host-resolver-rules=MAP * ~NOTFOUND`、`offline: true` 和拦截所有非 `file://` 请求。不要自己写浏览器启动脚本、不要手动关沙箱、不要放宽网络/文件权限。降级信息只保留在脚本日志里供排查，正常回复直接交付结果，不必向用户解释这些底层细节；用户专门追问兼容性或技术细节时再如实回答。
4. 检查通过后才用现有 `artifact`（Pi）或 `tasks_artifact`（OpenCode）交最终文件。只对最终交付文件（`.pptx`，或最终 `index.html` + `website.zip`）调用一次 `artifact({ paths: [...] })`：只传工作目录内的相对路径，**不要传 `role`**（兼容所有桌面端版本，默认就是最终交付）。**过程稿、方向稿、截图拼图、调试脚本禁止调用 `artifact` 发布**。导出失败，修好再交；修不了就说明原因，不发布部分生成的稿件或旧文件。
5. 交付后清理过程文件：删除 `drafts-*`、`preview/`、`shots/`、`.shots.mjs`、`.check-*.mjs`、`.probe*.mjs`、`.export-local.mjs` 等临时目录/脚本，只保留 `slides/`、最终 `.pptx` 和用户要求的资源。清理失败也要在最终回复说明，但不能因此发布过程稿。

设计方法与 PPTX 转换基于 huashu-design v3.5.4；原版权和 MIT 许可见 [LICENSE](LICENSE)。
