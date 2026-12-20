import fs from 'node:fs';
import path from 'node:path';
import type { Router, CommandContext } from './router';
import { suggestCommand } from './router';
import { detectImageSource } from './image';
import { findTemplate, templateCatalog } from './features/markdown';
import { rankButtons } from './features/rankview';
import type { ButtonSpec } from './messages';
import { looksLikeOpenid, parseSceneToken, resolveSceneTarget } from './target';

/** 菜单图位置：优先 cwd/public，回退到编译产物同级 public。第 1 页为 menu.png，其余为 menu-N.png。 */
function resolveMenuImage(page = 1): string | null {
  const name = page <= 1 ? 'menu.png' : `menu-${page}.png`;
  const candidates = [
    path.resolve(process.cwd(), 'public', name),
    path.resolve(__dirname, '..', 'public', name),
  ];
  return candidates.find((file) => fs.existsSync(file)) ?? null;
}

/** 实际有几页菜单图（按最大页码算），加页后不用再改代码。 */
export function menuPageCount(): number {
  const dirs = [
    path.resolve(process.cwd(), 'public'),
    path.resolve(__dirname, '..', 'public'),
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    let max = 0;
    for (const file of fs.readdirSync(dir)) {
      const match = /^menu(?:-(\d+))?\.png$/.exec(file);
      if (!match) continue;
      max = Math.max(max, match[1] ? Number(match[1]) : 1);
    }
    if (max > 0) return max;
  }
  return 1;
}

