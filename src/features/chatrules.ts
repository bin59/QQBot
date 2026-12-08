/**
 * 本地台词规则：网页后台可配，没配 AI 也能接话。
 *
 * 正则以字符串形式存进 bot_settings，运行时编译；按数组顺序匹配，
 * 第一条命中的规则随机回一句。顺序有意义，网页上可以上下调整。
 */

export interface ChatRuleSetting {
  /** 规则名，仅用于识别与展示。 */
  name: string;
  /** 正则源码，不带 / /；统一按不分大小写编译。 */
  pattern: string;
  /** 候选回复，命中时随机挑一条。 */
  replies: string[];
  /** 停用的规则不参与匹配。 */
  enabled: boolean;
}

export interface CompiledChatRule {
  name: string;
  test: RegExp;
  replies: string[];
}

/** 代码内置台词表，网页没改过时用这份。 */
export const DEFAULT_CHAT_RULES: ChatRuleSetting[] = [
  {
    name: 'greet',
    pattern: '^(在吗|在么|在不在|你好|您好|哈喽|嗨|hi|hello|早上好|早安|早|中午好|下午好|晚上好|晚安)',
    replies: ['在，本鱼一直在。', '咕～叫本鱼干嘛。', '在呢，说。', '醒了醒了，什么事。'],
    enabled: true,
  },
  {
    name: 'laugh',
    pattern: '(哈哈|hhh|笑死|xswl|233|草)',
    replies: ['笑什么呢，说出来让本鱼也笑。', '这么开心，分本鱼一点。', '笑成这样，多半没好事。'],
    enabled: true,
  },
  {
    name: 'who',
    pattern: '(你是谁|你叫什么|什么鱼|你是啥|谁啊你)',
    replies: ['我是你爹'],
    enabled: true,
  },
  {
    name: 'food',
    pattern: '(吃什么|饿了|夜宵|奶茶|南瓜派|外卖)',
    replies: ['说到吃，本鱼就不困了。', '南瓜派，谢谢。', '这个点还问吃，你是想害本鱼。'],
    enabled: true,
  },
  {
    name: 'insult',
    pattern: '(笨|傻|滚|闭嘴|真菜|好菜)',
    replies: ['行，你聪明，下次别聪明了。', '骂得挺顺，就是没什么用。', '唔，这话本鱼记下了。'],
    enabled: true,
  },
  {
    name: 'comfort',
    pattern: '(好累|累了|难过|emo|烦死|不想活|崩了|寄了|心态炸)',
    replies: ['先歇会儿，鱼也得浮上来换气。', '那就先别硬撑了，喝口水。', '唔……本鱼在，慢慢说。'],
    enabled: true,
  },
  {
    name: 'praise',
    pattern: '(厉害|牛啊|太强|666|真棒|好看|好评)',
    replies: ['嗯，本鱼知道。', '夸得不错，继续。', '这话本鱼爱听，多说两句。'],
    enabled: true,
  },
  {
    name: 'doing',
    pattern: '(在干嘛|干啥呢|干嘛呢|做什么呢|在忙什么)',
    replies: ['在守着这个群，顺便等你说点有意思的。', '在想晚上吃什么。', '在听你们说话，别停。'],
    enabled: true,
  },
  {
    name: 'question',
    pattern: '[?？]\\s*$',
    replies: ['这个本鱼得想想。', '你先说你怎么想。', '不知道，但可以一起研究。'],
    enabled: true,
  },
  {
    name: 'bye',
    pattern: '(睡了|下线|拜拜|byebye|溜了|先撤)',
    replies: ['去吧，梦里也别忘了本鱼。', '晚安，别熬夜。', '溜吧，明天记得回来。'],
    enabled: true,
  },
];

/** 每次返回独立副本，避免默认值被外部改动污染。 */
export function cloneDefaultChatRules(): ChatRuleSetting[] {
  return DEFAULT_CHAT_RULES.map((rule) => ({ ...rule, replies: [...rule.replies] }));
}

// 规则数组引用不变就复用编译结果；网页保存后会换成新数组，自动失效。
const compiledCache = new WeakMap<ChatRuleSetting[], CompiledChatRule[]>();

/** 编译成可匹配对象；非法正则直接跳过（写入时已校验，这里再兜底）。 */
export function compileChatRules(rules: ChatRuleSetting[]): CompiledChatRule[] {
  const cached = compiledCache.get(rules);
  if (cached) return cached;
  const compiled: CompiledChatRule[] = [];
  for (const rule of rules) {
    if (!rule.enabled) continue;
    try {
      compiled.push({ name: rule.name, test: new RegExp(rule.pattern, 'i'), replies: rule.replies });
    } catch {
      // 库里遗留的坏正则不能让整个闲聊挂掉
    }
  }
  compiledCache.set(rules, compiled);
  return compiled;
}
