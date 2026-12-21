/**
 * 恋爱模拟「心动物语」纯规则层：可攻略角色、分章剧情、选项、数值与结局判定。
 *
 * 全部是本文件内的静态数据 + 纯函数，不碰数据库、不碰机器人，方便单测。
 * 存档与命令在 `src/features/love.ts`，落库在 `src/db.ts` 的 `love_saves` 表。
 *
 * 玩法：选角色 → 逐章推进（每章 2~3 个选项，点按钮或 /心动物语 选 N）→ 三章走完按
 * 「好感 affection / 信任 trust / 心动 heart」三项判结局（TRUE / GOOD / BAD）。
 * 剧情里还能 /心动物语 说 <任意文字> 自由互动，命中角色关键词会有额外反应和小幅加分。
 */

/** 三个数值维度。 */
export interface LoveStats {
  affection: number;
  trust: number;
  heart: number;
}

/** 一个选项：文案 + 数值变化 + 一句话即时反馈。 */
export interface LoveChoice {
  label: string;
  effects: Partial<LoveStats>;
  /** 选择后旁白/角色回应。 */
  reply: string;
}

/** 一章剧情：场景描写 + 选项。 */
export interface LoveScene {
  title: string;
  text: string;
  choices: LoveChoice[];
}

/** 结局类型。 */
export type LoveEndingTier = 'true' | 'good' | 'bad';

export interface LoveEnding {
  tier: LoveEndingTier;
  name: string;
  text: string;
}

/** 可攻略角色。 */
export interface LoveCharacter {
  id: string;
  name: string;
  emoji: string;
  /** 一句话人设。 */
  tagline: string;
  /** 关键词 → 自由互动时的回应；命中给一点心动。 */
  keywords: string[];
  idleReply: string;
  scenes: LoveScene[];
  endings: Record<LoveEndingTier, LoveEnding>;
}

export const LOVE_STATS_ZERO: LoveStats = { affection: 0, trust: 0, heart: 0 };

/** 三项合计，用于结局门槛。 */
export function loveTotal(stats: LoveStats): number {
  return Math.max(0, stats.affection) + Math.max(0, stats.trust) + Math.max(0, stats.heart);
}

// ======================= 角色与剧情 =======================

