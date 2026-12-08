import assert from 'node:assert/strict';
import test from 'node:test';
import { Router } from '../src/router';
import type { BotDatabase, GuildMemberRow, GuildRole, GuildRow } from '../src/db';
import { Logger } from '../src/logger';
import type { MessageContext } from '../src/types';
import type { QQBot } from '../src/bot';
import { createGuildActivityPlugin, registerGuildCommands } from '../src/features/guild';

const logger = new Logger('error');

interface MemMember {
  openid: string;
  displayName: string;
  role: GuildRole;
  contribution: number;
  chatPoints: number;
  donatedPoints: number;
  joinedAt: string;
}

interface MemAnnouncement {
  id: number;
  guildId: number;
  authorOpenid: string;
  authorName: string;
  content: string;
  atAll: boolean;
  createdAt: string;
}

interface MemGuild {
  id: number;
  name: string;
  notice: string;
  description: string;
  ownerOpenid: string;
  joinMode: 'open' | 'approve';
  createdAt: string;
  members: Map<string, MemMember>;
  requests: Map<string, string>;
  announcements: MemAnnouncement[];
}

/**
 * 内存版数据库：把公会相关方法按真实语义实现一遍，
 * 这样命令层的权限/流程判断能测到，而不用起 MySQL。
 */
class MemoryDb {
  readonly persistent = true;
  guilds = new Map<number, MemGuild>();
  points = new Map<string, number>();
  chatFlushes: Array<Array<{ openid: string; points: number; name?: string }>> = [];
  names = new Map<string, string>();
  memberScenes: string[] = [];
  private seq = 1;
  private announceSeq = 1;

  private byName(name: string): MemGuild | null {
    for (const guild of this.guilds.values()) if (guild.name === name) return guild;
    return null;
  }

  private toRow(guild: MemGuild): GuildRow {
    const members = [...guild.members.values()];
    return {
      id: guild.id,
      name: guild.name,
      notice: guild.notice,
      description: guild.description,
      ownerOpenid: guild.ownerOpenid,
      joinMode: guild.joinMode,
      createdAt: guild.createdAt,
      memberCount: members.length,
      contribution: members.reduce((sum, item) => sum + item.contribution, 0),
    };
  }

  private toMember(guildId: number, member: MemMember): GuildMemberRow {
    return { guildId, ...member, lastActive: '' };
  }

  /** 名字：显式登记过就用登记的，否则用公会里最近记下的群名片。 */
  private displayNameOf(openid: string): string | undefined {
    const explicit = this.names.get(openid);
    if (explicit) return explicit;
    for (const guild of this.guilds.values()) {
      const member = guild.members.get(openid);
      if (member?.displayName) return member.displayName;
    }
    return undefined;
  }

  async getMember(openid: string, scene = ''): Promise<{ name: string; groupName?: string } | null> {
    this.memberScenes.push(scene);
    const explicit = this.names.get(openid);
    const name = this.displayNameOf(openid);
    if (!explicit && !name) return null;
    return { name: name || '', groupName: explicit || '' };
  }

  async findMembersByName(name: string): Promise<Array<{ openid: string; name: string; scene: string }>> {
    const hits: Array<{ openid: string; name: string; scene: string }> = [];
    const seen = new Set<string>();
    for (const guild of this.guilds.values()) {
      for (const member of guild.members.values()) {
        if (seen.has(member.openid)) continue;
        if (member.displayName === name) {
          seen.add(member.openid);
          hits.push({ openid: member.openid, name, scene: 'group' });
        }
      }
    }
    for (const [openid, value] of this.names) {
      if (value === name && !seen.has(openid)) hits.push({ openid, name, scene: 'group' });
    }
    return hits;
  }

  async getCheckin(key: string): Promise<{ points: number } | null> {
    return { points: this.points.get(key) ?? 0 };
  }

  async spendCheckinPoints(key: string, amount: number): Promise<boolean> {
    const left = (this.points.get(key) ?? 0) - amount;
    if (left < 0) return false;
    this.points.set(key, left);
    return true;
  }

  async getGuildByName(name: string): Promise<GuildRow | null> {
    const guild = this.byName(name.trim());
    return guild ? this.toRow(guild) : null;
  }

