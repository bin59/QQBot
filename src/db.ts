import { createPool, type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { Config } from './config';
import type { Logger } from './logger';
import * as schema from './db/schema';
import * as fun from './db/fun';
import * as messages from './db/messages';
import * as members from './db/members';
import * as membergroups from './db/membergroups';
import * as settings from './db/settings';
import * as moderation from './db/moderation';
import * as schedule from './db/schedule';
import * as activity from './db/activity';
import * as greeting from './db/greeting';
import * as guild from './db/guild';
import * as guildwar from './db/guildwar';
import * as guildreq from './db/guildreq';
import * as mcres from './db/mcres';
import * as pumpkin from './db/pumpkin';
import { initDatabase } from './db/init';
import { NullDatabase } from './db/null';
export * from './db/types';
export { NullDatabase } from './db/null';

/** 去掉域函数的 this 形参，使 Database | NullDatabase 联合类型可直接调用 */
type StripThis<T> = T extends (this: never, ...args: infer A) => infer R ? (...args: A) => R : T;
type UnionToIntersection<U> = (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never;
type DomainExports = UnionToIntersection<
  | typeof schema
  | typeof fun
  | typeof messages
  | typeof members
  | typeof membergroups
  | typeof settings
  | typeof moderation
  | typeof schedule
  | typeof activity
  | typeof greeting
  | typeof guild
  | typeof guildwar
  | typeof guildreq
  | typeof mcres
  | typeof pumpkin
>;
type DomainMethods = {
  [K in keyof DomainExports as DomainExports[K] extends (this: never, ...args: never[]) => unknown ? K : never]:
    StripThis<DomainExports[K]>;
};

/** counts() 默认统计的全部表（按需传 only 时只查用到的那几张）。 */
const ALL_TABLES = ['checkins', 'countdowns', 'logs', 'messages', 'members', 'member_names', 'member_groups', 'groups', 'command_usage', 'mc_bindings', 'mc_players', 'mc_quota', 'group_config', 'send_targets', 'events', 'custom_commands', 'ai_sessions', 'ai_logs', 'mod_settings', 'mod_violations', 'mutes', 'schedules', 'activities', 'activity_signups', 'activity_templates', 'greeting_images', 'game_stats', 'feeds', 'member_profiles', 'gacha_logs', 'guilds', 'guild_members', 'guild_requests', 'guild_announcements', 'guild_wars', 'settings', 'meta', 'favor_bot', 'favor_pairs', 'favor_logs', 'achievements', 'race_bets', 'wheel_logs', 'bombs', 'votes', 'vote_ballots', 'pets', 'bonds', 'love_saves', 'soup_games', 'mc_resources', 'pumpkin_exchanges'] as const;

/** MySQL 持久化层：建表、迁移、以及全部运行时数据的读写。 */
export class Database {
  /** 真正落库；网页参数据此判断「改了会保留」还是「只在本次运行生效」。 */
  readonly persistent = true;
  /** 核心连接与配置：供按域拆分的函数共享，不作为对外 API 契约。 */
  readonly pool: Pool;
  readonly log: Logger;
  readonly dbName: string;
  readonly prefix: string;
  /** 短时结果缓存：概览计数 / 分页总数 / 会话列表等重复查询，按 key 去重并合并在途请求。 */
  private readonly valueCache = new Map<string, { at: number; value: unknown }>();
  private readonly valueInflight = new Map<string, Promise<unknown>>();

  constructor(readonly config: Config, logger: Logger) {
    this.log = logger.child('db');
    const db = config.db;
    this.dbName = db.database;
    this.prefix = db.tablePrefix;
    // 不预选 database，首次连接时先 CREATE DATABASE，之后全用全限定表名。
    this.pool = createPool({
      host: db.host,
      port: db.port,
      user: db.user,
      password: db.password,
      waitForConnections: true,
      connectionLimit: 10,
      dateStrings: true,
      charset: 'utf8mb4',
      connectTimeout: 10000,
    });
  }

  t(name: string): string {
    return `\`${this.escapeIdent(this.dbName)}\`.\`${this.escapeIdent(this.prefix + name)}\``;
  }

  escapeIdent(value: string): string {
    return value.replace(/`/g, '``');
  }

  async q<T extends RowDataPacket[] | ResultSetHeader>(
    sql: string,
    params: Array<string | number | bigint | boolean | null> = [],
  ): Promise<T> {
    const [result] = await this.pool.execute(sql, params);
    return result as T;
  }

  /** 建库建表，并把旧 JSON 数据一次性迁移进来。返回迁移条数。 */
  async init(): Promise<number> {
    return initDatabase.call(this);
  }

  // ---------- 短时缓存 ----------
  /** 缓存任意查询结果：ttlMs 内直接复用，同 key 并发请求只真正执行一次。 */
  async cachedValue<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
    const hit = this.valueCache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
    const pending = this.valueInflight.get(key) as Promise<T> | undefined;
    if (pending) return pending;
    const task = loader().then((value) => {
      this.valueCache.set(key, { at: Date.now(), value });
      if (this.valueCache.size > 300) {
        const oldest = this.valueCache.keys().next().value;
        if (oldest !== undefined) this.valueCache.delete(oldest);
      }
      return value;
    }).finally(() => {
      this.valueInflight.delete(key);
    });
    this.valueInflight.set(key, task as Promise<unknown>);
    return task;
  }

  /** 数值型查询（COUNT 等）的短时缓存包装。 */
  cachedNumber(key: string, ttlMs: number, loader: () => Promise<number>): Promise<number> {
    return this.cachedValue<number>(key, ttlMs, loader);
  }

  // ---------- 统计与关闭 ----------
  /** 概览 / 公会页用到的计数：并发查询 + 单表 10 秒缓存，避免每 10 秒轮询跑 50 次 COUNT(*)。 */
  async counts(only?: string[]): Promise<Record<string, number>> {
    const names = only?.length
      ? only.filter((name) => (ALL_TABLES as readonly string[]).includes(name))
      : [...ALL_TABLES];
    const pairs = await Promise.all(names.map(async (name) => [name, await this.cachedNumber(`count:${name}`, 10_000, async () => {
      const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t(name)}`);
      return Number(rows[0]?.n ?? 0);
    })] as const));
    return Object.fromEntries(pairs);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

/** Object.assign 挂载的域方法由模块导出自动推导，新增域函数无需手工补 declare。 */
export interface Database extends DomainMethods {}

Object.assign(Database.prototype,
  schema,
  fun,
  messages,
  members,
  membergroups,
  settings,
  moderation,
  schedule,
  activity,
  greeting,
  guild,
  guildwar,
  guildreq,
  mcres,
  pumpkin,
);

export type BotDatabase = Database | NullDatabase;
