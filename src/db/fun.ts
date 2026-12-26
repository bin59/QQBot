import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Config } from '../config';
import type { Logger, LogEntry } from '../logger';
import type { MessageContext, Scene } from '../types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
} from '../guildwar';
import {
  toMysqlTime,
  normalizeQueryTime,
  escapeLike,
  RecordQuery,
  MessageQuery,
  EventQuery,
  LogQuery,
  Paged,
  CheckinRow,
  FavorBotRow,
  FavorPairRow,
  FavorReceivedRow,
  FavorLogRow,
  CountdownRow,
  AchievementRow,
  RaceBetRow,
  WheelLogRow,
  BombRow,
  VoteRow,
  VoteBallotRow,
  PetRow,
  BondRow,
  LoveSaveRow,
  SoupGameRow,
  MessageRow,
  MemberRow,
  GroupRow,
  QunMemberRow,
  QunImportResult,
  MemberGroupRow,
  MemberChangeRow,
  MemberGroupProfileRow,
  MemberPickRow,
  MemberNameRow,
  shouldRecordRename,
  MemberNameState,
  renameInScene,
  mentionIds,
  replaceMentions,
  MemberProfileRow,
  MemberActivity,
  MemberCommandStat,
  MemberDetail,
  FISH_EXP_RATE,
  memberExp,
  memberLevel,
  CommandUsageRow,
  McPlatform,
  McBindingRow,
  McQuotaRow,
  McBindResult,
  GuildRole,
  GuildJoinMode,
  GuildRow,
  GuildMemberRow,
  GuildRequestRow,
  GuildAnnouncementRow,
  GuildSeasonRow,
  GuildWarRow,
  GuildWarPlayerRow,
  GuildWarFlagRow,
  GuildWarEventRow,
  GuildWarStatsRow,
  GuildWarLaneScore,
  GuildWarMission,
  GroupConfigRow,
  ScheduleRow,
  ScheduleFilter,
  ScheduleOverview,
  ActivityStatus,
  ActivitySignupStatus,
  ActivityRow,
  ActivityTemplateRow,
  GreetingImageRow,
  GreetingKind,
  historyMediaType,
  HistoryImageAttachment,
  ActivitySignupRow,
  ActivityStats,
  GameStatsRow,
  GachaLogRow,
  GachaStats,
  GachaMemberStats,
  FeedRow,
  normalizeCommandName,
  parseCommandAliases,
  CustomCommandRow,
  AiSessionRow,
  AiLogRow,
  AiLogQuery,
  ModSettingRow,
  ViolationRow,
  MuteRow,
  EventRow,
  SendTargetRow,
  normalizeMcPlatform,
  normalizeMcUuid
} from './types';
import type { Database } from '../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

// ---- 签到 ----
export async function getCheckin(this: Database, key: string): Promise<CheckinRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} WHERE \`key\` = ? LIMIT 1`,
      [key],
    );
    return (rows[0] as unknown as CheckinRow) ?? null;
  }

export async function getCheckins(this: Database, limit = 100, offset = 0): Promise<CheckinRow[]> {
    const size = Math.max(1, Math.min(100_000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`key\`, \`name\`, DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`last\`, \`streak\`, \`total\`,
              \`points\`, COALESCE(\`spent_points\`, 0) AS \`spentPoints\`,
              COALESCE(\`fish_points\`, 0) AS \`fishPoints\`
       FROM ${this.t('checkins')} ORDER BY \`points\` DESC, \`total\` DESC LIMIT ${size} OFFSET ${skip}`,
    );
    return rows as unknown as CheckinRow[];
  }

/** 签到总人数：积分榜按真实总数分页，不再截断。 */
export async function countCheckins(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`count\` FROM ${this.t('checkins')}`);
    return Number(rows[0]?.count ?? 0);
  }

/**
   * 积分统一账户加减分：签到与钓鱼共用 `bot_checkins.points`。
   * 第一次给小游戏加分时自动建行（`last_date` 留空，不影响后续签到）。
   * `source = 'fish'` 时同时累计 `fish_points`，供经验按 20% 折算时区分来源。
   */
export async function addCheckinPoints(this: Database, 
    key: string,
    name: string,
    amount: number,
    source: 'checkin' | 'fish' = 'checkin',
  ): Promise<number> {
    if (!Number.isFinite(amount) || amount === 0) return (await this.getCheckin(key))?.points ?? 0;
    const value = Math.trunc(amount);
    if (source === 'fish' && value > 0) {
      await this.q(
        `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`points\`, \`fish_points\`)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`points\` = \`points\` + VALUES(\`points\`),
           \`fish_points\` = COALESCE(\`fish_points\`, 0) + VALUES(\`fish_points\`)`,
        [key, name.slice(0, 255), value, value],
      );
      return (await this.getCheckin(key))?.points ?? 0;
    }
    await this.q(
      `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`points\`)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`points\` = \`points\` + VALUES(\`points\`)`,
      [key, name.slice(0, 255), value],
    );
    return (await this.getCheckin(key))?.points ?? 0;
  }

/**
   * 原子扣签到积分：只有余额足够才扣，借 `WHERE points >= ?` 防并发扣成负数。
   * 扣掉的部分累加到 `spent_points`，等级/经验统计不会因为消费而回退。
   */
export async function spendCheckinPoints(this: Database, key: string, amount: number): Promise<boolean> {
    if (amount <= 0) return true;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('checkins')}
       SET \`points\` = \`points\` - ?, \`spent_points\` = COALESCE(\`spent_points\`, 0) + ?
       WHERE \`key\` = ? AND \`points\` >= ?`,
      [amount, amount, key, amount],
    );
    return result.affectedRows > 0;
  }

/** 原子签到：同一天重复签到只返回提示，不重复加分。 */
export async function checkin(this: Database, key: string, name: string, today: string, previous: string): Promise<string> {
    const existing = await this.getCheckin(key);
    if (existing?.last === today) {
      return `今天已经签过啦，连续 ${existing.streak} 天，累计 ${existing.points} 分`;
    }
    const streak = existing?.last === previous ? (existing?.streak ?? 0) + 1 : 1;
    const total = (existing?.total ?? 0) + 1;
    const gained = 10 + Math.min(streak, 7) * 2;
    const points = (existing?.points ?? 0) + gained;
    await this.q(
      `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`last_date\`, \`streak\`, \`total\`, \`points\`)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`last_date\`=VALUES(\`last_date\`),
         \`streak\`=VALUES(\`streak\`), \`total\`=VALUES(\`total\`), \`points\`=VALUES(\`points\`)`,
      [key, name, today, streak, total, points],
    );
    return `签到成功！连续 ${streak} 天，获得 +${gained} 分，累计 ${points} 分`;
  }