  async getGuildById(id: number): Promise<GuildRow | null> {
    const guild = this.guilds.get(id);
    return guild ? this.toRow(guild) : null;
  }

  async getGuildOfMember(openid: string): Promise<{ guild: GuildRow; member: GuildMemberRow } | null> {
    for (const guild of this.guilds.values()) {
      const member = guild.members.get(openid);
      if (member) return { guild: this.toRow(guild), member: this.toMember(guild.id, member) };
    }
    return null;
  }

  async getGuildMember(guildId: number, openid: string): Promise<GuildMemberRow | null> {
    const guild = this.guilds.get(guildId);
    const member = guild?.members.get(openid);
    return member ? this.toMember(guildId, member) : null;
  }

  async createGuild(name: string, ownerOpenid: string, displayName: string) {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 16) return { ok: false, message: '公会名要 2~16 个字' };
    if (await this.getGuildOfMember(ownerOpenid)) return { ok: false, message: '你已经在公会里了' };
    if (this.byName(trimmed)) return { ok: false, message: `「${trimmed}」这个名字已经被占了` };
    const id = this.seq++;
    const guild: MemGuild = {
      id, name: trimmed, notice: '', description: '', ownerOpenid, joinMode: 'approve',
      createdAt: '2026-12-08 21:00:00', members: new Map(), requests: new Map(), announcements: [],
    };
    guild.members.set(ownerOpenid, {
      openid: ownerOpenid, displayName, role: 'leader',
      contribution: 0, chatPoints: 0, donatedPoints: 0, joinedAt: '2026-12-08 21:00:00',
    });
    this.guilds.set(id, guild);
    return { ok: true, message: `公会「${trimmed}」建好了，你是会长；默认需审批，/公会 模式 自由 可改成直接进`, guild: this.toRow(guild) };
  }

  async addGuildMember(guildId: number, openid: string, role: GuildRole, displayName: string) {
    const guild = this.guilds.get(guildId);
    if (!guild) return { ok: false, message: '公会不存在' };
    const mine = await this.getGuildOfMember(openid);
    if (mine) return { ok: false, message: 'TA 已经在公会里了' };
    guild.members.set(openid, {
      openid, displayName, role, contribution: 0, chatPoints: 0, donatedPoints: 0,
      joinedAt: '2026-12-08 21:00:00',
    });
    guild.requests.delete(openid);
    return { ok: true, message: '已加入' };
  }

  async removeGuildMember(guildId: number, openid: string): Promise<number> {
    return this.guilds.get(guildId)?.members.delete(openid) ? 1 : 0;
  }

  async listGuildMembers(guildId: number, limit = 20): Promise<GuildMemberRow[]> {
    const guild = this.guilds.get(guildId);
    if (!guild) return [];
    const order: Record<GuildRole, number> = { leader: 0, vice: 1, member: 2 };
    return [...guild.members.values()]
      .sort((a, b) => order[a.role] - order[b.role] || b.contribution - a.contribution)
      .slice(0, limit)
      .map((member) => this.toMember(guildId, member));
  }

  async listGuilds(limit = 10, offset = 0): Promise<GuildRow[]> {
    return [...this.guilds.values()]
      .map((guild) => this.toRow(guild))
      .sort((a, b) => b.memberCount - a.memberCount || b.contribution - a.contribution)
      .slice(offset, offset + limit);
  }

  async countGuilds(): Promise<number> {
    return this.guilds.size;
  }

  async updateGuildSettings(guildId: number, patch: { notice?: string; description?: string; joinMode?: 'open' | 'approve' }): Promise<void> {
    const guild = this.guilds.get(guildId);
    if (!guild) return;
    if (patch.notice !== undefined) guild.notice = patch.notice;
    if (patch.description !== undefined) guild.description = patch.description;
    if (patch.joinMode !== undefined) guild.joinMode = patch.joinMode;
  }

  async transferGuild(guildId: number, toOpenid: string): Promise<void> {
    const guild = this.guilds.get(guildId);
    if (!guild) return;
    guild.ownerOpenid = toOpenid;
    for (const member of guild.members.values()) if (member.role === 'leader') member.role = 'member';
    const next = guild.members.get(toOpenid);
    if (next) next.role = 'leader';
  }

  async setGuildRole(guildId: number, openid: string, role: GuildRole): Promise<number> {
    const member = this.guilds.get(guildId)?.members.get(openid);
    if (!member) return 0;
    member.role = role;
    return 1;
  }

  async countGuildVices(guildId: number): Promise<number> {
    const guild = this.guilds.get(guildId);
    if (!guild) return 0;
    return [...guild.members.values()].filter((member) => member.role === 'vice').length;
  }

  async deleteGuild(guildId: number): Promise<void> {
    this.guilds.delete(guildId);
  }

  async addGuildAnnouncement(
    guildId: number, authorOpenid: string, authorName: string, content: string, atAll: boolean,
  ): Promise<number> {
    const guild = this.guilds.get(guildId);
    if (!guild) return 0;
    const id = this.announceSeq++;
    guild.announcements.push({
      id, guildId, authorOpenid, authorName, content, atAll, createdAt: '2026-12-08 22:15:00',
    });
    return id;
  }

  async listGuildAnnouncements(guildId: number, limit = 5, offset = 0) {
    const guild = this.guilds.get(guildId);
    if (!guild) return [];
    return [...guild.announcements].reverse().slice(offset, offset + limit);
  }

  async countGuildAnnouncements(guildId: number): Promise<number> {
    return this.guilds.get(guildId)?.announcements.length ?? 0;
  }

  async addGuildRequest(guildId: number, openid: string, displayName: string) {
    const guild = this.guilds.get(guildId);
    if (!guild) return { ok: false, message: '公会不存在' };
    if (guild.requests.has(openid)) return { ok: false, message: '你已经申请过了' };
    guild.requests.set(openid, displayName);
    return { ok: true, message: '申请已提交，等会长或副会长审批' };
  }

  async listGuildRequests(guildId: number, limit = 15) {
    const guild = this.guilds.get(guildId);
    if (!guild) return [];
    return [...guild.requests.entries()].slice(0, limit).map(([openid, displayName]) => ({
      guildId, openid, displayName, createdAt: '2026-12-08 21:10:00',
    }));
  }

  async countGuildRequests(guildId: number): Promise<number> {
    return this.guilds.get(guildId)?.requests.size ?? 0;
  }

  async removeGuildRequest(guildId: number, openid: string): Promise<number> {
    return this.guilds.get(guildId)?.requests.delete(openid) ? 1 : 0;
  }

  async addGuildDonation(guildId: number, openid: string, points: number): Promise<number> {
    const member = this.guilds.get(guildId)?.members.get(openid);
    if (!member) return 0;
    member.donatedPoints += points;
    member.contribution += points;
    return member.contribution;
  }

  async addGuildChatPoints(entries: Array<{ openid: string; points: number; name?: string }>): Promise<number> {
    this.chatFlushes.push(entries);
    let touched = 0;
    for (const entry of entries) {
      for (const guild of this.guilds.values()) {
        const member = guild.members.get(entry.openid);
        if (!member) continue;
        member.chatPoints += entry.points;
        member.contribution += entry.points;
        touched += 1;
      }
    }
    return touched;
  }

  async getGuildPlayerNames(openids: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    for (const openid of openids) if (openid === 'U1') map.set(openid, 'PumpkinVegetable');
    return map;
  }

  async recordCommand(): Promise<void> {}
}

