import { createPool, type Pool, type RowDataPacket } from 'mysql2/promise';
import type { Config } from './config';
import type { Logger } from './logger';
import { queryPlayerDetails, type PlanPlayerDetails } from './playerDetails';

export type { PlanPlayerDetails };

export interface PlanPlayer {
  uuid: string;
  name: string;
  nickname?: string;
  platform: 'java' | 'bedrock';
}

/** 南瓜币榜的一行。余额取自 Plan 的经济曲线表，按每个玩家最新一条采样算。 */
export interface PlanBalance {
  uuid: string;
  name: string;
  platform: 'java' | 'bedrock';
  balance: number;
}

/** 玩家档案：能查到的都塞进来，查不到的给 null，由命令层决定怎么显示。 */
export interface PlanProfile {
  /** plan_users.id，供详情查询关联 sessions / user_info 等表 */
  userId?: number;
  uuid: string;
  name: string;
  nickname?: string;
  platform: 'java' | 'bedrock';
  /** 南瓜币余额；从没被采样过就是 null */
  balance: number | null;
  /** 余额排名（1 起）；没有余额时为 null */
  balanceRank: number | null;
  /** 首次加入 / 最后离开，epoch 毫秒 */
  registered: number;
  lastSeen: number;
  /** 当前是否在服里 */
  online: boolean;
  /** 累计在线秒数（含挂机，AFK 也算在线） */
  totalSeconds: number;
  sessions: number;
  mobKills: number;
  deaths: number;
  pvpKills: number;
  pvpDeaths: number;
  /** 最近 20 次采样平均延迟（ms） */
  avgPing: number | null;
  /** 是否被服里封禁 / 是否 OP */
  banned: boolean;
  opped: boolean;
}

/** 排行榜类型：累计在线时长 / 阵亡次数 / 击杀数。 */
export type PlanRankKind = 'playtime' | 'deaths' | 'kills';

/** 排行榜的一行。value 是主指标，extra 是次要指标（含义随榜单）。 */
export interface PlanRankRow {
  uuid: string;
  name: string;
  platform: 'java' | 'bedrock';
  /** 主指标：在线秒数 / 阵亡次数 / 总击杀 */
  value: number;
  /** 次要指标：登录次数 / 被玩家击杀 / 玩家击杀 */
  extra: number;
}

/** 玩家列表的一行：名字、加入时间、最近在线、累计时长、最近登录 IP。 */
export interface PlanPlayerRow {
  uuid: string;
  name: string;
  platform: 'java' | 'bedrock';
  /** 首次加入（注册）时间，epoch 毫秒 */
  registered?: number;
  /** 最近一次上线，epoch 毫秒；从没进过服是 0 */
  lastSeen: number;
  /** 当前是否在服里 */
  online: boolean;
  /** 累计在线秒数（含挂机，在线中的会话按现在算） */
  totalSeconds: number;
  /** 累计 AFK 秒数 */
  afkSeconds?: number;
  /** 最近一次登录 IP（Plan 采集到的 join_address） */
  lastIp?: string;
  sessions: number;
}

/** 当前在线的玩家。 */
export interface PlanOnlinePlayer {
  name: string;
  platform: 'java' | 'bedrock';
  /** 本次上线时间，epoch 毫秒 */
  since: number;
  /** 已在线秒数 */
  seconds: number;
  ping: number | null;
}

/** 服务器概况（Plan 自己采集的 TPS / 硬件指标）。 */
export interface PlanSummary {
  serverName: string;
  version: string;
  players: number;
  online: number;
  /** 今天有过登录的玩家数 */
  todayActive: number;
  /** 近 7 天新注册玩家数 */
  weekNew: number;
  /** 有几台服务器（多服概况用；旧调用方可以忽略） */
  serverCount?: number;
  tps: number | null;
  mspt: number | null;
  cpu: number | null;
  ramMb: number | null;
  entities: number | null;
  chunks: number | null;
}

/** 多服务器概况里的一台服务器：plan_servers 一行 + 该服的在线 / 今日活跃 / 总玩家 / 最新采样。 */
export interface PlanServerOverview {
  id: number;
  name: string;
  webAddress: string;
  version: string;
  /** 最近一次 TPS 采样时间（epoch ms，0 = 没采样过） */
  lastSampleAt: number;
  /** 最新采样够新（5 分钟内）→ 服务器在跑 */
  live: boolean;
  /** 当前在线人数（未结束的 session 数；服务器在跑且最新采样的 players_online 更大时取它） */
  online: number;
  /** 当前在线玩家名单 */
  onlinePlayers: PlanOnlinePlayer[];
  /** 今日登录过的玩家人数 */
  todayActive: number;
  /** 今日登录过的玩家名（最近登录在前，最多 20 个） */
  todayPlayers: string[];
  /** 这台服务器的玩家总数（plan_sessions 里出现过的不同玩家） */
  totalPlayers: number;
  tps: number | null;
  mspt: number | null;
  cpu: number | null;
  ramMb: number | null;
  entities: number | null;
  chunks: number | null;
  /** 最新 TPS 采样里的在线人数（players_online） */
  sampledOnline: number | null;
}