export async function resetCheckins(this: Database): Promise<void> {
    await this.q(`DELETE FROM ${this.t('checkins')}`);
  }

// ---- 好感度 ----
/** 群友对机器人的好感档案（跨群合并，一人一行）。 */
export async function getBotFavor(this: Database, openid: string): Promise<FavorBotRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\`, \`score\`, \`today_score\` AS \`todayScore\`,
              DATE_FORMAT(\`today_date\`, '%Y-%m-%d') AS \`todayDate\`,
              DATE_FORMAT(\`last_gain_at\`, '%Y-%m-%d %H:%i:%s') AS \`lastGainAt\`
       FROM ${this.t('favor_bot')} WHERE \`openid\` = ? LIMIT 1`,
      [openid],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      openid: String(row.openid ?? openid),
      name: String(row.name ?? ''),
      score: Number(row.score ?? 0),
      todayScore: Number(row.todayScore ?? 0),
      todayDate: row.todayDate ? String(row.todayDate) : null,
      lastGainAt: row.lastGainAt ? String(row.lastGainAt) : null,
    };
  }

/**
   * 加机器人好感：同一天最多加到 `dailyCap`，多出来的丢弃。
   * 返回实际加了多少和最新总分，调用方据此决定要不要写流水 / 提示「今天已满」。
   */
export async function addBotFavor(this: Database, input: {
    openid: string; name: string; delta: number; today: string; dailyCap: number;
  }): Promise<{ added: number; score: number; todayScore: number }> {
    const row = await this.getBotFavor(input.openid);
    const currentScore = row?.score ?? 0;
    const currentToday = row?.todayDate === input.today ? (row?.todayScore ?? 0) : 0;
    const want = Math.max(0, Math.trunc(Number(input.delta) || 0));
    const room = Math.max(0, Math.max(0, Math.trunc(input.dailyCap)) - currentToday);
    const added = Math.min(want, room);
    if (added <= 0) return { added: 0, score: currentScore, todayScore: currentToday };
    const score = currentScore + added;
    const todayScore = currentToday + added;
    await this.q(
      `INSERT INTO ${this.t('favor_bot')}
       (\`openid\`, \`name\`, \`score\`, \`today_score\`, \`today_date\`, \`last_gain_at\`)
       VALUES (?, ?, ?, ?, ?, NOW(3))
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`score\` = VALUES(\`score\`),
         \`today_score\` = VALUES(\`today_score\`), \`today_date\` = VALUES(\`today_date\`),
         \`last_gain_at\` = NOW(3)`,
      [input.openid, input.name.slice(0, 255), score, todayScore, input.today],
    );
    return { added, score, todayScore };
  }

/**
   * 防刷分用：某人对机器人的滚动 1 小时已得分，以及该来源最近一次加分距今多少秒（没记过为 null）。
   * 用流水表算（流水只在真正加到分时写入），重启不丢；索引走 (from_openid, kind) 前缀。
   */
export async function getBotFavorLimit(this: Database, openid: string, reason: string): Promise<{ hourTotal: number; sinceReasonSec: number | null }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(SUM(CASE WHEN \`created_at\` >= DATE_SUB(NOW(3), INTERVAL 1 HOUR) THEN \`delta\` ELSE 0 END), 0) AS \`hourTotal\`,
              TIMESTAMPDIFF(SECOND, MAX(CASE WHEN \`reason\` = ? THEN \`created_at\` END), NOW(3)) AS \`sinceReasonSec\`
       FROM ${this.t('favor_logs')}
       WHERE \`kind\` = 'bot' AND \`from_openid\` = ?`,
      [reason, openid],
    );
    const row = rows[0] ?? {};
    const since = row.sinceReasonSec;
    return {
      hourTotal: Math.max(0, Number(row.hourTotal ?? 0)),
      sinceReasonSec: since === null || since === undefined ? null : Math.max(0, Number(since)),
    };
  }

/** 送好感冷却：距上一次送成功多少秒（没有记录返回 null）。 */
export async function getLastFavorGiftAgo(this: Database, fromOpenid: string): Promise<number | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT TIMESTAMPDIFF(SECOND, MAX(\`created_at\`), NOW(3)) AS \`sinceSec\`
       FROM ${this.t('favor_logs')} WHERE \`kind\` = 'pair' AND \`from_openid\` = ?`,
      [fromOpenid],
    );
    const value = rows[0]?.sinceSec;
    return value === null || value === undefined ? null : Math.max(0, Number(value));
  }

/** 机器人好感榜（只列有分的）；默认按分数倒序，可按列排序。 */
export async function listBotFavors(this: Database, limit = 10, offset = 0, sort = '', order = ''): Promise<FavorBotRow[]> {
    const size = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const columns: Record<string, string> = {
      name: '`name`', score: '`score`', level: '`score`',
      todayScore: '`today_score`', lastGainAt: '`last_gain_at`',
    };
    const col = columns[String(sort || '')];
    const dir = order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col
      ? `${col} ${dir}, \`score\` DESC, \`today_score\` DESC, \`updated_at\` ASC`
      : '`score` DESC, `today_score` DESC, `updated_at` ASC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\`, \`score\`, \`today_score\` AS \`todayScore\`,
              DATE_FORMAT(\`today_date\`, '%Y-%m-%d') AS \`todayDate\`,
              DATE_FORMAT(\`last_gain_at\`, '%Y-%m-%d %H:%i:%s') AS \`lastGainAt\`
       FROM ${this.t('favor_bot')} WHERE \`score\` > 0
       ORDER BY ${orderBy} LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''),
      name: String(row.name ?? ''),
      score: Number(row.score ?? 0),
      todayScore: Number(row.todayScore ?? 0),
      todayDate: row.todayDate ? String(row.todayDate) : null,
      lastGainAt: row.lastGainAt ? String(row.lastGainAt) : null,
    }));
  }

export async function countBotFavors(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_bot')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 有向好感：A 对 B 的那一条。 */
export async function getFavorPair(this: Database, fromOpenid: string, toOpenid: string): Promise<FavorPairRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
              \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`,
              \`score\`, \`total_given\` AS \`totalGiven\`,
              DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`lastDate\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('favor_pairs')} WHERE \`from_openid\` = ? AND \`to_openid\` = ? LIMIT 1`,
      [fromOpenid, toOpenid],
    );
    const row = rows[0];
    return row ? {
      fromOpenid: String(row.fromOpenid ?? fromOpenid),
      fromName: String(row.fromName ?? ''),
      toOpenid: String(row.toOpenid ?? toOpenid),
      toName: String(row.toName ?? ''),
      score: Number(row.score ?? 0),
      totalGiven: Number(row.totalGiven ?? 0),
      lastDate: row.lastDate ? String(row.lastDate) : null,
      updatedAt: String(row.updatedAt ?? ''),
    } : null;
  }