function makeCtx(content: string, userOpenid = 'U1', authorName = '南瓜'): MessageContext {
  return {
    scene: 'group', eventId: `e${Math.random()}`, msgId: 'm1', targetOpenid: 'G1',
    userOpenid, authorName, content, rawContent: content,
    timestamp: '', attachments: [], isBot: false, dedupeKey: `k${Math.random()}`, payload: { op: 0 },
  };
}

function makeBot(
  db: MemoryDb,
  options: { failMarkdown?: boolean } = {},
): { bot: QQBot; replies: string[]; markdowns: string[] } {
  const replies: string[] = [];
  const markdowns: string[] = [];
  const bot = {
    config: { commandPrefix: '/' },
    db,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return {}; },
    replyMarkdown: async (_ctx: MessageContext, content: string) => {
      if (options.failMarkdown) throw new Error('markdown 没权限');
      markdowns.push(content);
      return {};
    },
  } as unknown as QQBot;
  return { bot, replies, markdowns };
}

/** 建一个「自由加入」的公会，给不测审批流程的用例复用。 */
async function createOpenGuild(db: MemoryDb, run: (content: string, user?: string, name?: string) => Promise<string>) {
  await run('/公会 创建 南瓜派');
  await run('/公会 模式 自由');
}

/** 同一句命令连着发会被冷却吃掉，测试里每次先清冷却。 */
function makeRouter(
  db: MemoryDb,
  options: { failMarkdown?: boolean } = {},
): {
  router: Router;
  replies: string[];
  markdowns: string[];
  run: (content: string, user?: string, name?: string) => Promise<string>;
} {
  const router = new Router({ commandPrefix: '/' } as any, logger);
  registerGuildCommands(router, db as unknown as BotDatabase);
  const { bot, replies, markdowns } = makeBot(db, options);
  return {
    router,
    replies,
    markdowns,
    async run(content, user = 'U1', name = '南瓜') {
      (router as unknown as { lastUsed: Map<string, number> }).lastUsed.clear();
      await router.handle(makeCtx(content, user, name), bot);
      return replies[replies.length - 1] ?? '';
    },
  };
}

