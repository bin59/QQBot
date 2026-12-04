import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config';
import { Logger } from '../src/logger';
import { Router } from '../src/router';
import {
  normalizeMcPlatform,
  normalizeMcUuid,
  type McBindingRow,
  type McBindResult,
  type McPlatform,
  type McQuotaRow,
} from '../src/db';
import { registerMcBindCommands } from '../src/features/mcbind';
import type { MessageContext } from '../src/types';

test('平台写法归一化', () => {
  assert.equal(normalizeMcPlatform('java'), 'java');
  assert.equal(normalizeMcPlatform('JAVA'), 'java');
  assert.equal(normalizeMcPlatform('je'), 'java');
  assert.equal(normalizeMcPlatform('Java版'), 'java');
  assert.equal(normalizeMcPlatform('bedrock'), 'bedrock');
  assert.equal(normalizeMcPlatform('BE'), 'bedrock');
  assert.equal(normalizeMcPlatform('基岩'), 'bedrock');
  assert.equal(normalizeMcPlatform('基岩版'), 'bedrock');
  assert.equal(normalizeMcPlatform('windows'), null);
});

test('UUID 只接受标准 UUID 或纯数字 XUID', () => {
  assert.equal(normalizeMcUuid('5FCBF99E-0B75-E34F-3BC3-1A4E9655AA63'), '5FCBF99E-0B75-E34F-3BC3-1A4E9655AA63');
  assert.equal(normalizeMcUuid('253541234567890'), '253541234567890');
  assert.equal(normalizeMcUuid('Steve'), '');
  assert.equal(normalizeMcUuid(undefined), '');
});

class FakeDb {
  bindings: McBindingRow[] = [];
  quotas = new Map<string, { javaLimit: number; bedrockLimit: number; note: string }>();
  nextId = 1;

  async recordCommand(): Promise<void> {}
  async getMcQuota(qqOpenid: string): Promise<McQuotaRow> {
    const custom = this.quotas.get(qqOpenid);
    return {
      qqOpenid,
      javaLimit: custom?.javaLimit ?? 1,
      bedrockLimit: custom?.bedrockLimit ?? 1,
      note: custom?.note ?? '',
      updatedAt: '',
    };
  }
  async getMcQuotas(): Promise<McQuotaRow[]> { return []; }
  async setMcQuota(qqOpenid: string, javaLimit: number, bedrockLimit: number, note = ''): Promise<void> {
    this.quotas.set(qqOpenid, { javaLimit, bedrockLimit, note });
  }
  async getMcBindings(qqOpenid?: string): Promise<McBindingRow[]> {
    return this.bindings
      .filter((item) => !qqOpenid || item.qqOpenid === qqOpenid)
      .map((item) => ({ ...item }));
  }
  async getMcBindingByPlayer(platform: McPlatform, playerName: string): Promise<McBindingRow | null> {
    return this.bindings.find((item) => item.platform === platform && item.playerName === playerName) ?? null;
  }
  async addMcBinding(
    qqOpenid: string,
    platform: McPlatform,
    playerName: string,
    uuid: string,
    boundBy: string,
    note = '',
  ): Promise<McBindResult> {
    const occupied = await this.getMcBindingByPlayer(platform, playerName);
    if (occupied) return { ok: false, message: `角色「${playerName}」已被占用` };
    const quota = await this.getMcQuota(qqOpenid);
    const limit = platform === 'java' ? quota.javaLimit : quota.bedrockLimit;
    const used = (await this.getMcBindings(qqOpenid)).filter((item) => item.platform === platform).length;
    if (used >= limit) return { ok: false, message: `${platform} 名额已满（${used}/${limit}）` };
    const binding: McBindingRow = {
      id: this.nextId++, qqOpenid, platform, playerName, uuid, boundBy, note, boundAt: '2026-12-02 00:00:00',
    };
    this.bindings.push(binding);
    const label = platform === 'java' ? 'Java' : '基岩';
    return { ok: true, message: `已绑定 ${label} 角色「${playerName}」（${used + 1}/${limit}）`, binding };
  }
  async removeMcBinding(qqOpenid: string, platform: McPlatform, playerName: string): Promise<number> {
    const before = this.bindings.length;
    this.bindings = this.bindings.filter(
      (item) => !(item.qqOpenid === qqOpenid && item.platform === platform && item.playerName === playerName),
    );
    return before - this.bindings.length;
  }
  async removeMcBindingById(id: number): Promise<number> {
    const before = this.bindings.length;
    this.bindings = this.bindings.filter((item) => item.id !== id);
    return before - this.bindings.length;
  }
}