/** 送一次好感：A → B 加 `delta` 分，`total_given` 记送过几次（不是分数）。 */
export async function addFavorPair(this: Database, input: {
    fromOpenid: string; fromName: string; toOpenid: string; toName: string; delta: number; today: string;
  }): Promise<{ added: number; score: number; totalGiven: number; lastDate: string }> {
    const row = await this.getFavorPair(input.fromOpenid, input.toOpenid);
    const added = Math.max(0, Math.trunc(Number(input.delta) || 0));
    const score = (row?.score ?? 0) + added;
    const totalGiven = (row?.totalGiven ?? 0) + (added > 0 ? 1 : 0);
    await this.q(
      `INSERT INTO ${this.t('favor_pairs')}
       (\`from_openid\`, \`to_openid\`, \`from_name\`, \`to_name\`, \`score\`, \`total_given\`, \`last_date\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`from_name\` = VALUES(\`from_name\`), \`to_name\` = VALUES(\`to_name\`),
         \`score\` = VALUES(\`score\`), \`total_given\` = VALUES(\`total_given\`),
         \`last_date\` = VALUES(\`last_date\`)`,
      [input.fromOpenid, input.toOpenid, input.fromName.slice(0, 255), input.toName.slice(0, 255),
        score, totalGiven, input.today],
    );
    return { added, score, totalGiven, lastDate: input.today };
  }

/** 今天已经送出去几次好感（用于每天限次）。 */
export async function countUserFavorGifts(this: Database, fromOpenid: string, today: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}
       WHERE \`kind\` = 'pair' AND \`from_openid\` = ? AND \`day\` = ?`,
      [fromOpenid, today],
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 写一条好感流水。 */
export async function insertFavorLog(this: Database, input: {
    kind: 'bot' | 'pair'; fromOpenid: string; fromName: string; toOpenid: string; toName: string;
    delta: number; reason: string; message?: string; scene?: string; groupOpenid?: string; day: string;
  }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('favor_logs')}
       (\`kind\`, \`from_openid\`, \`from_name\`, \`to_openid\`, \`to_name\`, \`delta\`, \`reason\`,
        \`message\`, \`scene\`, \`group_openid\`, \`day\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [input.kind, input.fromOpenid, input.fromName.slice(0, 255), input.toOpenid, input.toName.slice(0, 255),
        Math.trunc(input.delta), input.reason.slice(0, 32), String(input.message ?? '').slice(0, 255),
        input.scene ?? '', input.groupOpenid ?? '', input.day],
    );
  }

/** 好感流水检索：按类型、涉及的人、关键词（名字/来源/留言）筛选，倒序分页。 */
export async function queryFavorLogs(this: Database, query: {
    kind?: string; openid?: string; keyword?: string; limit?: number; offset?: number;
    sort?: string; order?: string;
  } = {}): Promise<Paged<FavorLogRow>> {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (query.kind === 'bot' || query.kind === 'pair') {
      where.push('`kind` = ?');
      params.push(query.kind);
    }
    if (query.openid) {
      where.push('(`from_openid` = ? OR `to_openid` = ? OR `from_name` LIKE ? OR `to_name` LIKE ?)');
      const like = `%${escapeLike(query.openid)}%`;
      params.push(query.openid, query.openid, like, like);
    }
    if (query.keyword) {
      const like = `%${escapeLike(query.keyword)}%`;
      where.push('(`from_name` LIKE ? OR `to_name` LIKE ? OR `reason` LIKE ? OR `message` LIKE ?)');
      params.push(like, like, like, like);
    }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(1000, Math.trunc(query.limit ?? 50)));
    const offset = Math.max(0, Math.trunc(query.offset ?? 0));
    const columns: Record<string, string> = {
      kind: '`kind`', fromName: '`from_name`', from: '`from_name`', toName: '`to_name`',
      delta: '`delta`', reason: '`reason`', message: '`message`',
      createdAt: '`created_at`', time: '`created_at`',
    };
    const col = columns[String(query.sort || '')];
    const dir = query.order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col ? `${col} ${dir}, \`id\` DESC` : '`id` DESC';
    const [countRows, rows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}${clause}`, params),
      this.q<RowDataPacket[]>(
        `SELECT \`id\`, \`kind\`, \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
                \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`, \`delta\`, \`reason\`, \`message\`,
                \`scene\`, \`group_openid\` AS \`groupOpenid\`, \`day\`,
                DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
         FROM ${this.t('favor_logs')}${clause}
         ORDER BY ${orderBy} LIMIT ${limit} OFFSET ${offset}`,
        params,
      ),
    ]);
    return {
      total: Number(countRows[0]?.n ?? 0),
      rows: rows.map((row) => ({
        id: Number(row.id ?? 0),
        kind: String(row.kind ?? ''),
        fromOpenid: String(row.fromOpenid ?? ''),
        fromName: String(row.fromName ?? ''),
        toOpenid: String(row.toOpenid ?? ''),
        toName: String(row.toName ?? ''),
        delta: Number(row.delta ?? 0),
        reason: String(row.reason ?? ''),
        message: String(row.message ?? ''),
        scene: String(row.scene ?? ''),
        groupOpenid: String(row.groupOpenid ?? ''),
        day: String(row.day ?? ''),
        createdAt: String(row.createdAt ?? ''),
      })),
    };
  }