test('创建公会：建成即会长，名字太短/重名/一人一团都被拒', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);

  assert.match(await run('/公会 创建 南瓜派'), /建好了/);
  assert.equal(db.guilds.size, 1);
  assert.equal((await db.getGuildOfMember('U1'))?.member.role, 'leader');

  assert.match(await run('/公会 创建 一个很长的公会名字超过十六个字了吧'), /2~16 个字/);
  assert.match(await run('/公会 创建 南瓜派', 'U2', '鱼片'), /已经被占了/);
  assert.match(await run('/公会 创建 别的公会'), /已经在/);
});

test('默认审批模式：新公会需审批，会长可改成自由加入', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  assert.match(await run('/公会 创建 南瓜派'), /默认需审批/);
  assert.equal(db.guilds.get(1)?.joinMode, 'approve');
  assert.match(await run('/公会 加入 南瓜派', 'U2', '鱼片'), /等会长或副会长审批/);
  assert.equal((await db.getGuildById(1))?.memberCount, 1);
  assert.equal(await db.countGuildRequests(1), 1);

  assert.match(await run('/公会 模式 自由'), /自由加入/);
  assert.match(await run('/公会 加入 南瓜派', 'U3', '路人'), /已加入/);
  assert.equal((await db.getGuildById(1))?.memberCount, 2);
});

test('不加子命令：没公会时给用法，有公会时发名片', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  assert.match(await run('/公会'), /公会系统/);
  await createOpenGuild(db, run);
  const card = await run('/公会');
  assert.match(card, /公会「南瓜派」/);
  assert.match(card, /会长 {4}南瓜/);
  assert.match(card, /成员 {4}1 人/);
  assert.match(card, /介绍 {4}还没写介绍/);
  assert.match(card, /完整用法 \/公会菜单/);
});

test('公会菜单：独立命令与子命令入口都能看全部用法', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);

  const menu = await run('/公会菜单');
  assert.match(menu, /公会系统 · 全部用法/);
  for (const keyword of ['创建', '加入', '成员', '捐献', '公告历史', '审批', '同意', '拒绝', '转让', '解散', '退出']) {
    assert.match(menu, new RegExp(keyword), `菜单缺了 ${keyword}`);
  }
  assert.match(await run('/公会 菜单'), /全部用法/);
  assert.match(await run('/公会 帮助'), /全部用法/);
  assert.match(await run('/公会帮助'), /全部用法/);
  assert.match(await run('/guildmenu'), /全部用法/);
});