export const LOVE_CHARACTERS: readonly LoveCharacter[] = [
  {
    id: 'xingye',
    name: '星野',
    emoji: '🌌',
    tagline: '沉默的观星者 · 塔罗与夜空的少年',
    keywords: ['星星', '夜空', '塔罗', '月亮', '安静', '宇宙', '星'],
    idleReply: '星野抬眼看了你一下，又望回夜空：「……风挺安静的。你也觉得吗？」',
    scenes: [
      {
        title: '第一章 · 天台上的相遇',
        text: '深夜的天台，星野一个人架着望远镜。你走过去，他没有回头，只是把旁边的折叠凳踢向你这边——像是早就料到你会来。\n「今天&M射手座流星雨，每小时六十颗。」他顿了顿，「……要看的话，别说话。」',
        choices: [
          { label: '安静坐到他身边，一起看', effects: { trust: 2, heart: 1 }, reply: '你们并肩看了很久。流星划过时，他极轻地「嗯」了一声——那是他今天说过最长的一句。' },
          { label: '问他望远镜多少钱', effects: { affection: 1 }, reply: '「借的。」他简短地答，然后把望远镜往你那边推了推，示意你自己看。' },
          { label: '大声说"好无聊啊"', effects: { heart: -1 }, reply: '他皱了皱眉，把望远镜收了起来：「那……你上去吧。」天台突然变得很冷。' },
        ],
      },
      {
        title: '第二章 · 一张逆位的牌',
        text: '第二天，他破天荒地在教室等你，手里捏着一张塔罗牌。「我昨晚抽的。」是逆位的恋人。「牌面说，有人会犹豫。」他盯着你，「我在想那个人是不是——算了。」',
        choices: [
          { label: '接过牌，说"犹豫的人可能是你"', effects: { heart: 2, affection: 1 }, reply: '他愣住，耳尖微微发红，把牌塞进你手心：「……那这张，你替我收着。」' },
          { label: '说"塔罗只是心理暗示啦"', effects: { trust: 1 }, reply: '「也许吧。」他把牌收进口袋，「但我不想把它当暗示。」说完就走了。' },
          { label: '大笑说"你信这个？"', effects: { heart: -1, trust: -1 }, reply: '他沉默地把牌收好，之后一整周都没有再主动找你。' },
        ],
      },
      {
        title: '第三章 · 最后的流星',
        text: '又在天台。他说这是今晚最后一颗流星了，然后问：「如果许一个愿望，你希望是什么？」夜风把他的头发吹乱，他看起来比任何时候都紧张。',
        choices: [
          { label: '说"希望那个人不再犹豫"', effects: { heart: 2, trust: 1, affection: 1 }, reply: '他猛地转过头，眼睛里有流星的光。良久，他轻轻说：「……已经不犹豫了。」' },
          { label: '说"许愿要自己实现才不算白许"', effects: { trust: 2 }, reply: '他笑了——你第一次见他笑。「嗯，那我许一个能实现的。」他看向了你。' },
          { label: '说"我想许愿考试及格"', effects: { affection: 1 }, reply: '他扶额，无奈地叹气：「……你啊。」但肩膀明显松了下来。' },
        ],
      },
    ],
    endings: {
      true: { tier: 'true', name: '流星为你停留', text: '你们把望远镜搬到了一起。他说以后每一场流星雨都要和你一起看——「一个人的夜空太冷了。」多年以后你仍记得那晚，逆位的恋人牌，被你一直收在抽屉最里层。' },
      good: { tier: 'good', name: '并肩的夜色', text: '你们成了很好的朋友，偶尔也会在深夜并肩看星星。有些话他没说出口，但你知道他记得每一个和你一起的夜晚。' },
      bad: { tier: 'bad', name: '各自的天台', text: '流星雨结束后，天台又只剩他一个人。你们偶尔碰面会点头致意，但那张塔罗牌，他再也没拿出来过。' },
    },
  },
  {
    id: 'lizi',
    name: '栗子',
    emoji: '🌰',
    tagline: '温柔迷糊的甜品部少女 · 烘焙与糖炒栗子',
    keywords: ['栗子', '甜', '蛋糕', '烘焙', '派', '吃', '糖', '点心'],
    idleReply: '栗子探头探脑：「你闻到没有？好像有刚出炉的蒙布朗味道！我们去看看嘛！」',
    scenes: [
      {
        title: '第一章 · 烤焦的蒙布朗',
        text: '甜品部活动室里，栗子端出一盘边缘微焦的栗子蒙布朗，紧张地看着你：「第一次做……外形有点丑，你会嫌弃吗？」',
        choices: [
          { label: '尝一口："焦香才好吃"', effects: { heart: 2, affection: 1 }, reply: '她愣了一下，随即笑得眼睛弯成月牙：「真的吗！那、那以后我多做一点，都给你留着！」' },
          { label: '笑着说"看起来很可爱"', effects: { affection: 1 }, reply: '她脸微微一红，小声嘀咕：「可爱……是说蛋糕还是说我呀……」' },
          { label: '皱眉："有点糊了吧"', effects: { heart: -2, trust: -1 }, reply: '她低下头把盘子收回去：「……嗯，下次我会注意的。」那天她没再抬头。' },
        ],
      },
      {
        title: '第二章 · 糖炒栗子的雨夜',
        text: '秋夜突然降温，栗子抱着一袋糖炒栗子站在楼下，鼻尖冻得红红的：「路过顺手买的……你快拿一颗暖暖手。」',
        choices: [
          { label: '把外套披到她肩上："一起分着吃"', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她缩在带着你温度的外套里，剥开一颗栗子递到你嘴边：「这颗最甜，给你。」' },
          { label: '接过袋子，说"我送你回去"', effects: { trust: 2 }, reply: '她点点头，跟在你半步之后，小声说：「其实……我绕了远路才过来的。」' },
          { label: '说"我不爱吃这个"', effects: { heart: -1, trust: -1 }, reply: '她抱着纸袋往后退了半步：「……这样啊，那我自己吃好了。」' },
        ],
      },
      {
        title: '第三章 · 便当里的心意',
        text: '午休，栗子递给你一个系着蝴蝶结的便当盒，脸红红的：「我、我做多了！你帮我吃掉好不好？」盒子里是心形的小栗子糕。',
        choices: [
          { label: '认真吃完，说"这是我吃过最好吃的"', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她整张脸都亮了起来，抱着空盒子原地转了半圈：「明天还给你做！」' },
          { label: '说"谢谢，不过下次别做心形了"', effects: { trust: 1 }, reply: '她吐了吐舌头：「谁、谁做的是心形啦！是……是模具坏了！」' },
          { label: '说"甜的吃多了会腻"', effects: { heart: -2 }, reply: '她失落地抱住便当盒：「……那我自己吃。」眼里的光暗了下去。' },
        ],
      },
    ],
    endings: {
      true: { tier: 'true', name: '每天的栗子糕', text: '从此你的便当盒里每天都有一块心形小栗子糕，蝴蝶结的颜色天天不同。她说要集齐一百种，然后……「然后就有理由一直一直给你做下去了！」' },
      good: { tier: 'good', name: '甜甜的搭档', text: '你们成了形影不离的甜品搭子，甜品部活动、秋日市集都有她的身影。日子像糖炒栗子一样，暖，且踏实。' },
      bad: { tier: 'bad', name: '渐远的甜香', text: '后来活动室里再没有栗子的甜香。听说她还是每天做很多，只是……不再多做一个了。' },
    },
  },
  {
    id: 'baitao',
    name: '白桃',
    emoji: '🍑',
    tagline: '元气游戏厅少女 · 抓娃娃机与音游高手',
    keywords: ['游戏', '抓娃娃', '音游', '电玩', '奶茶', '比赛', '街机', '赢'],
    idleReply: '白桃正往抓娃娃机里投币，头也不回地招手：「来得正好！快帮我看看，就差一点点——」',
    scenes: [
      {
        title: '第一章 · 抓娃娃机的执念',
        text: '游戏厅里，白桃盯着抓娃娃机最后一枚币，爪子却总是滑落。她抓狂地揉着头发：「都第三十次了！你、你帮我看看角度？」',
        choices: [
          { label: '站到机台旁："往左半格，再按"', effects: { heart: 2, trust: 1 }, reply: '爪子稳稳夹起一只小玩偶。白桃蹦起来击掌：「成功了！你是我的幸运星吧！」' },
          { label: '换我上，一定抓给你', effects: { affection: 2 }, reply: '你一次就抓到了，她抱着玩偶笑得灿烂：「哇——你也太厉害了吧！那……下次还来找你。」' },
          { label: '笑她"手残"', effects: { heart: -2, trust: -1 }, reply: '她把手里的币攥紧，别过头：「……不玩了，没意思。」' },
        ],
      },
      {
        title: '第二章 · 音游对决',
        text: '音游机前，白桃甩着双马尾挑衅：「敢不敢比一局？输的人请喝奶茶！」屏幕亮起，节奏越来越快。',
        choices: [
          { label: '认真打到最后一拍险胜："奶茶我要半糖"', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她鼓着腮帮子去买了奶茶，回来却笑得比谁都开心：「哼，明天再来，我一定会赢！」' },
          { label: '故意漏掉最后一拍："算我输，奶茶请你"', effects: { affection: 2 }, reply: '她一眼看穿，戳了戳你的胳膊：「你放水了吧？……不过谢啦，下次认真打。」' },
          { label: '中途放弃："这种游戏好幼稚"', effects: { heart: -2, trust: -1 }, reply: '她握着手柄愣在原地，好一会儿才说：「……哦，那我们回去吧。」' },
        ],
      },
      {
        title: '第三章 · 编号 07 的娃娃',
        text: '白桃把一只丑萌的限量玩偶塞给你，别过脸：「上次……你有说喜欢这只吧？我、我抓了四十七次。才不是特意给你的。」',
        choices: [
          { label: '抱紧玩偶："我给它起名叫白桃二号"', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她脸"腾"地红了，伸手要抢：「喂！谁准你乱起名字的！」手却停在半空，悄悄弯了嘴角。' },
          { label: '认真说"谢谢你，抓了这么久"', effects: { trust: 2, heart: 1 }, reply: '她挠了挠脸，声音小下去：「也、也没多久啦……反正我手气好。」' },
          { label: '说"这么丑，不如退掉"', effects: { heart: -2, trust: -1 }, reply: '她一把夺回玩偶抱在怀里，眼眶有点红：「……你懂什么。」' },
        ],
      },
    ],
    endings: {
      true: { tier: 'true', name: '常驻双人位', text: '游戏厅角落多了你们的固定双人位，白桃总说那是"最佳攻略席"。每局开始时，她都会朝你伸手：「老搭档，再来一局？」' },
      good: { tier: 'good', name: '最佳队友', text: '你们成了游戏厅有名的搭档，抓到的娃娃堆满了她的柜子。只是每次喝完那杯半糖奶茶，她的话总像还差半句。' },
      bad: { tier: 'bad', name: '未投的最后一枚币', text: '后来那台抓娃娃机前换了人。白桃偶尔经过会停一下，但口袋里的那枚币，始终没有投进去。' },
    },
  },
  {
    id: 'lingyin',
    name: '铃音',
    emoji: '🎧',
    tagline: '安静治愈的音乐社少女 · 耳机与没写完的歌',
    keywords: ['音乐', '歌', '听', '耳机', '吉他', '电台', '旋律', '点歌'],
    idleReply: '铃音坐在窗边，把一只耳机朝你递过来：「这首……前奏很好听。要一起听吗？」',
    scenes: [
      {
        title: '第一章 · 分你一只耳机',
        text: '放学后的音乐教室，铃音低头调着节拍器，见你进来，默默把耳机分了一只递给你：「这首……我循环很久了。想听听看吗？」',
        choices: [
          { label: '认真听完："副歌像傍晚的风"', effects: { heart: 2, trust: 1 }, reply: '她眼睛微微睁大，随即弯起：「对，就是那种感觉。原来你也听得见。」' },
          { label: '说"只要你推荐的都好听"', effects: { affection: 2 }, reply: '她低下头把耳机线绕在指尖，耳尖有点红：「……你这么说，我会当真的。」' },
          { label: '摘下耳机："有点吵"', effects: { heart: -2, trust: -1 }, reply: '她默默把耳机收了回去：「……抱歉，是我没考虑你的喜好。」' },
        ],
      },
      {
        title: '第二章 · 天台上的点歌台',
        text: '广播站征集周三的点歌，铃音把报名表推到你面前：「我写了歌单，但……不敢念出口。你陪我一起去好吗？念错了也没关系。」',
        choices: [
          { label: '陪她进广播室，替她按下播放键', effects: { heart: 2, affection: 1, trust: 1 }, reply: '前奏响起，她的声音轻轻跟着念出歌名：「这首歌，送给陪我来的那个人。」' },
          { label: '说"我陪你练到念顺为止"', effects: { trust: 2, heart: 1 }, reply: '你们在天台练了一遍又一遍。最后她认真地念完，抬头冲你笑了：「有你在，好像就没那么怕了。」' },
          { label: '说"这有什么难的，你自己去吧"', effects: { heart: -2, trust: -1 }, reply: '她攥紧那张报名表，慢慢折了起来：「……好，我自己去。」' },
        ],
      },
      {
        title: '第三章 · 写给你的那一小节',
        text: '音乐教室只剩你们两人，铃音把一张手写简谱夹进你的本子，耳尖通红：「这首还没写完……最后那句，我想等你说完，再填。」',
        choices: [
          { label: '看着她的眼睛说"那我来写最后一句"', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她怔了几秒，然后笑着把笔塞进你手里：「说好了，不许写得太难听。」' },
          { label: '轻声说"这首歌，我想一直听下去"', effects: { heart: 1, trust: 2 }, reply: '她的眼眶微微发亮，用力点了点头：「嗯。那就……一直弹给你听。」' },
          { label: '笑她"歌词还能空着呀"', effects: { heart: -2, trust: -1 }, reply: '她把简谱抽了回去，声音很轻：「……嗯，那算了。」' },
        ],
      },
    ],
    endings: {
      true: { tier: 'true', name: '只为你播放的旋律', text: '那首没写完的歌后来在校园广播里响起。前奏之后，是两个人的声音；副歌的每一拍，都叫你的名字。' },
      good: { tier: 'good', name: '并肩的听众', text: '你们成了音乐教室的常客，一个写歌，一个哼调。有些旋律始终没有填词，但每次响起，她都会看你一眼。' },
      bad: { tier: 'bad', name: '静音之后', text: '音乐教室的节拍器还在一格一格地走着。那页没写完的简谱，被夹在她的乐谱本里，渐渐泛了黄。' },
    },
  },
  {
    id: 'moli',
    name: '墨璃',
    emoji: '🐱',
    tagline: '傲娇猫系 · 赛马场上的神算子',
    keywords: ['猫', '赛马', '押注', '喵', '赌', '赔率', '赢'],
    idleReply: '墨璃懒洋洋地眯起眼：「哼，又来烦我？……算了，既然你来了，就陪我看看今天的赔率吧。」',
    scenes: [
      {
        title: '第一章 · 押注高手',
        text: '赛马场，墨璃一口报出六匹马的赔率，精准得像背过答案。你凑过去，她斜睨一眼：「新手？要不要跟姐下一注，输了你请喝奶茶。」',
        choices: [
          { label: '跟她押同一匹，说"相信你"', effects: { heart: 2, trust: 1 }, reply: '她耳朵微微一动（你发誓那是猫耳），扭过头：「算你有点眼光。赢了……奶茶我请也行。」' },
          { label: '自己研究赔率下注', effects: { affection: 1 }, reply: '「呵，班门弄斧。」她嘴上嫌弃，却悄悄看了你的下注一眼。' },
          { label: '说"赌博不好"', effects: { heart: -1, trust: -1 }, reply: '她翻了个白眼：「你这人真无趣。」转身去别处下注了。' },
        ],
      },
      {
        title: '第二章 · 雨夜的伞',
        text: '突然下起大雨，墨璃站在屋檐下，抱着一只淋湿的流浪猫。你带着伞跑过去。她别过脸：「我可没等你，只是……刚好在这。」',
        choices: [
          { label: '把伞倾向她和猫那边', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她的肩膀轻轻靠了过来，很小声：「……喵。谢谢。」猫也跟着叫了一声。' },
          { label: '说"我送你回去吧"', effects: { trust: 2 }, reply: '她沉默片刻：「……顺路而已。」但一路都没把伞推开。' },
          { label: '说"这只猫好丑"', effects: { heart: -2, trust: -1 }, reply: '她护住猫，眼神瞬间冷了下来：「你走吧。」' },
        ],
      },
      {
        title: '第三章 · 最后一注',
        text: '决赛日，墨璃把一张押注券塞到你手里：「今天我押你要不要……算了。」她故作轻松地甩了甩尾巴，「总之，赢了就请你喝奶茶，输了……你懂的。」',
        choices: [
          { label: '把押注券还她："我押你敢不敢说出口"', effects: { heart: 2, trust: 1, affection: 1 }, reply: '她脸"腾"地红了，一把抢过券：「谁、谁敢啊！……奶茶明天见！」' },
          { label: '认真下注，说"稳赢"', effects: { trust: 2 }, reply: '她满意地勾起嘴角：「算你有种。」' },
          { label: '说"奶茶免了，你请别的"', effects: { affection: 1, heart: 1 }, reply: '她愣了愣，随即笑骂：「想得美！」但尾巴摇得挺欢。' },
        ],
      },
    ],
    endings: {
      true: { tier: 'true', name: '猫的专属座位', text: '后来她在赛马场给你留了固定的座位，称为"我的人"。谁问都说是顺路、是巧合、是位子空着——但那杯奶茶，每天都温热地放在你手边。' },
      good: { tier: 'good', name: '押注搭子', text: '你们成了赛马场的黄金搭档，她负责算赔率，你负责喝奶茶。她的"喵"似乎只对你一个人说。' },
      bad: { tier: 'bad', name: '高冷如初', text: '决赛后她又变回那个孤高的神算子，只是偶尔看向你时，眼神里好像藏着一句没说完的话。' },
    },
  },
  {
    id: 'xiaoman',
    name: '小满',
    emoji: '🌿',
    tagline: '温柔治愈系 · 钓鱼与养宠物的高手',
    keywords: ['钓鱼', '宠物', '温柔', '猫', '喂', '花', '治愈', '小狗'],
    idleReply: '小满蹲在花坛边，轻轻摸着一只小猫：「你也来啦？坐会儿吧，这儿的阳光很好。」',
    scenes: [
      {
        title: '第一章 · 湖边的耐心',
        text: '湖边，小满安静地钓着鱼，动作轻柔得像怕惊扰水面。你坐下，她轻声说：「钓鱼要慢慢来，急不得。」话音刚落，浮标动了。',
        choices: [
          { label: '屏住呼吸，陪她等', effects: { trust: 2, heart: 1 }, reply: '鱼上钩了。她笑得像湖面的波光：「谢谢你陪我，一个人钓总觉得少了点什么。」' },
          { label: '帮她一起拉竿', effects: { affection: 2 }, reply: '你们手忙脚乱地拉上来一条小鱼，她笑得直不起腰：「好啦好啦，是我们的了！」' },
          { label: '催她"还没上钩啊"', effects: { heart: -1 }, reply: '她轻轻"嗯"了一声，把鱼竿握得更紧了些，没再说话。' },
        ],
      },
      {
        title: '第二章 · 受伤的小猫',
        text: '一只瘸腿的小猫缩在角落。小满小心翼翼地靠近，回头问你：「可以帮我一下吗？我怕吓到它。」她的眼神干净又柔软。',
        choices: [
          { label: '蹲下，轻声安抚小猫', effects: { heart: 2, trust: 1, affection: 1 }, reply: '小猫慢慢靠了过来。小满眼睛亮亮的：「你看，它信任我们了。」——"我们"。' },
          { label: '去找来纱布和水', effects: { trust: 2 }, reply: '她接过东西，认真包扎：「你很细心呢。」阳光落在她睫毛上。' },
          { label: '说"野猫而已别管了"', effects: { heart: -2, trust: -1 }, reply: '她抱起小猫，声音有些发颤：「它不是野猫……它是一个生命啊。」' },
        ],
      },
      {
        title: '第三章 · 一起养大的约定',
        text: '小猫能跑了，在草地上追着蝴蝶。小满看着它，忽然说：「它好得快，是因为有大家一起照顾。」她转头看你，欲言又止：「如果……以后也一起？」',
        choices: [
          { label: '接过话："不止以后，是一直"', effects: { heart: 2, affection: 1, trust: 1 }, reply: '她的眼眶有点湿，笑着点头：「嗯。那……说好了。」小猫"喵"了一声，像在作证。' },
          { label: '笑着说"当然啦"', effects: { trust: 2 }, reply: '她松了口气，把小猫抱起来贴近你：「它说它喜欢你。」' },
          { label: '说"我可能没时间"', effects: { heart: -2 }, reply: '她低下头，轻轻"嗯"了一声：「没关系，我理解的。」阳光好像暗了一点。' },
        ],
      },
    ],
    endings: {
      true: { tier: 'true', name: '温柔的归处', text: '你们一起养大了那只猫，又一起养了第二只、第三只。她说，家就是有你在、有猫在的地方。每个夕阳下的湖边，都有两个并肩的影子。' },
      good: { tier: 'good', name: '治愈的时光', text: '你们成了最好的朋友，钓鱼、喂猫、看夕阳。那些温柔的日常，像湖水一样静静淌进心里。' },
      bad: { tier: 'bad', name: '淡淡的遗憾', text: '小猫后来找到了新家。小满还是常去湖边，只是身边的位置，一直空着。' },
    },
  },
];

// ======================= 纯函数 =======================

export function getLoveCharacter(id: string): LoveCharacter | null {
  const key = id.trim().toLowerCase();
  return LOVE_CHARACTERS.find((c) => c.id === key || c.name === id.trim()) ?? null;
}

export function listLoveCharacters(): LoveCharacter[] {
  return LOVE_CHARACTERS.slice();
}

/** 取某角色的某章（越界返回 null，null 表示剧情已走完，该结算了）。 */
export function loveScene(character: LoveCharacter, chapter: number): LoveScene | null {
  return character.scenes[chapter] ?? null;
}

/** 应用一个选择，返回新数值（不修改入参）。 */
export function applyLoveChoice(stats: LoveStats, choice: LoveChoice): LoveStats {
  const clamp = (n: number) => Math.max(-99, Math.min(99, Math.round(n)));
  return {
    affection: clamp(stats.affection + (choice.effects.affection ?? 0)),
    trust: clamp(stats.trust + (choice.effects.trust ?? 0)),
    heart: clamp(stats.heart + (choice.effects.heart ?? 0)),
  };
}

/**
 * 结局判定：三项合计越高结局越好；心数为负直接 BAD。
 * 每章全选最优解约 10~11 分，故 TRUE 门槛设 10（且三项都为正，防止偏科刷分），
 * GOOD 设 6；踩雷多选会掉到 BAD。
 */
export function judgeLoveEnding(stats: LoveStats): LoveEndingTier {
  if (stats.heart < 0) return 'bad';
  const total = loveTotal(stats);
  if (total >= 10 && stats.affection > 0 && stats.trust > 0 && stats.heart > 0) return 'true';
  if (total >= 6) return 'good';
  return 'bad';
}

/** 自由对话：命中关键词返回回应与加分（+1 心动），否则返回日常回应。 */
export function loveFreeTalk(character: LoveCharacter, text: string): { reply: string; bonus: Partial<LoveStats> } {
  const hit = character.keywords.some((k) => text.includes(k));
  if (hit) return { reply: `「${character.name}」眼睛一亮：「你也喜欢${text.trim().slice(0, 8)}？……那我们好像，很聊得来。」`, bonus: { heart: 1 } };
  return { reply: character.idleReply, bonus: {} };
}

/** 数值的中文展示（带正负号）。 */
export function formatLoveStats(stats: LoveStats): string {
  return `好感 ${stats.affection} · 信任 ${stats.trust} · 心动 ${stats.heart}（合计 ${loveTotal(stats)}）`;
}