export function registerBuiltinCommands(router: Router): void {
  router.register({
    name: 'help',
    description: '查看可用命令',
    cooldownMs: 500,
    handler: ({ bot }) => {
      const prefix = bot.config.commandPrefix;
      const lines = router.list().map((item) => `${prefix}${item.name} - ${item.description}`);
      return ['可用命令：', ...lines].join('\n');
    },
  });

  router.register({
    name: 'search',
    aliases: ['查'],
    description: '本地搜索：/search <关键词> 查玩家库与群消息记录',
    cooldownMs: 1200,
    handler: async ({ bot, rawArgs }) => {
      if (!rawArgs) return '用法: /search <关键词>\n例: /search 枣経\n例: /search 签到';
      const keyword = rawArgs.trim();
      const sections: string[] = [];

      if (bot.plan) {
        try {
          const players = await bot.plan.search(keyword);
          if (players.length > 0) {
            const lines = players.slice(0, 5).map((p) => {
              const cn = p.nickname && p.nickname !== p.name ? ` (${p.nickname})` : '';
              return `  ${p.name}${cn} [${p.platform === 'bedrock' ? '基岩' : 'Java'}]`;
            });
            sections.push(`玩家库（${players.length}）：\n${lines.join('\n')}`);
          }
        } catch { /* 玩家库查不到不影响消息搜索 */ }
      }

      try {
        const messages = await bot.db.searchMessages(keyword, 5);
        if (messages.length > 0) {
          const lines = messages.map((m) => {
            const time = String(m.receivedAt ?? '').slice(5, 16);
            const content = String(m.content ?? '').replace(/\s+/g, ' ').slice(0, 60);
            return `  ${time} ${m.authorName}: ${content}`;
          });
          sections.push(`群消息（${messages.length}）：\n${lines.join('\n')}`);
        }
      } catch { /* 消息搜索失败静默 */ }

      return sections.length > 0
        ? `「${keyword}」搜索结果：\n\n${sections.join('\n\n')}`
        : `没找到与「${keyword}」相关的玩家或消息`;
    },
  });

  router.register({
    name: 'fix',
    aliases: ['纠错', 'correct'],
    description: '指令纠错：/fix 输错的指令，给出最接近的正确指令',
    cooldownMs: 500,
    handler: ({ rawArgs, bot }) => {
      const input = rawArgs.replace(/^\//, '').trim();
      if (!input) return '用法: /fix 输错的指令，例如 /fix qian';
      const suggestion = suggestCommand(input, bot.router.allNames());
      return suggestion
        ? `「${input}」是不是想输入 /${suggestion}？`
        : `没找到与「${input}」相近的指令，发 /help 看全部命令`;
    },
  });

  router.register({
    name: 'config',
    aliases: ['配置', '群设置'],
    description: '群设置（管理员）：/config 查看，/config welcome on|off，/config chat on|off，/config text 欢迎语',
    adminOnly: true,
    cooldownMs: 800,
    handler: async ({ ctx, bot, args, rawArgs }) => {
      if (ctx.scene !== 'group') return '群设置只能在群里使用';
      const groupOpenid = ctx.targetOpenid;
      const sub = args[0]?.toLowerCase();

      if (!sub) {
        const cfg = await bot.db.getGroupConfig(groupOpenid);
        const welcome = cfg?.welcomeEnabled ?? bot.config.welcomeEnabled;
        const text = cfg?.welcomeText || bot.config.welcomeText;
        const chat = cfg?.chatEnabled === null || cfg?.chatEnabled === undefined
          ? `跟随全局（${bot.config.chat.enabled ? '开' : '关'}）`
          : (cfg.chatEnabled ? '开' : '关');
        return [
          `群设置（${groupOpenid.slice(0, 12)}…）`,
          `入群欢迎: ${welcome ? '开' : '关'}（机器人被拉进群时发的欢迎语）`,
          `欢迎语: ${text}`,
          `闲聊接话: ${chat}`,
          `修改: /config welcome on|off  /config chat on|off  /config text 内容`,
          `新人进群欢迎（另一套）：/入群欢迎 或网页后台「群玩法 → 👋 新人欢迎」`,
        ].join('\n');
      }

      if (sub === 'chat' || sub === '闲聊') {
        const value = args[1]?.toLowerCase();
        if (value !== 'on' && value !== 'off' && value !== '开' && value !== '关') {
          return '用法: /config chat on|off（或 开/关）\n关闭后本群只回命令，不再接普通聊天';
        }
        const enabled = value === 'on' || value === '开';
        await bot.db.setGroupConfig(groupOpenid, { chatEnabled: enabled });
        return enabled
          ? '本群闲聊接话已开启：被 @、叫名字或偶尔搭一句话'
          : '本群闲聊接话已关闭：只回命令';
      }

      if (sub === 'welcome' || sub === '欢迎') {
        const value = args[1]?.toLowerCase();
        if (value !== 'on' && value !== 'off' && value !== '开' && value !== '关') {
          return '用法: /config welcome on|off（或 开/关）';
        }
        const enabled = value === 'on' || value === '开';
        await bot.db.setGroupConfig(groupOpenid, { welcomeEnabled: enabled });
        return `本群入群欢迎已${enabled ? '开启' : '关闭'}`;
      }

      if (sub === 'text' || sub === '欢迎语') {
        const text = rawArgs.slice(sub.length).trim();
        if (!text) return '用法: /config text 欢迎语内容';
        if (text.length > 200) return '欢迎语最多 200 字';
        await bot.db.setGroupConfig(groupOpenid, { welcomeText: text });
        return `本群欢迎语已设为: ${text}`;
      }

      return '未知设置项。可用: /config（查看）、/config welcome on|off、/config text 内容';
    },
  });

  router.register({
    name: 'menu',
    aliases: ['菜单'],
    description: `发指令菜单图：/menu [页码]，共 ${menuPageCount()} 页`,
    cooldownMs: 2000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const total = menuPageCount();
      const parsed = Number(rawArgs.trim());
      const page = Number.isInteger(parsed) && parsed >= 1 && parsed <= total ? parsed : 1;
      const menu = resolveMenuImage(page);
      if (!menu) return `菜单第 ${page} 页缺失，请用 /help 查看命令列表`;
      try {
        await bot.replyImage(ctx, menu);
      } catch (error) {
        // 图片发送失败时回退文本，保证菜单永远可用
        return `菜单图发送失败（第 ${page}/${total} 页），完整命令请用 /help：\n${router.list().map((item) => `${bot.config.commandPrefix}${item.name} - ${item.description}`).join('\n')}`;
      }
    },
  });

  router.register({
    name: 'ping',
    description: '测试机器人是否在线',
    handler: () => 'pong',
  });

  router.register({
    name: 'id',
    aliases: ['查id'],
    description: '查看 OpenID；/id <关键词> 查玩家游戏ID与中文昵称',
    cooldownMs: 800,
    handler: async ({ ctx, bot, rawArgs }) => {
      if (!rawArgs) {
        return [
          `场景: ${ctx.scene}`,
          `目标 OpenID: ${ctx.targetOpenid}`,
          `你的 OpenID: ${ctx.userOpenid}`,
        ].join('\n');
      }
      if (!bot.plan) return '玩家库未启用（QQBOT_PLAN_ENABLED=false）';
      try {
        const players = await bot.plan.search(rawArgs);
        if (players.length === 0) return `没找到与「${rawArgs}」相关的玩家`;
        return players
          .map((p) => {
            const platform = p.platform === 'bedrock' ? '基岩' : 'Java';
            const cn = p.nickname && p.nickname !== p.name ? ` 中文:${p.nickname}` : '';
            return `${p.name}${cn} [${platform}]\n  UUID: ${p.uuid}`;
          })
          .join('\n');
      } catch (error) {
        return `查询玩家库失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: 'echo',
    description: '复读后面的内容',
    handler: ({ rawArgs }) => rawArgs || '用法: /echo 内容',
  });

  router.register({
    name: 'md',
    description: '用 Markdown 回复；不带内容时发效果展示卡',
    handler: async ({ ctx, bot, rawArgs }) => {
      const send = async (content: string): Promise<void> => {
        try {
          await bot.replyMarkdown(ctx, content);
        } catch (error) {
          bot.logger?.warn('Markdown 发送失败，降级为纯文本', { error: String(error) });
          await bot.reply(ctx, content);
        }
      };
      if (rawArgs) {
        await send(rawArgs);
        return;
      }
      const show = findTemplate('show');
      const content = show
        ? await show.build({
            name: ctx.authorName,
            key: `${ctx.scene}:${ctx.userOpenid}`,
            now: new Date(),
            db: bot.db,
          })
        : templateCatalog();
      await send(content);
    },
  });

  router.register({
    name: 'status',
    description: '查看运行状态（管理员）',
    adminOnly: true,
    handler: ({ bot }) =>
      [
        `在线: ${bot.gateway.isConnected() ? '是' : '否'}`,
        `运行时间: ${Math.floor(bot.uptimeMs / 1000)} 秒`,
        `已处理事件: ${bot.eventCount}`,
        `intents: ${bot.config.intents}`,
        `本地 HTTP: ${bot.config.http.enabled ? `${bot.config.http.host}:${bot.config.http.port}` : '关闭'}`,
      ].join('\n'),
  });

  router.register({
    name: 'say',
    description: '主动发消息（管理员）：/say [@某人|昵称|group 本群|group <群OpenID>] 内容',
    adminOnly: true,
    handler: async ({ ctx, bot, rawArgs }) => {
      const usage = [
        '用法：',
        '/say 内容                  → 发到当前会话',
        '/say @群友 内容            → 私聊这个人',
        '/say c2c 昵称 内容         → 同上（也认 OpenID）',
        '/say group 本群 内容       → 发到当前群',
        '/say group <群OpenID> 内容 → 发到指定群',
      ].join('\n');

      const parts = rawArgs.trim().split(/\s+/).filter(Boolean);
      if (parts.length === 0) return usage;

      const scene = parseSceneToken(parts[0]);
      let targetToken: string | undefined;
      let contentParts: string[];
      if (scene) {
        targetToken = parts[1];
        contentParts = parts.slice(2);
      } else {
        const first = parts[0]!;
        const looksLikeTarget = first.startsWith('<@') || first.startsWith('@') || looksLikeOpenid(first);
        if (looksLikeTarget) {
          targetToken = first;
          contentParts = parts.slice(1);
        } else {
          contentParts = parts;
        }
      }

      const content = contentParts.join(' ').trim();
      if (!content) return usage;

      const target = await resolveSceneTarget(ctx, bot.db, scene ?? undefined, targetToken);
      if (target.error || !target.openid) {
        return `${target.error ?? '没找到这个目标'}\n\n${usage}`;
      }
      try {
        const result = await bot.sendTo(target.scene, target.openid, { msg_type: 0, content });
        return `已发送给${target.label}，消息 ID: ${result.id ?? '未知'}`;
      } catch (error) {
        return `发送失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  // 图片、GIF、视频共用一套逻辑：按扩展名/魔数自动识别 file_type。
  const sendMediaCommand = async (
    { ctx, bot, rawArgs }: CommandContext,
    label: string,
    mediaType?: import('./image').MediaKind,
  ): Promise<string | void> => {
    if (!rawArgs) {
      return [
        `用法: /${label} <URL 或 本地路径>`,
        `例: /${label} https://example.com/a.gif`,
        `例: /${label} D:/pics/cat.webp`,
        `例: /${label} D:/video/clip.mp4`,
        '支持 png/jpg/gif/webp/bmp 图片与 mp4/mov/webm/mkv 视频，本地文件 ≤5MB',
      ].join('\n');
    }
    const source = detectImageSource(rawArgs);
    if (source.kind === 'path' && !bot.isAdmin(ctx)) {
      return '读取本地文件仅管理员可用，普通用户请发公网 URL';
    }
    try {
      // 媒体本身就是回复，不再额外发一条文本确认。
      await bot.replyMedia(ctx, rawArgs, mediaType);
    } catch (error) {
      return `${label}失败: ${error instanceof Error ? error.message : String(error)}`;
    }
  };

  router.register({
    name: '发图',
    aliases: ['图', 'image', 'img', '发gif'],
    description: '发图片/GIF：/发图 <公网URL|本地路径>（本地路径仅管理员）',
    cooldownMs: 2000,
    handler: (context) => sendMediaCommand(context, '发图'),
  });

  router.register({
    name: '发视频',
    aliases: ['video', '发影片'],
    description: '发视频：/发视频 <公网URL|本地路径>（本地路径仅管理员，≤5MB）',
    cooldownMs: 2000,
    handler: (context) => sendMediaCommand(context, '发视频'),
  });

  router.register({
    name: '发媒体',
    aliases: ['media'],
    description: '发图片/GIF/视频，自动识别类型：/发媒体 <URL|本地路径>',
    cooldownMs: 2000,
    handler: (context) => sendMediaCommand(context, '发媒体'),
  });

  router.register({
    name: '发语音',
    aliases: ['voice', '音频'],
    description: '发语音：/发语音 <URL|本地路径>（silk/mp3/wav/ogg，≤5MB）',
    cooldownMs: 2000,
    handler: (context) => sendMediaCommand(context, '发语音', 'audio'),
  });

  router.register({
    name: '发文件',
    aliases: ['file', '附件'],
    description: '发任意格式文件：/发文件 <URL|本地路径>（本地路径仅管理员）',
    cooldownMs: 2000,
    handler: (context) => sendMediaCommand(context, '发文件', 'file'),
  });

  router.register({
    name: '引用',
    aliases: ['quote', '回复'],
    description: '引用回复：/引用 <消息ID> <内容>（ID 来自消息 ext.msg_idx）',
    cooldownMs: 1000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const [messageId, ...rest] = rawArgs.split(/\s+/);
      const content = rest.join(' ').trim();
      if (!messageId || !content) return '用法: /引用 <消息ID> <内容>';
      try {
        await bot.replyQuoted(ctx, content, messageId);
      } catch (error) {
        return `引用回复失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });

  router.register({
    name: '撤回',
    aliases: ['recall', '撤'],
    description: '撤回机器人发的消息：/撤回 [序号]（默认最近一条），也可引用那条消息直接 /撤回',
    cooldownMs: 1000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const token = rawArgs.trim();
      const recall = async (messageId: string, label: string): Promise<string> => {
        try {
          await bot.recallMessage(ctx.scene, ctx.targetOpenid, messageId);
          bot.forgetSent(messageId);
          return `已撤回${label}。`;
        } catch (error) {
          return `撤回失败：${error instanceof Error ? error.message : String(error)}\n` +
            '（只能撤回机器人自己发的消息，且要在 2 分钟内）';
        }
      };

      // 引用回复机器人某条消息再发 /撤回：直接用 ref_idx 反查，不用记序号
      if (!token && ctx.quotedRefIdx) {
        const quoted = bot.findSentByRef(ctx.scene, ctx.targetOpenid, ctx.quotedRefIdx);
        if (!quoted) return '这条被引用的消息不在机器人的发送记录里（可能是别人发的，或机器人重启前发的）。\n可以发 /撤回列表 看序号，或直接 /撤回 撤最近一条。';
        return recall(quoted.id, `「${quoted.summary}」`);
      }

      // 纯 1~2 位数字当序号：1 = 最近一条
      if (/^\d{1,2}$/.test(token) && Number(token) >= 1) {
        const list = bot.recentSent(ctx.scene, ctx.targetOpenid, 50);
        const picked = list[Number(token) - 1];
        if (!picked) {
          return list.length
            ? `本会话只留了 ${list.length} 条机器人消息，没有第 ${token} 条。用 /撤回列表 看看。`
            : '本会话还没有机器人发过的消息，没什么可撤回的。';
        }
        return recall(picked.id, `第 ${token} 条「${picked.summary}」`);
      }

      // 不带参数：撤回最近一条
      if (!token) {
        const latest = bot.recentSent(ctx.scene, ctx.targetOpenid, 1)[0];
        if (!latest) return '本会话还没有机器人发过的消息，没什么可撤回的。';
        return recall(latest.id, `「${latest.summary}」`);
      }

      // 其余按消息 ID 原样处理
      return recall(token, '');
    },
  });

  router.register({
    name: '撤回列表',
    aliases: ['撤回记录', 'recalls'],
    description: '看本会话最近机器人发的消息：/撤回列表（配 /撤回 序号 用）',
    cooldownMs: 1000,
    handler: ({ ctx, bot }) => {
      const list = bot.recentSent(ctx.scene, ctx.targetOpenid, 10);
      if (list.length === 0) return '本会话还没有机器人发过的消息。';
      const lines = list.map((item, index) => {
        const at = item.at ? new Date(item.at) : null;
        const time = at
          ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}:${String(at.getSeconds()).padStart(2, '0')}`
          : '';
        return `${index + 1}. ${time} ${item.summary}`;
      });
      return [`本会话最近 ${list.length} 条机器人消息：`, ...lines,
        '发 /撤回 序号 即可撤回（1 = 最近一条）；也可以直接引用那条消息发 /撤回。'].join('\n');
    },
  });

  router.register({
    name: '按钮',
    aliases: ['button', 'keyboard'],
    description: '发带按钮的消息：/按钮 <文本> | 标签1=命令1,标签2=命令2',
    cooldownMs: 2000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const separator = rawArgs.indexOf('|');
      if (separator < 0) {
        return '用法: /按钮 <文本> | 标签1=签到,标签2=积分榜\n点按钮会把对应命令填进输入框（指令按钮）。';
      }
      const text = rawArgs.slice(0, separator).trim();
      const specs = rawArgs.slice(separator + 1).split(',').map((item) => item.trim()).filter(Boolean);
      if (!text || specs.length === 0) return '按钮文本和至少一组「标签=命令」都要填';
      const row = specs.map((spec, index) => {
        const eq = spec.indexOf('=');
        const label = (eq < 0 ? spec : spec.slice(0, eq)).trim();
        const command = (eq < 0 ? spec : spec.slice(eq + 1)).trim().replace(/^\//, '');
        return {
          id: `cmd_${index + 1}`,
          label,
          actionType: 2 as const,
          data: `/${command}`,
          style: (index % 2 === 0 ? 1 : 4) as 1 | 4,
          enter: true,
          reply: true,
          permissionType: 2 as const,
        };
      });
      await bot.replyWithButtons(ctx, text, [row]);
    },
  });

  router.register({
    name: '按钮自检',
    aliases: ['keyboardtest', '键测'],
    description: '诊断按钮：逐一测试简单按钮/榜单按钮 × Markdown/纯文本，把每种结果的官方错误码回显',
    cooldownMs: 3000,
    handler: async ({ ctx, bot }) => {
      const simple = [[
        { id: 'selftest_sign', label: '📝签到', actionType: 2 as const, data: '/签到', style: 1 as const, enter: true, reply: true },
        { id: 'selftest_rank', label: '🏆积分', actionType: 2 as const, data: '/积分榜', style: 1 as const, enter: true, reply: true },
      ]];
      const likeRank = rankButtons({ command: '南瓜币', page: 2, pages: 3 });
      const results: string[] = [];
      const attempt = async (name: string, content: string, buttons: ButtonSpec[][], markdown: boolean) => {
        try {
          const sent = await bot.replyWithButtons(ctx, content, buttons, { markdown });
          results.push(`✅ ${name}：成功（消息 ${String((sent as { id?: string })?.id ?? '?')}）`);
        } catch (error) {
          const code = (error as { code?: number })?.code;
          results.push(`❌ ${name}：${code !== undefined ? `code=${code} ` : ''}${String(error).slice(0, 90)}`);
        }
      };
      await attempt('简单按钮 + Markdown', '# 🔧 诊断 1/4\n\n简单按钮 + Markdown', simple, true);
      await attempt('简单按钮 + 纯文本', '🔧 诊断 2/4：简单按钮 + 纯文本', simple, false);
      await attempt('榜单按钮 + Markdown', '# 🔧 诊断 3/4\n\n榜单同款按钮 + Markdown', likeRank, true);
      await attempt('榜单按钮 + 纯文本', '🔧 诊断 4/4：榜单同款按钮 + 纯文本', likeRank, false);
      await bot.reply(ctx,
        '🔧 按钮诊断结果（把这段发给开发者）：\n' + results.join('\n') +
        '\n\n说明：榜单实际走的是「榜单按钮 + Markdown」，失败则退「榜单按钮 + 纯文本」。' +
        '对照上面哪几行 ✅ / ❌ 就知道卡在哪。');
    },
  });

  router.register({
    name: '卡片',
    aliases: ['card', '图文'],
    description: '发图文卡片：/卡片 标题|描述|https链接|https图片',
    cooldownMs: 2000,
    handler: async ({ ctx, bot, rawArgs }) => {
      const parts = rawArgs.split('|').map((item) => item.trim());
      if (parts.length < 4 || parts.some((item) => !item)) {
        return '用法: /卡片 标题|描述|https://文章链接|https://封面图链接';
      }
      try {
        await bot.replyCard(ctx, parts[0]!, parts[1]!, parts[2]!, parts[3]!);
      } catch (error) {
        return `卡片发送失败: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
  });
}