export interface PlanLookup {
  search(keyword: string): Promise<PlanPlayer[]>;
  /** 南瓜币排行（只含余额 > 0 的玩家）。 */
  topBalances(limit: number, offset: number): Promise<PlanBalance[]>;
  /** 有余额记录的玩家数（不是总玩家数）。 */
  balanceCount(): Promise<number>;
  /** 按游戏 ID / 中文昵称 / UUID 找一个人，附带他在服里的全部统计。 */
  profile(keyword: string): Promise<PlanProfile | null>;
  /** 玩家全量档案详情（Plan 库里能查到的所有资料）；不支持时返回 null */
  playerDetails?(keyword: string): Promise<PlanPlayerDetails | null>;
  /** 累计在线时长排行（含挂机，在线中的会话按当前时间算）。 */
  topPlaytime(limit: number, offset: number): Promise<PlanRankRow[]>;
  /** 阵亡次数排行。 */
  topDeaths(limit: number, offset: number): Promise<PlanRankRow[]>;
  /** 击杀排行：玩家击杀 + 怪物击杀 的总和。 */
  topKills(limit: number, offset: number): Promise<PlanRankRow[]>;
  /** 榜单上有数据的玩家数（不是总玩家数）。 */
  rankCount(kind: PlanRankKind): Promise<number>;
  /** 玩家列表：按最近在线倒序，在服的排最前。 */
  listPlayers(limit: number, offset: number): Promise<PlanPlayerRow[]>;
  /** 注册过的玩家总数（不是在线人数）。 */
  playerCount(): Promise<number>;
  onlinePlayers(): Promise<PlanOnlinePlayer[]>;
  summary(): Promise<PlanSummary | null>;
  /** 多服务器概况：每台 plan_servers 一条（在线名单 / 今日活跃 / 总玩家 / 最新采样指标）。 */
  serverOverviews(): Promise<PlanServerOverview[]>;
  /** 一批玩家名的「最后上线时间」（epoch ms，名不区分大小写；在服里的算现在，没进过服是 0）。 */
  lastSeenByNames(names: string[]): Promise<Record<string, number>>;
  close(): Promise<void>;
}

const SECTION_SIGN = /§./g;

function stripColors(value: string): string {
  return value.replace(SECTION_SIGN, '').trim();
}

/** Plan 插件玩家库（只读）。与主库同实例，库名由 QQBOT_PLAN_DB 指定。 */
export class PlanReader implements PlanLookup {
  private readonly pool: Pool;
  private readonly dbName: string;
  private readonly log: Logger;

  constructor(config: Config, logger: Logger) {
    this.log = logger.child('plan');
    this.dbName = config.plan.database;
    const db = config.db;
    this.pool = createPool({
      host: db.host,
      port: db.port,
      user: db.user,
      password: db.password,
      database: undefined,
      waitForConnections: true,
      connectionLimit: 2,
      dateStrings: true,
      charset: 'utf8mb4',
      connectTimeout: 10000,
    });
  }

  /** 按游戏 ID 或中文昵称模糊查找玩家，返回最多 8 条。 */
  async search(keyword: string): Promise<PlanPlayer[]> {
    const term = keyword.trim().replace(SECTION_SIGN, '');
    if (!term) return [];
    const like = `%${term}%`;
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT u.uuid AS uuid, u.name AS name,
              (SELECT n.nickname FROM \`${this.escapeIdent(this.dbName)}\`.\`plan_nicknames\` n
               WHERE n.uuid = u.uuid ORDER BY n.last_used DESC LIMIT 1) AS nickname
       FROM \`${this.escapeIdent(this.dbName)}\`.\`plan_users\` u
       WHERE u.name LIKE ? OR u.uuid LIKE ?
          OR EXISTS (
            SELECT 1 FROM \`${this.escapeIdent(this.dbName)}\`.\`plan_nicknames\` n2
            WHERE n2.uuid = u.uuid AND n2.nickname LIKE ?
          )
       ORDER BY u.registered DESC
       LIMIT 8`,
      [like, like, like],
    );
    return rows.map((row) => {
      const name = String(row.name ?? '');
      const nickname = row.nickname ? stripColors(String(row.nickname)) : undefined;
      return {
        uuid: String(row.uuid ?? ''),
        name,
        nickname,
        platform: name.startsWith('.') ? 'bedrock' : 'java',
      };
    });
  }