/** 群友之间的好感对（CP 榜）：双向两条各自一行，默认按单条分数倒序，可按列排序。 */
export async function listFavorPairs(this: Database, limit = 10, offset = 0, sort = '', order = ''): Promise<FavorPairRow[]> {
    const size = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const columns: Record<string, string> = {
      pair: '`from_name`', fromName: '`from_name`', toName: '`to_name`',
      score: '`score`', level: '`score`', totalGiven: '`total_given`', lastDate: '`last_date`',
    };
    const col = columns[String(sort || '')];
    const dir = order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col
      ? `${col} ${dir}, \`score\` DESC, \`total_given\` DESC, \`updated_at\` ASC`
      : '`score` DESC, `total_given` DESC, `updated_at` ASC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`from_openid\` AS \`fromOpenid\`, \`from_name\` AS \`fromName\`,
              \`to_openid\` AS \`toOpenid\`, \`to_name\` AS \`toName\`,
              \`score\`, \`total_given\` AS \`totalGiven\`,
              DATE_FORMAT(\`last_date\`, '%Y-%m-%d') AS \`lastDate\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('favor_pairs')} WHERE \`score\` > 0
       ORDER BY ${orderBy} LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      fromOpenid: String(row.fromOpenid ?? ''),
      fromName: String(row.fromName ?? ''),
      toOpenid: String(row.toOpenid ?? ''),
      toName: String(row.toName ?? ''),
      score: Number(row.score ?? 0),
      totalGiven: Number(row.totalGiven ?? 0),
      lastDate: row.lastDate ? String(row.lastDate) : null,
      updatedAt: String(row.updatedAt ?? ''),
    }));
  }

export async function countFavorPairs(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 群友人气榜：按收到的好感总分聚合，谁收的、来自几个人；默认总分倒序，可按列排序。 */
export async function listFavorReceived(this: Database, limit = 10, offset = 0, sort = '', order = ''): Promise<FavorReceivedRow[]> {
    const size = Math.max(1, Math.min(1000, Math.trunc(limit)));
    const skip = Math.max(0, Math.trunc(offset));
    const columns: Record<string, string> = {
      name: '`name`', received: '`received`', givers: '`givers`',
    };
    const col = columns[String(sort || '')];
    const dir = order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = col
      ? `${col} ${dir}, \`received\` DESC, \`givers\` DESC`
      : '`received` DESC, `givers` DESC';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`to_openid\` AS \`openid\`, MAX(\`to_name\`) AS \`name\`,
              SUM(\`score\`) AS \`received\`, COUNT(*) AS \`givers\`
       FROM ${this.t('favor_pairs')} WHERE \`score\` > 0
       GROUP BY \`to_openid\`
       ORDER BY ${orderBy} LIMIT ${size} OFFSET ${skip}`,
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? ''), name: String(row.name ?? ''),
      received: Number(row.received ?? 0), givers: Number(row.givers ?? 0),
    }));
  }

export async function countFavorReceived(this: Database): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT \`to_openid\`) AS \`n\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`,
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 某个人一共收到了多少群友好感、来自几个人。 */
export async function getFavorReceivedOf(this: Database, openid: string): Promise<{ received: number; givers: number }> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(SUM(\`score\`), 0) AS \`received\`, COUNT(*) AS \`givers\`
       FROM ${this.t('favor_pairs')} WHERE \`to_openid\` = ? AND \`score\` > 0`,
      [openid],
    );
    return { received: Number(rows[0]?.received ?? 0), givers: Number(rows[0]?.givers ?? 0) };
  }

/** 后台好感度概览卡用：参与人数、总好感、关系对、今日与累计记录数。 */
export async function favorStats(this: Database, today: string): Promise<{
    botUsers: number; botScore: number; pairCount: number; pairScore: number; todayCount: number; totalLogs: number;
  }> {
    const [botRows, pairRows, logRows, todayRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`score\`), 0) AS \`total\` FROM ${this.t('favor_bot')} WHERE \`score\` > 0`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`score\`), 0) AS \`total\` FROM ${this.t('favor_pairs')} WHERE \`score\` > 0`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('favor_logs')} WHERE \`day\` = ?`, [today]),
    ]);
    return {
      botUsers: Number(botRows[0]?.n ?? 0),
      botScore: Number(botRows[0]?.total ?? 0),
      pairCount: Number(pairRows[0]?.n ?? 0),
      pairScore: Number(pairRows[0]?.total ?? 0),
      todayCount: Number(todayRows[0]?.n ?? 0),
      totalLogs: Number(logRows[0]?.n ?? 0),
    };
  }

// ---- 趣味玩法（成就 / 赛马 / 转盘 / 炸弹 / 投票 / 宠物 / 结缘 / 周报） ----
export async function listAchievements(this: Database, openid: string): Promise<AchievementRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`code\`, DATE_FORMAT(\`unlocked_at\`, '%Y-%m-%d %H:%i:%s') AS \`unlockedAt\`
       FROM ${this.t('achievements')} WHERE \`openid\` = ? ORDER BY \`unlocked_at\` ASC`,
      [openid],
    );
    return rows.map((row) => ({
      openid: String(row.openid ?? openid), code: String(row.code ?? ''), unlockedAt: String(row.unlockedAt ?? ''),
    }));
  }

/** 解锁成就：已经解过返回 false（INSERT IGNORE 看 affectedRows）。 */
export async function unlockAchievement(this: Database, openid: string, code: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT IGNORE INTO ${this.t('achievements')} (\`openid\`, \`code\`) VALUES (?, ?)`,
      [openid, String(code).slice(0, 64)],
    );
    return result.affectedRows > 0;
  }

export async function countRaceWins(this: Database, openid: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('race_bets')} WHERE \`openid\` = ? AND \`won\` = 1`, [openid],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function countWheelSpins(this: Database, openid: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('wheel_logs')} WHERE \`openid\` = ?`, [openid],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function countWheelToday(this: Database, openid: string, day: string): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('wheel_logs')} WHERE \`openid\` = ? AND \`day\` = ?`, [openid, day],
    );
    return Number(rows[0]?.n ?? 0);
  }

/** 写一条转盘流水（抽完才写，用于每日限次与成就计数）。 */
export async function insertWheelLog(this: Database, input: { openid: string; name: string; prize: string; delta: number; day: string }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('wheel_logs')} (\`openid\`, \`name\`, \`prize\`, \`delta\`, \`day\`) VALUES (?, ?, ?, ?, ?)`,
      [input.openid, input.name.slice(0, 255), input.prize.slice(0, 64), Math.trunc(input.delta), input.day],
    );
  }

export async function getRaceBetOf(this: Database, day: string, openid: string): Promise<RaceBetRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? AND \`openid\` = ? ORDER BY \`id\` DESC LIMIT 1`,
      [day, openid],
    );
    return rows[0] ? this.normalizeRaceBet(rows[0]!) : null;
  }

export function normalizeRaceBet(this: Database, row: RowDataPacket): RaceBetRow {
    return {
      id: Number(row.id ?? 0), day: String(row.day ?? ''), openid: String(row.openid ?? ''),
      name: String(row.name ?? ''), horse: Number(row.horse ?? 0), stake: Number(row.stake ?? 0),
      odds: Number(row.odds ?? 0), checkinKey: String(row.checkin_key ?? ''),
      settled: Number(row.settled ?? 0) === 1, won: Number(row.won ?? 0) === 1,
      payout: Number(row.payout ?? 0), createdAt: String(row.created_at ?? ''),
    };
  }

