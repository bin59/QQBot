import { createPool, type Pool, type RowDataPacket } from 'mysql2/promise';
import type { Config } from './config';
import type { Logger } from './logger';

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
  /** 累计在线秒数（已扣 AFK） */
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
  tps: number | null;
  mspt: number | null;
  cpu: number | null;
  ramMb: number | null;
  entities: number | null;
  chunks: number | null;
}

export interface PlanLookup {
  search(keyword: string): Promise<PlanPlayer[]>;
  /** 南瓜币排行（只含余额 > 0 的玩家）。 */
  topBalances(limit: number, offset: number): Promise<PlanBalance[]>;
  /** 有余额记录的玩家数（不是总玩家数）。 */
  balanceCount(): Promise<number>;
  /** 按游戏 ID / 中文昵称 / UUID 找一个人，附带他在服里的全部统计。 */
  profile(keyword: string): Promise<PlanProfile | null>;
  onlinePlayers(): Promise<PlanOnlinePlayer[]>;
  summary(): Promise<PlanSummary | null>;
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
              COALESCE(SUM(CASE WHEN s.session_end > s.session_start
                                THEN s.session_end - s.session_start ELSE 0 END), 0) AS ms,
              COALESCE(SUM(s.afk_time), 0) AS afk,
              COALESCE(SUM(s.mob_kills), 0) AS mobKills,
              COALESCE(SUM(s.deaths), 0) AS deaths,
              COALESCE(MAX(s.session_end), 0) AS lastEnd,
              COALESCE(MAX(s.session_start), 0) AS lastStart,
              SUM(CASE WHEN s.session_end IS NULL OR s.session_end = 0 THEN 1 ELSE 0 END) AS live
       FROM ${this.tbl}.\`plan_sessions\` s WHERE s.user_id = ?`,
      [userId],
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
    const rawMs = Math.max(0, Number(session?.ms ?? 0) - Number(session?.afk ?? 0));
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

  async summary(): Promise<PlanSummary | null> {
    const [server] = await this.rows<RowDataPacket>(
      `SELECT id, name, plan_version FROM ${this.tbl}.\`plan_servers\` ORDER BY id DESC LIMIT 1`,
    );
    if (!server) return null;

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
    const [live] = await this.rows<RowDataPacket>(
      `SELECT COUNT(*) AS n FROM ${this.tbl}.\`plan_sessions\`
       WHERE session_end IS NULL OR session_end = 0`,
    );
    const [tps] = await this.rows<RowDataPacket>(
      `SELECT tps, mspt_average, cpu_usage, ram_usage, entities, chunks_loaded
       FROM ${this.tbl}.\`plan_tps\` ORDER BY date DESC LIMIT 1`,
    );

    return {
      serverName: String(server.name ?? 'Minecraft'),
      version: String(server.plan_version ?? ''),
      players: Number(counts?.players ?? 0),
      weekNew: Number(counts?.weekNew ?? 0),
      todayActive: Number(today?.active ?? 0),
      online: Number(live?.n ?? 0),
      tps: tps?.tps == null ? null : Number(tps.tps),
      mspt: tps?.mspt_average == null ? null : Number(tps.mspt_average),
      cpu: tps?.cpu_usage == null ? null : Number(tps.cpu_usage),
      ramMb: tps?.ram_usage == null ? null : Number(tps.ram_usage),
      entities: tps?.entities == null ? null : Number(tps.entities),
      chunks: tps?.chunks_loaded == null ? null : Number(tps.chunks_loaded),
    };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

/** 今天 0 点（本地时区）的 epoch 毫秒，Plan 的时间戳是毫秒。 */
function startOfToday(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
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
  async onlinePlayers(): Promise<PlanOnlinePlayer[]> {
    return [];
  }
  async summary(): Promise<PlanSummary | null> {
    return null;
  }
  async close(): Promise<void> {}
}