test('名字展示：群名片优先，缺失时写某位群友，绝不暴露 OpenID', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);

  db.names.set('U1', 'PumpkinVegetable');
  const card = await run('/公会');
  assert.match(card, /会长 {4}PumpkinVegetable/);
  assert.doesNotMatch(card, /U1/);

  db.names.clear();
  for (const guild of db.guilds.values()) {
    for (const member of guild.members.values()) member.displayName = '';
  }
  const bare = await run('/公会');
  assert.match(bare, /会长 {4}某位群友/);
  assert.doesNotMatch(bare, /U1/);
  const members = await run('/公会 成员');
  assert.match(members, /某位群友/);
  assert.doesNotMatch(members, /U1/);
  assert.ok(db.memberScenes.includes('group'), '查昵称必须指定群场景，否则真库里查不到人');
});

test('公会介绍：会长设置/查看/清空，普通成员只读，名片带摘要', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');

  assert.match(await run('/公会 介绍'), /还没写介绍/);
  assert.match(await run('/公会 介绍 休闲公会，每晚八点团本', 'U2', '鱼片'), /只有会长和副会长/);
  assert.match(await run('/公会 介绍 休闲公会，每晚八点团本'), /介绍已更新/);
  assert.equal(db.guilds.get(1)?.description, '休闲公会，每晚八点团本');

  assert.match(await run('/公会 介绍'), /「南瓜派」介绍/);
  assert.match(await run('/公会 简介'), /休闲公会，每晚八点团本/);
  const card = await run('/公会');
  assert.match(card, /介绍 {4}休闲公会/);
  const info = await run('/公会 信息');
  assert.match(info, /会长 {4}南瓜（Q 群昵称）/);
  assert.match(info, /介绍 {4}休闲公会，每晚八点团本/);

  const long = '招募活跃玩家 '.repeat(12);
  assert.match(await run(`/公会 介绍 ${long}`), /介绍已更新/);
  assert.match(await run('/公会'), /看全文/);
  const infoLong = await run('/公会 信息');
  assert.ok(infoLong.includes(long.trimEnd()));
  assert.doesNotMatch(infoLong, /看全文/);

  assert.match(await run('/公会 介绍 清空'), /介绍已清空/);
  assert.equal(db.guilds.get(1)?.description, '');
  assert.match(await run('/公会'), /介绍 {4}还没写介绍/);
});

test('自由加入 vs 审批加入', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);

  assert.match(await run('/公会 加入 南瓜派', 'U2', '鱼片'), /已加入/);
  assert.equal((await db.getGuildById(1))?.memberCount, 2);

  // 切成审批制后，新申请只进待审列表
  assert.match(await run('/公会 模式 审批'), /需审批/);
  assert.match(await run('/公会 加入 南瓜派', 'U3', '路人'), /等会长或副会长审批/);
  assert.equal((await db.getGuildById(1))?.memberCount, 2);
  assert.equal(await db.countGuildRequests(1), 1);
});

test('审批：普通成员无权，副会长可以同意/拒绝', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');
  await run('/公会 模式 审批');
  await run('/公会 加入 南瓜派', 'U3', '路人');

  assert.match(await run('/公会 审批', 'U3', '路人'), /还没加入任何公会/);
  assert.match(await run('/公会 同意 1', 'U2', '鱼片'), /只有会长和副会长/);

  await run('/公会 副会长 鱼片');
  assert.match(await run('/公会 审批', 'U2', '鱼片'), /待审批 · 1 人/);
  assert.match(await run('/公会 同意 1', 'U2', '鱼片'), /路人 已加入/);
  assert.equal((await db.getGuildById(1))?.memberCount, 3);

  await run('/公会 加入 南瓜派', 'U4', '新来的');
  assert.match(await run('/公会 拒绝 1', 'U2', '鱼片'), /已拒绝/);
  assert.equal(await db.countGuildRequests(1), 0);
});

test('副会长最多 3 个，撤职后能再任命', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  for (const [openid, name] of [['U2', '甲'], ['U3', '乙'], ['U4', '丙'], ['U5', '丁']] as const) {
    await run('/公会 加入 南瓜派', openid, name);
  }

  assert.match(await run('/公会 副会长 甲'), /升为副会长（1\/3）/);
  await run('/公会 副会长 乙');
  await run('/公会 副会长 丙');

  const card = await run('/公会');
  const info = await run('/公会 信息');
  for (const text of [card, info]) {
    assert.match(text, /副会长 {2}[^\n]*甲/);
    assert.match(text, /副会长 {2}[^\n]*乙/);
    assert.match(text, /副会长 {2}[^\n]*丙/);
    assert.match(text, /副会长 {2}[^\n]*（Q 群昵称）/);
  }

  assert.match(await run('/公会 副会长 丁'), /最多 3 个/);

  assert.match(await run('/公会 撤职 乙'), /降为普通成员/);
  assert.match(await run('/公会 副会长 丁'), /升为副会长（3\/3）/);
});