export async function addRaceBet(this: Database, input: {
    day: string; openid: string; name: string; horse: number; stake: number; odds: number; checkinKey: string;
  }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('race_bets')}
       (\`day\`, \`openid\`, \`name\`, \`horse\`, \`stake\`, \`odds\`, \`checkin_key\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.day, input.openid, input.name.slice(0, 255), input.horse, Math.trunc(input.stake),
        Math.round(input.odds * 100) / 100, input.checkinKey],
    );
    return Number(result.insertId ?? 0);
  }

export async function listRaceBets(this: Database, day: string): Promise<RaceBetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? ORDER BY \`id\` ASC`, [day],
    );
    return rows.map((row) => this.normalizeRaceBet(row));
  }

export async function listUnsettledRaceBets(this: Database, day: string): Promise<RaceBetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('race_bets')} WHERE \`day\` = ? AND \`settled\` = 0`, [day],
    );
    return rows.map((row) => this.normalizeRaceBet(row));
  }

export async function settleRaceBet(this: Database, id: number, won: boolean, payout: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('race_bets')} SET \`settled\` = 1, \`won\` = ?, \`payout\` = ? WHERE \`id\` = ?`,
      [won ? 1 : 0, Math.trunc(payout), id],
    );
  }

// ---- 数字炸弹 ----
export async function getBomb(this: Database, groupOpenid: string): Promise<BombRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`
       FROM ${this.t('bombs')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    const row = rows[0];
    return row ? {
      groupOpenid: String(row.group_openid), low: Number(row.low ?? 1), high: Number(row.high ?? 100),
      secret: Number(row.secret ?? 0), active: Number(row.active ?? 0) === 1,
      startedBy: String(row.started_by ?? ''), guessCount: Number(row.guess_count ?? 0),
    } : null;
  }

export async function saveBomb(this: Database, input: { groupOpenid: string; low: number; high: number; secret: number; startedBy: string }): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('bombs')} (\`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`)
       VALUES (?, ?, ?, ?, 1, ?, 0)
       ON DUPLICATE KEY UPDATE \`low\` = VALUES(\`low\`), \`high\` = VALUES(\`high\`), \`secret\` = VALUES(\`secret\`),
         \`active\` = 1, \`started_by\` = VALUES(\`started_by\`), \`guess_count\` = 0`,
      [input.groupOpenid, Math.trunc(input.low), Math.trunc(input.high), Math.trunc(input.secret), input.startedBy],
    );
  }

export async function updateBombRange(this: Database, groupOpenid: string, low: number, high: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('bombs')} SET \`low\` = ?, \`high\` = ?, \`guess_count\` = \`guess_count\` + 1 WHERE \`group_openid\` = ?`,
      [Math.trunc(low), Math.trunc(high), groupOpenid],
    );
  }

export async function closeBomb(this: Database, groupOpenid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('bombs')} SET \`active\` = 0 WHERE \`group_openid\` = ?`, [groupOpenid]);
  }

// ---- 群投票 ----
export async function createVote(this: Database, input: {
    groupOpenid: string; title: string; options: string[]; createdBy: string; createdByName: string;
  }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('votes')} (\`group_openid\`, \`title\`, \`options_json\`, \`created_by\`, \`created_by_name\`)
       VALUES (?, ?, ?, ?, ?)`,
      [input.groupOpenid, input.title.slice(0, 200), JSON.stringify(input.options), input.createdBy,
        input.createdByName.slice(0, 255)],
    );
    return Number(result.insertId ?? 0);
  }

export function normalizeVote(this: Database, row: RowDataPacket): VoteRow {
    return {
      id: Number(row.id ?? 0), groupOpenid: String(row.group_openid ?? ''), title: String(row.title ?? ''),
      optionsJson: String(row.options_json ?? '[]'), createdBy: String(row.created_by ?? ''),
      createdByName: String(row.created_by_name ?? ''), closed: Number(row.closed ?? 0) === 1,
      createdAt: String(row.created_at ?? ''),
    };
  }

export async function getVote(this: Database, id: number): Promise<VoteRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\` FROM ${this.t('votes')} WHERE \`id\` = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.normalizeVote(rows[0]!) : null;
  }

export async function listVotes(this: Database, groupOpenid: string, onlyOpen = true, limit = 10): Promise<VoteRow[]> {
    const size = Math.max(1, Math.min(50, Math.trunc(limit)));
    const where = onlyOpen ? 'AND \`closed\` = 0' : '';
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\` FROM ${this.t('votes')}
       WHERE \`group_openid\` = ? ${where} ORDER BY \`id\` DESC LIMIT ${size}`,
      [groupOpenid],
    );
    return rows.map((row) => this.normalizeVote(row));
  }

export async function castVote(this: Database, voteId: number, openid: string, name: string, optionIndex: number): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('vote_ballots')} (\`vote_id\`, \`user_openid\`, \`name\`, \`option_index\`)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`option_index\` = VALUES(\`option_index\`)`,
      [voteId, openid, name.slice(0, 255), Math.trunc(optionIndex)],
    );
  }

export async function listBallots(this: Database, voteId: number): Promise<VoteBallotRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`vote_id\`, \`user_openid\`, \`name\`, \`option_index\` FROM ${this.t('vote_ballots')} WHERE \`vote_id\` = ?`,
      [voteId],
    );
    return rows.map((row) => ({
      voteId: Number(row.vote_id ?? 0), userOpenid: String(row.user_openid ?? ''),
      name: String(row.name ?? ''), optionIndex: Number(row.option_index ?? 0),
    }));
  }

export async function closeVote(this: Database, voteId: number): Promise<void> {
    await this.q(`UPDATE ${this.t('votes')} SET \`closed\` = 1 WHERE \`id\` = ?`, [voteId]);
  }

// ---- 群宠物 ----
export function normalizePet(this: Database, row: RowDataPacket): PetRow {
    return {
      groupOpenid: String(row.group_openid ?? ''), name: String(row.name ?? ''), exp: Number(row.exp ?? 0),
      feeds: Number(row.feeds ?? 0), lastFedBy: String(row.last_fed_by ?? ''),
      lastFedAt: row.last_fed_at ? String(row.last_fed_at) : null, createdAt: String(row.created_at ?? ''),
    };
  }

export async function getPet(this: Database, groupOpenid: string): Promise<PetRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`name\`, \`exp\`, \`feeds\`, \`last_fed_by\`,
              DATE_FORMAT(\`last_fed_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`last_fed_at\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('pets')} WHERE \`group_openid\` = ? LIMIT 1`, [groupOpenid],
    );
    return rows[0] ? this.normalizePet(rows[0]!) : null;
  }