function makeCtx(userOpenid: string, content: string): MessageContext {
  return {
    scene: 'group',
    eventId: 'e1',
    msgId: 'm1',
    targetOpenid: 'group-A',
    userOpenid,
    memberOpenid: userOpenid,
    authorName: '测试鱼',
    content,
    rawContent: content,
    timestamp: '',
    attachments: [],
    isBot: false,
    dedupeKey: 'x',
    payload: {},
  };
}

test('绑定命令：默认各 1 个名额、重复角色与超额被拒绝、解绑后释放名额', async () => {
  const db = new FakeDb();
  const config = loadConfig({ dryRun: true });
  const router = new Router(config, new Logger('error'));
  registerMcBindCommands(router, db as never);
  for (const command of router.list()) command.cooldownMs = 0;

  const bot = {
    config,
    db,
    isAdmin: () => true,
    reply: async (_ctx: MessageContext, text: string) => ({ id: text }),
  };
  const run = async (user: string, content: string): Promise<string> => {
    const replies: string[] = [];
    (bot as any).reply = async (_ctx: MessageContext, text: string) => { replies.push(text); return { id: text }; };
    await router.handle(makeCtx(user, content), bot as never);
    return replies.join('\n');
  };

  assert.match(await run('u1', '/绑定 java Steve'), /已绑定 Java 角色/);
  assert.match(await run('u1', '/绑定 java Alex'), /名额已满/);
  assert.match(await run('u2', '/绑定 java Steve'), /已被占用/);
  assert.match(await run('u1', '/绑定 bedrock 小石头'), /已绑定 基岩 角色/);
  assert.match(await run('u1', '/我的绑定'), /Java 1\/1/);
  assert.match(await run('u1', '/我的绑定'), /基岩 1\/1/);
  assert.match(await run('u1', '/解绑 java Steve'), /已解绑/);
  assert.match(await run('u2', '/绑定 java Steve'), /已绑定 Java 角色/);
});

test('管理员可以给任意 QQ 改名额并代绑', async () => {
  const db = new FakeDb();
  const config = loadConfig({ dryRun: true });
  const router = new Router(config, new Logger('error'));
  registerMcBindCommands(router, db as never);
  for (const command of router.list()) command.cooldownMs = 0;

  const replies: string[] = [];
  const bot = {
    config,
    db,
    isAdmin: () => true,
    reply: async (_ctx: MessageContext, text: string) => { replies.push(text); return { id: text }; },
  };
  let operator = 0;
  const run = async (content: string): Promise<string> => {
    replies.length = 0;
    // 换不同操作者 OpenID，避免命令冷却把连续测试吞掉。
    await router.handle(makeCtx(`admin${++operator}`, content), bot as never);
    return replies.join('\n');
  };

  assert.match(await run('/名额 <@TARGET_U> java 3 bedrock 2'), /已设置 TARGET_U 的名额/);
  assert.equal((await db.getMcQuota('TARGET_U')).javaLimit, 3);
  assert.equal((await db.getMcQuota('TARGET_U')).bedrockLimit, 2);
  assert.match(await run('/代绑 <@TARGET_U> java Steve uuid-1'), /已绑定/);
  assert.match(await run('/代绑 <@TARGET_U> java Alex uuid-2'), /已绑定/);
  assert.match(await run('/代绑 <@TARGET_U> java Bob uuid-3'), /已绑定/);
  assert.match(await run('/代绑 <@TARGET_U> java Carol uuid-4'), /名额已满/);
  assert.match(await run('/强制解绑 <@TARGET_U> java Steve'), /已解绑 TARGET_U/);
  assert.match(await run('/绑定列表 TARGET_U'), /Alex/);
});