test('踢人：副会长踢不动副会长，会长可以；会长自己踢不掉', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '甲');
  await run('/公会 加入 南瓜派', 'U3', '乙');
  await run('/公会 副会长 甲');
  await run('/公会 副会长 乙');

  assert.match(await run('/公会 踢 乙', 'U2', '甲'), /副会长只能由会长处理/);
  assert.match(await run('/公会 踢 乙'), /已把「乙」踢出/);
  assert.match(await run('/公会 踢 南瓜'), /会长踢不动/);
});

test('转让会长：新会长上位，原会长变普通成员', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');

  assert.match(await run('/公会 转让 鱼片', 'U2', '鱼片'), /只有会长能转让/);
  assert.match(await run('/公会 转让 鱼片'), /已经转给「鱼片」/);
  assert.equal((await db.getGuildMember(1, 'U2'))?.role, 'leader');
  assert.equal((await db.getGuildMember(1, 'U1'))?.role, 'member');
});

test('捐献：积分不够拒绝，够就扣分并加贡献', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  db.points.set('group:U1', 30);

  assert.match(await run('/公会 捐献 50'), /只有 30 积分/);
  assert.equal(db.points.get('group:U1'), 30);

  assert.match(await run('/公会 捐献 20'), /捐 20 积分/);
  assert.equal(db.points.get('group:U1'), 10);
  assert.equal((await db.getGuildMember(1, 'U1'))?.donatedPoints, 20);
  assert.equal((await db.getGuildMember(1, 'U1'))?.contribution, 20);
});

test('退出与解散：会长不能直接退出，解散要确认', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');

  assert.match(await run('/公会 退出'), /先 \/公会 转让/);
  assert.match(await run('/公会 退出', 'U2', '鱼片'), /已退出/);
  assert.match(await run('/公会 解散'), /确定就发 \/公会 解散 确认/);
  assert.match(await run('/公会 解散 确认'), /已解散/);
  assert.equal(db.guilds.size, 0);
});

test('成员列表：会长在前，带徽章、游戏 ID 和贡献', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');
  db.points.set('group:U1', 30);
  await run('/公会 捐献 30');

  const text = await run('/公会 成员');
  assert.match(text, /「南瓜派」成员 · 2 人/);
  assert.match(text, /👑 南瓜（PumpkinVegetable） · 会长 · 贡献 30/);
  assert.match(text, /· 鱼片 · 成员 · 贡献 0/);
});

test('公会排行：按人数排，名次用纯数字', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 创建 鱼塘', 'U2', '鱼片');
  await run('/公会 加入 南瓜派', 'U3', '甲');

  const text = await run('/公会 列表');
  assert.match(text, /公会排行 · 共 2 个/);
  assert.match(text, /^1\. 南瓜派 · 2 人/m);
  assert.match(text, /^2\. 鱼塘 · 1 人/m);
});

test('发言贡献：60 秒内只算一次，命令不算，攒够一批整批写库', async () => {
  const db = new MemoryDb();
  const plugin = createGuildActivityPlugin(db as unknown as BotDatabase, logger, { intervalMs: 5 });
  const bot = { config: { commandPrefix: '/' } } as unknown as QQBot;
  plugin.setup?.(bot);

  await plugin.onMessage?.(makeCtx('今天月亮好圆'), bot);
  await plugin.onMessage?.(makeCtx('这句在一分钟内，不该再记'), bot);
  await plugin.onMessage?.(makeCtx('/公会'), bot);

  // 攒在内存里，定时器到点才落库
  assert.equal(db.chatFlushes.length, 0);
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(db.chatFlushes.length, 1);
  assert.deepEqual(db.chatFlushes[0], [{ openid: 'U1', points: 1, name: '南瓜' }]);
});