export async function ensurePet(this: Database, groupOpenid: string, name: string): Promise<PetRow> {
    await this.q(
      `INSERT IGNORE INTO ${this.t('pets')} (\`group_openid\`, \`name\`) VALUES (?, ?)`,
      [groupOpenid, name.slice(0, 64)],
    );
    return (await this.getPet(groupOpenid))!;
  }

export async function feedPet(this: Database, groupOpenid: string, expDelta: number, fedBy: string): Promise<PetRow> {
    await this.q(
      `UPDATE ${this.t('pets')} SET \`exp\` = \`exp\` + ?, \`feeds\` = \`feeds\` + 1,
         \`last_fed_by\` = ?, \`last_fed_at\` = NOW(3) WHERE \`group_openid\` = ?`,
      [Math.trunc(expDelta), fedBy.slice(0, 64), groupOpenid],
    );
    return (await this.getPet(groupOpenid))!;
  }

export async function renamePet(this: Database, groupOpenid: string, name: string): Promise<void> {
    await this.q(`UPDATE ${this.t('pets')} SET \`name\` = ? WHERE \`group_openid\` = ?`, [name.slice(0, 64), groupOpenid]);
  }

/** 距该宠物上次被喂多少秒（无记录 / 没喂过返回 null）。 */
export async function getPetFeedAgo(this: Database, groupOpenid: string): Promise<number | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`last_fed_at\`, TIMESTAMPDIFF(SECOND, \`last_fed_at\`, NOW(3)) AS \`ago\` FROM ${this.t('pets')} WHERE \`group_openid\` = ?`,
      [groupOpenid],
    );
    const value = rows[0]?.ago;
    return value === null || value === undefined ? null : Math.max(0, Number(value));
  }

// ---- 结缘 ----
export async function getBondBetween(this: Database, aOpenid: string, bOpenid: string): Promise<BondRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} WHERE \`a_openid\` = ? AND \`b_openid\` = ? LIMIT 1`,
      [aOpenid, bOpenid],
    );
    const row = rows[0];
    return row ? {
      aOpenid: String(row.a_openid), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    } : null;
  }

export async function listBondsOf(this: Database, openid: string): Promise<BondRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} WHERE \`a_openid\` = ? OR \`b_openid\` = ? ORDER BY \`created_at\` ASC`,
      [openid, openid],
    );
    return rows.map((row) => ({
      aOpenid: String(row.a_openid), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    }));
  }

export async function createBond(this: Database, aOpenid: string, aName: string, bOpenid: string, bName: string): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT IGNORE INTO ${this.t('bonds')} (\`a_openid\`, \`b_openid\`, \`a_name\`, \`b_name\`) VALUES (?, ?, ?, ?)`,
      [aOpenid, bOpenid, aName.slice(0, 255), bName.slice(0, 255)],
    );
    return result.affectedRows > 0;
  }

export async function removeBond(this: Database, aOpenid: string, bOpenid: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('bonds')} WHERE \`a_openid\` = ? AND \`b_openid\` = ?`, [aOpenid, bOpenid],
    );
    return result.affectedRows;
  }

// ---- 恋爱模拟「心动物语」 ----
export function loveSaveFromRow(this: Database, row: RowDataPacket): LoveSaveRow {
    return {
      openid: String(row.openid ?? ''),
      characterId: String(row.character_id ?? ''),
      chapter: Math.max(0, Number(row.chapter ?? 0)),
      affection: Number(row.affection ?? 0),
      trust: Number(row.trust ?? 0),
      heart: Number(row.heart ?? 0),
      ending: String(row.ending ?? ''),
      updatedAt: String(row.updated_at ?? ''),
    };
  }

export async function getLoveSave(this: Database, openid: string, characterId: string): Promise<LoveSaveRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('love_saves')} WHERE \`openid\` = ? AND \`character_id\` = ? LIMIT 1`,
      [openid, characterId],
    );
    const row = rows[0];
    return row ? this.loveSaveFromRow(row) : null;
  }

export async function listLoveSaves(this: Database, openid: string): Promise<LoveSaveRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT * FROM ${this.t('love_saves')} WHERE \`openid\` = ? ORDER BY \`updated_at\` DESC`,
      [openid],
    );
    return rows.map((row) => this.loveSaveFromRow(row));
  }

/** 新建或更新存档（整行 upsert）。 */
export async function saveLoveSave(this: Database, save: LoveSaveRow): Promise<boolean> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('love_saves')}
        (\`openid\`, \`character_id\`, \`chapter\`, \`affection\`, \`trust\`, \`heart\`, \`ending\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        \`chapter\` = VALUES(\`chapter\`), \`affection\` = VALUES(\`affection\`),
        \`trust\` = VALUES(\`trust\`), \`heart\` = VALUES(\`heart\`), \`ending\` = VALUES(\`ending\`)`,
      [save.openid, save.characterId, save.chapter, save.affection, save.trust, save.heart, save.ending],
    );
    return result.affectedRows > 0;
  }

export async function deleteLoveSave(this: Database, openid: string, characterId: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('love_saves')} WHERE \`openid\` = ? AND \`character_id\` = ?`, [openid, characterId],
    );
    return result.affectedRows;
  }

// ---- 海龟汤（soup_games） ----
export function soupGameSelect(this: Database): string {
    const T = this.t('soup_games');
    return 'SELECT id, scene_key AS sceneKey, puzzle_id AS puzzleId, status,' +
      ' started_by AS startedBy, started_by_name AS startedByName,' +
      ' solved_by AS solvedBy, solved_by_name AS solvedByName,' +
      ' questions, hints, day,' +
      " DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt," +
      " DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS updatedAt," +
      " IFNULL(DATE_FORMAT(finished_at, '%Y-%m-%d %H:%i:%s'), '') AS finishedAt" +
      ' FROM ' + T;
  }

export function normalizeSoupRow(this: Database, row: RowDataPacket): SoupGameRow {
    return {
      id: Number(row.id ?? 0),
      sceneKey: String(row.sceneKey ?? ''),
      puzzleId: Number(row.puzzleId ?? 0),
      status: String(row.status ?? 'playing'),
      startedBy: String(row.startedBy ?? ''),
      startedByName: String(row.startedByName ?? ''),
      solvedBy: String(row.solvedBy ?? ''),
      solvedByName: String(row.solvedByName ?? ''),
      questions: Number(row.questions ?? 0),
      hints: Number(row.hints ?? 0),
      day: String(row.day ?? ''),
      createdAt: String(row.createdAt ?? ''),
      updatedAt: String(row.updatedAt ?? ''),
      finishedAt: String(row.finishedAt ?? ''),
    };
  }