  private escapeIdent(value: string): string {
    return value.replace(/`/g, '``');
  }

  /** 库名拼在 SQL 里，用 query（execute 不支持标识符占位）。 */
  private async rows<T extends RowDataPacket>(sql: string, args: unknown[] = []): Promise<T[]> {
    const [result] = await this.pool.query<T[]>(sql, args);
    return result;
  }

  private get tbl(): string {
    return `\`${this.escapeIdent(this.dbName)}\``;
  }

  /**
   * 每个玩家最新一条经济采样。
   * Plan 的 Essentials 扩展把余额按时间点存进 graph 表，所以「当前余额」= 该玩家最后一条记录。
   */
  private get latestBalanceSql(): string {
    return `(
      SELECT u.id AS user_id, u.uuid AS uuid, u.name AS name, g.value_1 AS balance,
             ROW_NUMBER() OVER (PARTITION BY u.id ORDER BY g.x DESC) AS rn
      FROM ${this.tbl}.\`plan_extension_graph_economyvault_playerbalanceovertime\` g
      JOIN ${this.tbl}.\`plan_users\` u ON u.id = g.user_id
      WHERE g.value_1 > 0
    )`;
  }

  async topBalances(limit = 10, offset = 0): Promise<PlanBalance[]> {
    const rows = await this.rows<RowDataPacket>(
      `SELECT uuid, name, balance FROM ${this.latestBalanceSql} t
       WHERE t.rn = 1
       ORDER BY t.balance DESC
       LIMIT ? OFFSET ?`,
      [Math.max(1, Math.min(50, Math.floor(limit))), Math.max(0, Math.floor(offset))],
    );
    return rows.map((row) => {
      const name = stripColors(String(row.name ?? ''));
      return {
        uuid: String(row.uuid ?? ''),
        name,
        platform: name.startsWith('.') ? 'bedrock' : 'java',
        balance: Number(row.balance ?? 0),
      };
    });
  }

  async balanceCount(): Promise<number> {
    const [row] = await this.rows<RowDataPacket>(
      `SELECT COUNT(*) AS n FROM ${this.latestBalanceSql} t WHERE t.rn = 1`,
    );
    return Number(row?.n ?? 0);
  }

  async profile(keyword: string): Promise<PlanProfile | null> {
    const term = keyword.trim().replace(SECTION_SIGN, '');
    if (!term) return null;
    // 先精确（游戏 ID / UUID），再模糊（昵称、去掉基岩前缀的名字）
    const exact = await this.rows<RowDataPacket>(
      `SELECT u.id, u.uuid, u.name, u.registered,
              (SELECT n.nickname FROM ${this.tbl}.\`plan_nicknames\` n
               WHERE n.uuid = u.uuid ORDER BY n.last_used DESC LIMIT 1) AS nickname
       FROM ${this.tbl}.\`plan_users\` u
       WHERE u.name = ? OR u.uuid = ? LIMIT 1`,
      [term, term],
    );
    let user = exact[0];
    if (!user) {
      const fuzzy = await this.rows<RowDataPacket>(
        `SELECT u.id, u.uuid, u.name, u.registered,
                (SELECT n.nickname FROM ${this.tbl}.\`plan_nicknames\` n
                 WHERE n.uuid = u.uuid ORDER BY n.last_used DESC LIMIT 1) AS nickname
         FROM ${this.tbl}.\`plan_users\` u
         WHERE u.name LIKE ? OR u.uuid LIKE ?
            OR EXISTS (
              SELECT 1 FROM ${this.tbl}.\`plan_nicknames\` n2
              WHERE n2.uuid = u.uuid AND n2.nickname LIKE ?
            )
         ORDER BY u.registered DESC LIMIT 1`,
        [`%${term}%`, `%${term}%`, `%${term}%`],
      );
      user = fuzzy[0];
    }
    if (!user) return null;

    const userId = Number(user.id);
    const uuid = String(user.uuid ?? '');
    const name = String(user.name ?? '');

    const [balanceRow] = await this.rows<RowDataPacket>(
      `SELECT balance FROM ${this.latestBalanceSql} t WHERE t.user_id = ? AND t.rn = 1 LIMIT 1`,
      [userId],
    );
    const balance = balanceRow ? Number(balanceRow.balance) : null;

    const [session] = await this.rows<RowDataPacket>(
      `SELECT COUNT(*) AS n,
              COALESCE(SUM(CASE WHEN COALESCE(NULLIF(s.session_end, 0), ?) > s.session_start
                                THEN COALESCE(NULLIF(s.session_end, 0), ?) - s.session_start
                                ELSE 0 END), 0) AS ms,
              COALESCE(SUM(s.mob_kills), 0) AS mobKills,
              COALESCE(SUM(s.deaths), 0) AS deaths,
              COALESCE(MAX(s.session_end), 0) AS lastEnd,
              COALESCE(MAX(s.session_start), 0) AS lastStart,
              SUM(CASE WHEN s.session_end IS NULL OR s.session_end = 0 THEN 1 ELSE 0 END) AS live
       FROM ${this.tbl}.\`plan_sessions\` s WHERE s.user_id = ?`,
      [Date.now(), Date.now(), userId],
    );

    const [pvp] = await this.rows<RowDataPacket>(
      `SELECT
         (SELECT COUNT(*) FROM ${this.tbl}.\`plan_kills\` k WHERE k.killer_uuid = ?) AS kills,
         (SELECT COUNT(*) FROM ${this.tbl}.\`plan_kills\` k WHERE k.victim_uuid = ?) AS deaths`,
      [uuid, uuid],
    );

    const [ping] = await this.rows<RowDataPacket>(
      `SELECT AVG(p.avg_ping) AS avg FROM (
         SELECT avg_ping FROM ${this.tbl}.\`plan_ping\` WHERE user_id = ? ORDER BY date DESC LIMIT 20
       ) p`,
      [userId],
    );

    const [info] = await this.rows<RowDataPacket>(
      `SELECT MAX(i.banned) AS banned, MAX(i.opped) AS opped
       FROM ${this.tbl}.\`plan_user_info\` i WHERE i.user_id = ?`,
      [userId],
    );

    const online = Number(session?.live ?? 0) > 0;
    // 统一口径：在线时长含挂机，AFK 不扣
    const rawMs = Math.max(0, Number(session?.ms ?? 0));
    const nickname = user.nickname ? stripColors(String(user.nickname)) : undefined;

    let balanceRank: number | null = null;
    if (balance !== null) {
      const [rank] = await this.rows<RowDataPacket>(
        `SELECT COUNT(*) + 1 AS r FROM ${this.latestBalanceSql} t
         WHERE t.rn = 1 AND t.balance > ?`,
        [balance],
      );
      balanceRank = Number(rank?.r ?? 1);
    }

    return {
      userId,
      uuid,
      name: stripColors(name),
      nickname,
      platform: name.startsWith('.') ? 'bedrock' : 'java',
      balance,
      balanceRank,
      registered: Number(user.registered ?? 0),
      lastSeen: Number(session?.lastEnd ?? 0) || Number(session?.lastStart ?? 0),
      online,
      totalSeconds: Math.round(rawMs / 1000),
      sessions: Number(session?.n ?? 0),
      mobKills: Number(session?.mobKills ?? 0),
      deaths: Number(session?.deaths ?? 0),
      pvpKills: Number(pvp?.kills ?? 0),
      pvpDeaths: Number(pvp?.deaths ?? 0),
      avgPing: ping?.avg == null ? null : Number(ping.avg),
      banned: Number(info?.banned ?? 0) === 1,
      opped: Number(info?.opped ?? 0) === 1,
    };
  }

  /** 累计在线时长排行：含挂机（不扣 AFK），在线中的会话按「现在」结算。 */
  async topPlaytime(limit = 10, offset = 0): Promise<PlanRankRow[]> {
    const now = Date.now();
    const rows = await this.rows<RowDataPacket>(
      `SELECT u.uuid AS uuid, u.name AS name,
              COALESCE(SUM(CASE WHEN COALESCE(NULLIF(s.session_end, 0), ?) > s.session_start
                                THEN COALESCE(NULLIF(s.session_end, 0), ?) - s.session_start
                                ELSE 0 END), 0) AS ms,
              COUNT(*) AS sessions
       FROM ${this.tbl}.\`plan_sessions\` s
       JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
       GROUP BY u.id, u.uuid, u.name
       HAVING ms > 0
       ORDER BY ms DESC
       LIMIT ? OFFSET ?`,
      [now, now, limit, offset],
    );
    return rows.map((row) => this.toRankRow(
      row,
      Math.round(Number(row.ms ?? 0) / 1000),
      Number(row.sessions ?? 0),
    ));
  }

  /** 阵亡排行：总死亡次数，extra 是被玩家击杀的次数。 */
  async topDeaths(limit = 10, offset = 0): Promise<PlanRankRow[]> {
    const rows = await this.rows<RowDataPacket>(
      `SELECT u.uuid AS uuid, u.name AS name,
              COALESCE(SUM(s.deaths), 0) AS deaths,
              (SELECT COUNT(*) FROM ${this.tbl}.\`plan_kills\` k
               WHERE k.victim_uuid = u.uuid) AS pvp
       FROM ${this.tbl}.\`plan_sessions\` s
       JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
       GROUP BY u.id, u.uuid, u.name
       HAVING deaths > 0
       ORDER BY deaths DESC, pvp DESC
       LIMIT ? OFFSET ?`,
      [limit, offset],
    );
    return rows.map((row) => this.toRankRow(
      row,
      Number(row.deaths ?? 0),
      Number(row.pvp ?? 0),
    ));
  }

  /** 击杀排行：怪物击杀 + 玩家击杀，extra 是其中的玩家击杀。 */
  async topKills(limit = 10, offset = 0): Promise<PlanRankRow[]> {
    const rows = await this.rows<RowDataPacket>(
      `SELECT t.uuid AS uuid, t.name AS name, t.mob AS mob, t.pvp AS pvp
       FROM (
         SELECT u.uuid AS uuid, u.name AS name,
                COALESCE(SUM(s.mob_kills), 0) AS mob,
                (SELECT COUNT(*) FROM ${this.tbl}.\`plan_kills\` k
                 WHERE k.killer_uuid = u.uuid) AS pvp
         FROM ${this.tbl}.\`plan_sessions\` s
         JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
         GROUP BY u.id, u.uuid, u.name
       ) t
       WHERE t.mob + t.pvp > 0
       ORDER BY (t.mob + t.pvp) DESC
       LIMIT ? OFFSET ?`,
      [limit, offset],
    );
    return rows.map((row) => this.toRankRow(
      row,
      Number(row.mob ?? 0) + Number(row.pvp ?? 0),
      Number(row.pvp ?? 0),
    ));
  }

  async rankCount(kind: PlanRankKind): Promise<number> {
    const now = Date.now();
    let sql: string;
    let args: unknown[] = [];
    if (kind === 'playtime') {
      sql = `SELECT COUNT(*) AS n FROM (
               SELECT u.id,
                      COALESCE(SUM(CASE WHEN COALESCE(NULLIF(s.session_end, 0), ?) > s.session_start
                                        THEN COALESCE(NULLIF(s.session_end, 0), ?) - s.session_start
                                        ELSE 0 END), 0) AS ms
               FROM ${this.tbl}.\`plan_sessions\` s
               JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
               GROUP BY u.id
               HAVING ms > 0
             ) t`;
      args = [now, now];
    } else if (kind === 'deaths') {
      sql = `SELECT COUNT(*) AS n FROM (
               SELECT u.id, COALESCE(SUM(s.deaths), 0) AS deaths
               FROM ${this.tbl}.\`plan_sessions\` s
               JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
               GROUP BY u.id
               HAVING deaths > 0
             ) t`;
    } else {
      sql = `SELECT COUNT(*) AS n FROM (
               SELECT u.id,
                      COALESCE(SUM(s.mob_kills), 0)
                      + (SELECT COUNT(*) FROM ${this.tbl}.\`plan_kills\` k
                         WHERE k.killer_uuid = u.uuid) AS total
               FROM ${this.tbl}.\`plan_sessions\` s
               JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
               GROUP BY u.id
             ) t WHERE t.total > 0`;
    }
    const [row] = await this.rows<RowDataPacket>(sql, args);
    return Number(row?.n ?? 0);
  }

  /** 玩家全量档案：基础资料 + 会话 / IP / 世界 / 扩展统计，供后台点开详情。 */
  async playerDetails(keyword: string): Promise<PlanPlayerDetails | null> {
    const profile = await this.profile(keyword);
    if (!profile) return null;
    return queryPlayerDetails((sql, args) => this.rows(sql, args), this.tbl, profile);
  }

  /**
   * 玩家列表：在服的排最前，其次按最近上线时间倒序。
   * 用 LEFT JOIN，从没进过服（只有注册记录）的人也会出来，排在最后。
   */
  async listPlayers(limit = 15, offset = 0): Promise<PlanPlayerRow[]> {
    const now = Date.now();
    const rows = await this.rows<RowDataPacket>(
      `SELECT t.uuid, t.name, t.ms, t.afk_ms, t.sessions, t.live, t.last_seen, t.registered,
              COALESCE(
                (SELECT ui.join_address FROM ${this.tbl}.\`plan_user_info\` ui
                 WHERE ui.user_id = t.id AND ui.join_address IS NOT NULL AND ui.join_address <> ''
                 ORDER BY ui.id DESC LIMIT 1),
                (SELECT ja.join_address FROM ${this.tbl}.\`plan_sessions\` s2
                 LEFT JOIN ${this.tbl}.\`plan_join_address\` ja ON ja.id = s2.join_address_id
                 WHERE s2.user_id = t.id AND ja.join_address IS NOT NULL AND ja.join_address <> ''
                 ORDER BY s2.session_start DESC LIMIT 1),
                ''
              ) AS last_ip
       FROM (
         SELECT u.id AS id, u.uuid AS uuid, u.name AS name, u.registered AS registered,
                COALESCE(SUM(CASE WHEN COALESCE(NULLIF(s.session_end, 0), ?) > s.session_start
                                  THEN COALESCE(NULLIF(s.session_end, 0), ?) - s.session_start
                                  ELSE 0 END), 0) AS ms,
                COALESCE(SUM(s.afk_time), 0) AS afk_ms,
                COUNT(s.user_id) AS sessions,
                COALESCE(SUM(CASE WHEN s.user_id IS NOT NULL
                                   AND (s.session_end IS NULL OR s.session_end = 0)
                                  THEN 1 ELSE 0 END), 0) AS live,
                COALESCE(MAX(GREATEST(COALESCE(s.session_end, 0), COALESCE(s.session_start, 0))), 0) AS last_seen
         FROM ${this.tbl}.\`plan_users\` u
         LEFT JOIN ${this.tbl}.\`plan_sessions\` s ON s.user_id = u.id
         GROUP BY u.id, u.uuid, u.name
       ) t
       ORDER BY (t.live > 0) DESC, t.last_seen DESC, t.name ASC
       LIMIT ? OFFSET ?`,
      [now, now, Math.max(1, Math.min(50, Math.floor(limit))), Math.max(0, Math.floor(offset))],
    );
    return rows.map((row) => {
      const name = stripColors(String(row.name ?? ''));
      return {
        uuid: String(row.uuid ?? ''),
        name,
        platform: name.startsWith('.') ? 'bedrock' : 'java',
        registered: Number(row.registered ?? 0),
        lastSeen: Number(row.last_seen ?? 0),
        online: Number(row.live ?? 0) > 0,
        totalSeconds: Math.max(0, Math.round(Number(row.ms ?? 0) / 1000)),
        afkSeconds: Math.max(0, Math.round(Number(row.afk_ms ?? 0) / 1000)),
        lastIp: String(row.last_ip ?? ''),
        sessions: Number(row.sessions ?? 0),
      };
    });
  }

  async playerCount(): Promise<number> {
    const [row] = await this.rows<RowDataPacket>(
      `SELECT COUNT(*) AS n FROM ${this.tbl}.\`plan_users\``,
    );
    return Number(row?.n ?? 0);
  }

  private toRankRow(row: RowDataPacket, value: number, extra: number): PlanRankRow {
    const name = stripColors(String(row.name ?? ''));
    return {
      uuid: String(row.uuid ?? ''),
      name,
      platform: name.startsWith('.') ? 'bedrock' : 'java',
      value: Math.max(0, Math.round(value)),
      extra: Math.max(0, Math.round(extra)),
    };
  }

  async onlinePlayers(): Promise<PlanOnlinePlayer[]> {
    const rows = await this.rows<RowDataPacket>(
      `SELECT u.name AS name, s.session_start AS since,
              (SELECT p.avg_ping FROM ${this.tbl}.\`plan_ping\` p
               WHERE p.user_id = s.user_id ORDER BY p.date DESC LIMIT 1) AS ping
       FROM ${this.tbl}.\`plan_sessions\` s
       JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
       WHERE s.session_end IS NULL OR s.session_end = 0
       ORDER BY s.session_start ASC`,
    );
    const now = Date.now();
    return rows.map((row) => {
      const name = stripColors(String(row.name ?? ''));
      const since = Number(row.since ?? 0);
      return {
        name,
        platform: name.startsWith('.') ? 'bedrock' : 'java',
        since,
        seconds: since > 0 ? Math.max(0, Math.round((now - since) / 1000)) : 0,
        ping: row.ping == null ? null : Number(row.ping),
      };
    });
  }

  /**
   * 多服务器概况：每台 plan_servers 一条。
   *   - 在线：该服还没结束的 session（在跑且新采样 players_online 更大时取采样值）
   *   - 今日活跃：该服今天（本地 0 点起）有会话的不同玩家；今日玩家名也带回来
   *   - 总玩家：该服 plan_sessions 里出现过的不同玩家
   *   - TPS/MSPT/CPU/内存/实体/区块：该服最新一条 plan_tps 采样 + 采样时间（判断在跑 / 离线）
   */
  async serverOverviews(): Promise<PlanServerOverview[]> {
    const servers = await this.rows<RowDataPacket>(
      `SELECT id, name, web_address, plan_version FROM ${this.tbl}.\`plan_servers\` ORDER BY id ASC`,
    );
    if (servers.length === 0) return [];
    const now = Date.now();
    const dayStart = startOfToday();

    const openRows = await this.rows<RowDataPacket>(
      `SELECT s.server_id AS server_id, u.name AS name, s.session_start AS since,
              (SELECT p.avg_ping FROM ${this.tbl}.\`plan_ping\` p
               WHERE p.user_id = s.user_id ORDER BY p.date DESC LIMIT 1) AS ping
       FROM ${this.tbl}.\`plan_sessions\` s
       JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
       WHERE s.session_end IS NULL OR s.session_end = 0
       ORDER BY s.session_start ASC`,
    );
    const onlineBy = new Map<number, PlanOnlinePlayer[]>();
    for (const row of openRows) {
      const sid = Number(row.server_id ?? 0);
      const name = stripColors(String(row.name ?? ''));
      const since = Number(row.since ?? 0);
      const list = onlineBy.get(sid) ?? [];
      list.push({
        name,
        platform: name.startsWith('.') ? 'bedrock' : 'java',
        since,
        seconds: since > 0 ? Math.max(0, Math.round((now - since) / 1000)) : 0,
        ping: row.ping == null ? null : Number(row.ping),
      });
      onlineBy.set(sid, list);
    }

    const todayRows = await this.rows<RowDataPacket>(
      `SELECT s.server_id AS server_id, u.name AS name, MAX(s.session_start) AS last_start
       FROM ${this.tbl}.\`plan_sessions\` s
       JOIN ${this.tbl}.\`plan_users\` u ON u.id = s.user_id
       WHERE s.session_start >= ?
       GROUP BY s.server_id, u.id, u.name
       ORDER BY last_start DESC`,
      [dayStart],
    );
    const todayBy = new Map<number, string[]>();
    for (const row of todayRows) {
      const sid = Number(row.server_id ?? 0);
      const list = todayBy.get(sid) ?? [];
      list.push(stripColors(String(row.name ?? '')));
      todayBy.set(sid, list);
    }

    const totalRows = await this.rows<RowDataPacket>(
      `SELECT server_id, COUNT(DISTINCT user_id) AS n
       FROM ${this.tbl}.\`plan_sessions\` GROUP BY server_id`,
    );
    const totalBy = new Map<number, number>();
    for (const row of totalRows) totalBy.set(Number(row.server_id ?? 0), Number(row.n ?? 0));

    const tpsRows = await this.rows<RowDataPacket>(
      `SELECT t.server_id AS server_id, t.date AS date, t.tps AS tps, t.mspt_average AS mspt,
              t.cpu_usage AS cpu, t.ram_usage AS ram, t.entities AS entities,
              t.chunks_loaded AS chunks, t.players_online AS players_online
       FROM ${this.tbl}.\`plan_tps\` t
       JOIN (SELECT server_id, MAX(id) AS id FROM ${this.tbl}.\`plan_tps\` GROUP BY server_id) x ON x.id = t.id`,
    );
    const tpsBy = new Map<number, RowDataPacket>();
    for (const row of tpsRows) tpsBy.set(Number(row.server_id ?? 0), row);
    const liveWindow = 5 * 60_000;

    return servers.map((server) => {
      const id = Number(server.id);
      const rawOnline = onlineBy.get(id) ?? [];
      const todayPlayers = todayBy.get(id) ?? [];
      const tpsRow = tpsBy.get(id);
      const lastSampleAt = tpsRow ? Number(tpsRow.date ?? 0) || 0 : 0;
      const sampledOnline = tpsRow && tpsRow.players_online != null ? Number(tpsRow.players_online) : null;
      const live = lastSampleAt > 0 && now - lastSampleAt <= liveWindow;
      // 服务器没在跑（采样过期）时，残留的未结束 session 是上次没关干净的，不能算在线
      const stale = !live && lastSampleAt > 0;
      const onlinePlayers = stale ? [] : rawOnline;
      const online = live ? Math.max(onlinePlayers.length, sampledOnline ?? 0) : onlinePlayers.length;
      return {
        id,
        name: stripColors(String(server.name ?? '')).trim() || `服务器 #${id}`,
        webAddress: String(server.web_address ?? ''),
        version: String(server.plan_version ?? ''),
        lastSampleAt,
        live,
        online,
        onlinePlayers,
        todayActive: todayPlayers.length,
        todayPlayers: todayPlayers.slice(0, 20),
        totalPlayers: totalBy.get(id) ?? 0,
        tps: tpsRow?.tps == null ? null : Number(tpsRow.tps),
        mspt: tpsRow?.mspt == null ? null : Number(tpsRow.mspt),
        cpu: tpsRow?.cpu == null ? null : Number(tpsRow.cpu),
        ramMb: tpsRow?.ram == null ? null : Number(tpsRow.ram),
        entities: tpsRow?.entities == null ? null : Number(tpsRow.entities),
        chunks: tpsRow?.chunks == null ? null : Number(tpsRow.chunks),
        sampledOnline,
      };
    });
  }

  /**
   * 汇总（网页总览卡片 / `/服务器` 命令用）：玩家数 / 今日活跃按全库算；
   * TPS 等取「最新采样最新」的那台主服务器；在线 = 全部服务器在线之和。
   * 以前这里是 `ORDER BY id DESC LIMIT 1` 拿最后一台服务器，多服时在线/今日活跃会算错。
   */
  async summary(): Promise<PlanSummary | null> {
    const servers = await this.serverOverviews();
    if (servers.length === 0) return null;
    const [counts] = await this.rows<RowDataPacket>(
      `SELECT COUNT(*) AS players,
              SUM(CASE WHEN registered >= ? THEN 1 ELSE 0 END) AS weekNew
       FROM ${this.tbl}.\`plan_users\``,
      [Date.now() - 7 * 86400 * 1000],
    );
    const [today] = await this.rows<RowDataPacket>(
      `SELECT COUNT(DISTINCT user_id) AS active FROM ${this.tbl}.\`plan_sessions\` WHERE session_start >= ?`,
      [startOfToday()],
    );
    const primary = [...servers].sort((a, b) => (b.lastSampleAt - a.lastSampleAt) || (b.totalPlayers - a.totalPlayers))[0]!;
    return {
      serverName: primary.name || 'Minecraft',
      version: primary.version || '',
      players: Number(counts?.players ?? 0),
      weekNew: Number(counts?.weekNew ?? 0),
      todayActive: Number(today?.active ?? 0),
      online: servers.reduce((sum, srv) => sum + (srv.online || 0), 0),
      serverCount: servers.length,
      tps: primary.tps,
      mspt: primary.mspt,
      cpu: primary.cpu,
      ramMb: primary.ramMb,
      entities: primary.entities,
      chunks: primary.chunks,
    };
  }

  /** 一批玩家名的「最后上线时间」（epoch ms；在服里的算现在，没进过服 / 找不到是 0）。 */
  async lastSeenByNames(names: string[]): Promise<Record<string, number>> {
    const wanted = [...new Set((names ?? []).map((name) => stripColors(String(name ?? '')).trim().toLowerCase()).filter(Boolean))].slice(0, 500);
    const out: Record<string, number> = {};
    if (wanted.length === 0) return out;
    for (let i = 0; i < wanted.length; i += 100) {
      const chunk = wanted.slice(i, i + 100);
      const rows = await this.rows<RowDataPacket>(
        `SELECT LOWER(u.\`name\`) AS \`name\`,
                COALESCE(MAX(GREATEST(COALESCE(s.\`session_end\`, 0), COALESCE(s.\`session_start\`, 0))), 0) AS \`last_seen\`,
                COALESCE(MAX(CASE WHEN s.\`session_end\` IS NULL OR s.\`session_end\` = 0 THEN 1 ELSE 0 END), 0) AS \`live\`
         FROM ${this.tbl}.\`plan_users\` u
         LEFT JOIN ${this.tbl}.\`plan_sessions\` s ON s.\`user_id\` = u.\`id\`
         WHERE LOWER(u.\`name\`) IN (${chunk.map(() => '?').join(',')})
         GROUP BY LOWER(u.\`name\`)`,
        chunk,
      );
      for (const row of rows) {
        const live = Number(row.live ?? 0) > 0;
        out[String(row.name ?? '')] = live ? Date.now() : Number(row.last_seen ?? 0) || 0;
      }
    }
    return out;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

/** 今天 0 点（固定按东八区算）的 epoch 毫秒：云服务器时区常是 UTC，用本地时区会把「今天」算成早上 8 点。 */
function startOfToday(): number {
  const OFFSET = 8 * 3600_000;
  return Math.floor((Date.now() + OFFSET) / 86_400_000) * 86_400_000 - OFFSET;
}

/** 关闭 Plan 时用的空实现。 */
export class NullPlanReader implements PlanLookup {
  async search(_keyword: string): Promise<PlanPlayer[]> {
    return [];
  }
  async topBalances(_limit = 10, _offset = 0): Promise<PlanBalance[]> {
    return [];
  }
  async balanceCount(): Promise<number> {
    return 0;
  }
  async profile(_keyword: string): Promise<PlanProfile | null> {
    return null;
  }
  async topPlaytime(_limit = 10, _offset = 0): Promise<PlanRankRow[]> {
    return [];
  }
  async topDeaths(_limit = 10, _offset = 0): Promise<PlanRankRow[]> {
    return [];
  }
  async topKills(_limit = 10, _offset = 0): Promise<PlanRankRow[]> {
    return [];
  }
  async rankCount(_kind: PlanRankKind): Promise<number> {
    return 0;
  }
  async listPlayers(_limit = 15, _offset = 0): Promise<PlanPlayerRow[]> {
    return [];
  }
  async playerDetails(_keyword: string): Promise<PlanPlayerDetails | null> {
    return null;
  }
  async playerCount(): Promise<number> {
    return 0;
  }
  async onlinePlayers(): Promise<PlanOnlinePlayer[]> {
    return [];
  }
  async summary(): Promise<PlanSummary | null> {
    return null;
  }
  async serverOverviews(): Promise<PlanServerOverview[]> {
    return [];
  }
  async lastSeenByNames(_names: string[]): Promise<Record<string, number>> {
    return {};
  }
  async close(): Promise<void> {}
}