test('贡献落库不依赖宿主调用 setup（兜底定时器）', async () => {
  const db = new MemoryDb();
  const plugin = createGuildActivityPlugin(db as unknown as BotDatabase, logger, { intervalMs: 5 });
  const bot = { config: { commandPrefix: '/' } } as unknown as QQBot;
  // 故意不调 setup，模拟宿主忘记注册生命周期
  await plugin.onMessage?.(makeCtx('这句不该是 0'), bot);
  assert.equal(db.chatFlushes.length, 0);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(db.chatFlushes.length, 1);
  assert.equal(db.chatFlushes[0][0].points, 1);
});

test('公告：普通成员发不了，会长发完名片和历史都能看到', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');

  assert.match(await run('/公会 公告 今晚八点团本', 'U2', '鱼片'), /只有会长和副会长/);
  assert.match(await run('/公会 公告 今晚八点团本'), /公告已更新/);
  assert.equal(db.guilds.get(1)?.notice, '今晚八点团本');
  assert.match(await run('/公会'), /公告 {4}今晚八点团本/);

  const history = await run('/公会 公告历史', 'U2', '鱼片');
  assert.match(history, /公告历史 · 共 1 条/);
  assert.match(history, /南瓜[\s\S]*今晚八点团本/);
  assert.match(await run('/公会 公告 历史'), /公告历史 · 共 1 条/);
});

test('公告 @全员：markdown 逐个 @ 公会成员，历史标 @全员', async () => {
  const db = new MemoryDb();
  const { run, markdowns, replies } = makeRouter(db);
  await createOpenGuild(db, run);
  await run('/公会 加入 南瓜派', 'U2', '鱼片');
  await run('/公会 加入 南瓜派', 'U3', '甲');
  markdowns.length = 0;

  assert.match(await run('/公会 公告 @全员'), /用法/);
  const before = replies.length;
  // @ 成功走 markdown，router 不再回纯文本，所以 run 拿不到新回复，看 markdowns。
  await run('/公会 公告 @全员 明天停服维护');
  assert.equal(markdowns.length, 1);
  for (const id of ['U1', 'U2', 'U3']) {
    assert.match(markdowns[0]!, new RegExp(`<qqbot-at-user id="${id}" />`));
  }
  assert.match(markdowns[0]!, /明天停服维护/);
  assert.equal(replies.length, before, 'markdown 成功时不该再发一条纯文本');

  const history = await run('/公会 公告历史');
  assert.match(history, /@全员/);
  assert.match(history, /明天停服维护/);
  assert.equal(db.guilds.get(1)?.announcements[0]?.atAll, true);
});

test('公告历史：翻页按最新在前，清空名片不清历史', async () => {
  const db = new MemoryDb();
  const { run } = makeRouter(db);
  await createOpenGuild(db, run);
  for (let i = 1; i <= 6; i += 1) await run(`/公会 公告 第${i}条`);

  const page1 = await run('/公会 公告历史');
  assert.match(page1, /共 6 条/);
  assert.match(page1, /6\.[^\n]*\n   第6条/);
  assert.match(page1, /2\.[^\n]*\n   第2条/);
  assert.match(page1, /第 1\/2 页/);

  const page2 = await run('/公会 公告历史 2');
  assert.match(page2, /1\.[^\n]*\n   第1条/);
  assert.match(page2, /第 2\/2 页/);
  assert.match(await run('/公会 公告 历史 2'), /第 2\/2 页/);

  await run('/公会 公告 清空');
  assert.equal(db.guilds.get(1)?.notice, '');
  assert.match(await run('/公会 公告历史'), /共 6 条/);
});

test('公告 @全员 markdown 失败：降级纯文本，历史照样写入', async () => {
  const db = new MemoryDb();
  const { run, replies } = makeRouter(db, { failMarkdown: true });
  await createOpenGuild(db, run);
  const before = replies.length;

  const text = await run('/公会 公告 @全员 紧急集合');
  assert.match(text, /紧急集合/);
  assert.match(text, /@ 全员没发出去/);
  assert.equal(replies.length, before + 1);
  assert.equal(await db.countGuildAnnouncements(1), 1);
});