export async function getSoupGame(this: Database, id: number): Promise<SoupGameRow | null> {
    const rows = await this.q<RowDataPacket[]>(this.soupGameSelect() + ' WHERE id = ? LIMIT 1', [id]);
    return rows[0] ? this.normalizeSoupRow(rows[0]) : null;
  }

/** 当前会话进行中的那一局。 */
export async function getActiveSoup(this: Database, sceneKey: string): Promise<SoupGameRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      this.soupGameSelect() + " WHERE scene_key = ? AND status = 'playing' ORDER BY id DESC LIMIT 1",
      [sceneKey],
    );
    return rows[0] ? this.normalizeSoupRow(rows[0]) : null;
  }

/** 开一局，返回新行 id。 */
export async function startSoupGame(this: Database, input: { sceneKey: string; puzzleId: number; startedBy: string; startedByName: string; day: string }): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      'INSERT INTO ' + this.t('soup_games') + ' (scene_key, puzzle_id, started_by, started_by_name, day) VALUES (?, ?, ?, ?, ?)',
      [input.sceneKey.slice(0, 255), Math.trunc(input.puzzleId), input.startedBy.slice(0, 255),
        input.startedByName.slice(0, 255), input.day.slice(0, 10)],
    );
    return Number(result.insertId ?? 0);
  }

/** 提问 / 提示次数 +1。 */
export async function bumpSoupProgress(this: Database, id: number, kind: 'questions' | 'hints'): Promise<void> {
    const column = kind === 'hints' ? 'hints' : 'questions';
    await this.q(
      'UPDATE ' + this.t('soup_games') + ' SET ' + column + ' = ' + column + " + 1 WHERE id = ? AND status = 'playing'",
      [id],
    );
  }

/** 结束一局：solved（猜中）/ revealed（揭底）/ abandoned（放弃）。 */
export async function finishSoupGame(this: Database, id: number, input: { status: 'solved' | 'revealed' | 'abandoned'; solvedBy?: string; solvedByName?: string }): Promise<void> {
    await this.q(
      'UPDATE ' + this.t('soup_games') + ' SET status = ?, solved_by = ?, solved_by_name = ?, finished_at = NOW(3) WHERE id = ?',
      [input.status, (input.solvedBy ?? '').slice(0, 255), (input.solvedByName ?? '').slice(0, 255), id],
    );
  }

/** 这个会话最近玩过的题号（抽新题时避开）。 */
export async function listRecentSoupIds(this: Database, sceneKey: string, limit = 120): Promise<number[]> {
    const size = Math.max(1, Math.min(1000, Math.floor(limit)));
    const rows = await this.q<RowDataPacket[]>(
      'SELECT puzzle_id AS puzzleId FROM ' + this.t('soup_games') + ' WHERE scene_key = ? ORDER BY id DESC LIMIT ?',
      [sceneKey, size],
    );
    return rows.map((row) => Number(row.puzzleId) || 0);
  }

/** 后台对局记录：按状态 / 日期筛，倒序分页。 */
export async function querySoupGames(this: Database, filter: { status?: string; day?: string; limit?: number; offset?: number } = {}): Promise<Paged<SoupGameRow>> {
    const limit = Math.max(1, Math.min(200, Math.floor(filter.limit ?? 30)));
    const offset = Math.max(0, Math.floor(filter.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];
    const allowed = ['playing', 'solved', 'revealed', 'abandoned'];
    if (filter.status && allowed.includes(filter.status)) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.day) {
      where.push('day = ?');
      params.push(String(filter.day).slice(0, 10));
    }
    const clause = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const rows = await this.q<RowDataPacket[]>(
      this.soupGameSelect() + clause + ' ORDER BY id DESC LIMIT ? OFFSET ?',
      [...params, limit, offset],
    );
    const [count] = await this.q<RowDataPacket[]>(
      'SELECT COUNT(*) AS n FROM ' + this.t('soup_games') + clause, params,
    );
    return { rows: rows.map((row) => this.normalizeSoupRow(row)), total: Number(count?.n ?? 0) };
  }

/** 后台概览：全网 / 当日 的对局数、进行中、已解出。 */
export async function soupStats(this: Database, day: string): Promise<{ total: number; playing: number; solved: number; revealed: number; todayTotal: number; todaySolved: number }> {
    const rows = await this.q<RowDataPacket[]>(
      'SELECT COUNT(*) AS total,' +
      " COALESCE(SUM(status = 'playing'), 0) AS playing," +
      " COALESCE(SUM(status = 'solved'), 0) AS solved," +
      " COALESCE(SUM(status = 'revealed'), 0) AS revealed," +
      ' COALESCE(SUM(day = ?), 0) AS todayTotal,' +
      " COALESCE(SUM(day = ? AND status = 'solved'), 0) AS todaySolved" +
      ' FROM ' + this.t('soup_games'),
      [day, day],
    );
    const row = rows[0] ?? {};
    return {
      total: Number(row.total ?? 0), playing: Number(row.playing ?? 0), solved: Number(row.solved ?? 0),
      revealed: Number(row.revealed ?? 0), todayTotal: Number(row.todayTotal ?? 0), todaySolved: Number(row.todaySolved ?? 0),
    };
  }

// ---- 趣味玩法 · 后台统计 ----
/** 后台「趣味玩法」概览：成就 / 赛马 / 转盘 / 投票 / 宠物 / 结缘 / 炸弹的汇总数。 */
export async function funOverviewStats(this: Database, day: string): Promise<{
    unlocked: number; achievers: number;
    raceBetsToday: number; raceStakeToday: number; raceUnsettledToday: number; raceWonToday: number;
    wheelToday: number; wheelTotal: number;
    openVotes: number; totalVotes: number; ballots: number;
    pets: number; bonds: number; activeBombs: number;
  }> {
    const [achievements, race, wheel, votes, ballots, pets, bonds, bombs] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(DISTINCT \`openid\`) AS \`people\`, COUNT(*) AS \`n\` FROM ${this.t('achievements')}`),
      this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, COALESCE(SUM(\`stake\`), 0) AS \`stake\`,
                COALESCE(SUM(CASE WHEN \`settled\` = 0 THEN 1 ELSE 0 END), 0) AS \`unsettled\`,
                COALESCE(SUM(CASE WHEN \`won\` = 1 THEN 1 ELSE 0 END), 0) AS \`won\`
         FROM ${this.t('race_bets')} WHERE \`day\` = ?`, [day],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN \`day\` = ? THEN 1 ELSE 0 END), 0) AS \`today\`, COUNT(*) AS \`total\`
         FROM ${this.t('wheel_logs')}`, [day],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN \`closed\` = 0 THEN 1 ELSE 0 END), 0) AS \`open\`, COUNT(*) AS \`total\` FROM ${this.t('votes')}`,
      ),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('vote_ballots')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('pets')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('bonds')}`),
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('bombs')} WHERE \`active\` = 1`),
    ]);
    return {
      unlocked: Number(achievements[0]?.n ?? 0), achievers: Number(achievements[0]?.people ?? 0),
      raceBetsToday: Number(race[0]?.n ?? 0), raceStakeToday: Number(race[0]?.stake ?? 0),
      raceUnsettledToday: Number(race[0]?.unsettled ?? 0), raceWonToday: Number(race[0]?.won ?? 0),
      wheelToday: Number(wheel[0]?.today ?? 0), wheelTotal: Number(wheel[0]?.total ?? 0),
      openVotes: Number(votes[0]?.open ?? 0), totalVotes: Number(votes[0]?.total ?? 0),
      ballots: Number(ballots[0]?.n ?? 0), pets: Number(pets[0]?.n ?? 0),
      bonds: Number(bonds[0]?.n ?? 0), activeBombs: Number(bombs[0]?.n ?? 0),
    };
  }

/** 成就解锁人数（按 code 聚合，后台徽章墙用）。 */
export async function achievementUnlockCounts(this: Database): Promise<Array<{ code: string; count: number }>> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`code\`, COUNT(*) AS \`n\` FROM ${this.t('achievements')} GROUP BY \`code\``,
    );
    return rows.map((row) => ({ code: String(row.code ?? ''), count: Number(row.n ?? 0) }));
  }

/** 转盘流水（倒序，后台展示用）。 */
export async function listWheelLogs(this: Database, limit = 50): Promise<Array<{ id: number; openid: string; name: string; prize: string; delta: number; day: string; createdAt: string }>> {
    const size = Math.max(1, Math.min(200, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`openid\`, \`name\`, \`prize\`, \`delta\`, \`day\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('wheel_logs')} ORDER BY \`id\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => ({
      id: Number(row.id ?? 0), openid: String(row.openid ?? ''), name: String(row.name ?? ''),
      prize: String(row.prize ?? ''), delta: Number(row.delta ?? 0), day: String(row.day ?? ''),
      createdAt: String(row.createdAt ?? ''),
    }));
  }

/** 最近的投票（含已结束），倒序。 */
export async function listRecentVotes(this: Database, limit = 20): Promise<VoteRow[]> {
    const size = Math.max(1, Math.min(100, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT *, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('votes')} ORDER BY \`id\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => this.normalizeVote(row));
  }

/** 所有群宠物（后台列表用）。 */
export async function listAllPets(this: Database, limit = 100): Promise<PetRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`name\`, \`exp\`, \`feeds\`, \`last_fed_by\`,
              DATE_FORMAT(\`last_fed_at\`, '%Y-%m-%d %H:%i:%s.%f') AS \`last_fed_at\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('pets')} ORDER BY \`exp\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => this.normalizePet(row));
  }

/** 最近的结缘（后台列表用）。 */
export async function listRecentBonds(this: Database, limit = 100): Promise<BondRow[]> {
    const size = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`a_openid\`, \`a_name\`, \`b_openid\`, \`b_name\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`created_at\`
       FROM ${this.t('bonds')} ORDER BY \`created_at\` DESC LIMIT ${size}`,
    );
    return rows.map((row) => ({
      aOpenid: String(row.a_openid ?? ''), aName: String(row.a_name ?? ''),
      bOpenid: String(row.b_openid ?? ''), bName: String(row.b_name ?? ''), createdAt: String(row.created_at ?? ''),
    }));
  }

/** 进行中的数字炸弹（后台列表用）。 */
export async function listActiveBombs(this: Database): Promise<BombRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\`, \`low\`, \`high\`, \`secret\`, \`active\`, \`started_by\`, \`guess_count\`
       FROM ${this.t('bombs')} WHERE \`active\` = 1 ORDER BY \`updated_at\` DESC LIMIT 50`,
    );
    return rows.map((row) => ({
      groupOpenid: String(row.group_openid ?? ''), low: Number(row.low ?? 1), high: Number(row.high ?? 100),
      secret: Number(row.secret ?? 0), active: Number(row.active ?? 0) === 1,
      startedBy: String(row.started_by ?? ''), guessCount: Number(row.guess_count ?? 0),
    }));
  }

/** 周报用的个人本周发言：总数 / 字数 / 每小时分布 / 每天分布 / 常用命令。 */
export async function weekReportStats(this: Database, openid: string, from: string, to: string): Promise<{
    total: number; chars: number;
    hours: Array<{ hour: number; count: number }>;
    days: Array<{ day: string; count: number }>;
    commands: Array<{ command: string; count: number }>;
  }> {
    const [totals, hours, days, commands] = await Promise.all([
      this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, COALESCE(SUM(CHAR_LENGTH(\`content\`)), 0) AS \`chars\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ?`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT HOUR(\`received_at\`) AS \`hour\`, COUNT(*) AS \`n\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ? GROUP BY HOUR(\`received_at\`)`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT DATE_FORMAT(\`received_at\`, '%Y-%m-%d') AS \`day\`, COUNT(*) AS \`n\` FROM ${this.t('messages')}
         WHERE \`user_openid\` = ? AND \`received_at\` >= ? AND \`received_at\` < ?
         GROUP BY DATE_FORMAT(\`received_at\`, '%Y-%m-%d')`,
        [openid, from, to],
      ),
      this.q<RowDataPacket[]>(
        `SELECT \`command\`, COUNT(*) AS \`n\` FROM ${this.t('command_usage')}
         WHERE \`user_openid\` = ? AND \`used_at\` >= ? AND \`used_at\` < ? GROUP BY \`command\` ORDER BY \`n\` DESC LIMIT 5`,
        [openid, from, to],
      ),
    ]);
    return {
      total: Number(totals[0]?.n ?? 0),
      chars: Number(totals[0]?.chars ?? 0),
      hours: hours.map((row) => ({ hour: Number(row.hour ?? 0), count: Number(row.n ?? 0) })),
      days: days.map((row) => ({ day: String(row.day ?? ''), count: Number(row.n ?? 0) })),
      commands: commands.map((row) => ({ command: String(row.command ?? ''), count: Number(row.n ?? 0) })),
    };
  }
