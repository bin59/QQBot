import fs from 'node:fs';
import path from 'node:path';
import type { PoolConnection } from 'mysql2/promise';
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
  normalizeMcUuid,
  StoreFile,
} from './types';
import type { Database } from '../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

/**
   * 一次性把旧的「钓鱼积分」（`game_stats.coins`）并入唯一积分账户（`bot_checkins.points`）。
   * 统一后钓鱼和签到都往同一份积分里加，`coins` 只作历史字段并在合并后清零。
   * 用 `bot_meta.points_unified` 幂等，重复启动不会重复加。
   */
export async function migrateUnifiedPoints(this: Database): Promise<void> {
    try {
      const marks = await this.q<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'points_unified'`,
      );
      if (marks.length > 0) return;
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`openid\`, \`data_json\` AS \`dataJson\` FROM ${this.t('game_stats')}`,
      );
      let merged = 0;
      for (const row of rows) {
        const openid = String(row.openid ?? '');
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(row.dataJson ?? '{}')) as Record<string, unknown>;
        } catch {
          continue;
        }
        const coins = Math.floor(Number(data.coins ?? 0));
        if (!openid || !Number.isFinite(coins) || coins <= 0) continue;
        // 优先并到已有签到行（群聊优先），都没有才新建群聊账户
        const existing = (await this.getCheckin(`group:${openid}`)) ?? (await this.getCheckin(`c2c:${openid}`));
        const key = existing?.key ?? `group:${openid}`;
        let name = existing?.name ?? '';
        if (!name) {
          const memberRows = await this.q<RowDataPacket[]>(
            `SELECT \`name\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1`,
            [openid],
          );
          name = String(memberRows[0]?.name ?? '');
        }
        // 旧钓鱼币本质是钓鱼收入，标记来源，经验按 20% 折算
        await this.addCheckinPoints(key, name, coins, 'fish');
        data.coins = 0;
        await this.setGameData(openid, JSON.stringify(data));
        merged += 1;
      }
      await this.q(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('points_unified', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      if (merged > 0) this.log.info('钓鱼积分已并入统一积分账户', { users: merged });
    } catch (error) {
      this.log.warn('钓鱼积分合并失败，跳过', { error: String(error) });
    }
  }

/**
   * 老库补列：签到表加 `spent_points`（抽卡花掉的积分）与 `fish_points`（钓鱼累计收入）。
   * 等级/经验按 `points + spent_points` 计算，所以花积分抽卡不会掉级；
   * 钓鱼收入只按 20% 折算经验，所以需要单独记一份来源。
   */
export async function migrateCheckinColumns(this: Database, conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'checkins', 'spent_points', '`spent_points` INT NOT NULL DEFAULT 0');
    await this.ensureColumn(conn, 'checkins', 'fish_points', '`fish_points` INT NOT NULL DEFAULT 0');
  }

/** 老库补列：群配置加 `chat_enabled`（本群是否允许机器人接闲聊）。 */
export async function migrateGroupConfigColumns(this: Database, conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'group_config', 'chat_enabled', '`chat_enabled` TINYINT(1) DEFAULT NULL');
  }

/**
   * 老库补列：群友表拆出「群昵称」和「QQ 名字」。
   * 旧版只有一个 `name`，群里取群名片、私聊取 QQ 名字，两个值来回覆盖，
   * 结果把「群名片 ↔ QQ 名字」误记成改名。这里补列 + 从历史消息回填一次，
   * 并把已经误记的这类记录删掉（用 `bot_meta` 幂等，只跑一次）。
   */
export async function migrateMemberNameColumns(this: Database, conn: PoolConnection): Promise<void> {
    await this.ensureColumn(conn, 'members', 'group_name', '`group_name` VARCHAR(255) NOT NULL DEFAULT \'\'');
    await this.ensureColumn(conn, 'members', 'c2c_name', '`c2c_name` VARCHAR(255) NOT NULL DEFAULT \'\'');
    await this.ensureColumn(conn, 'members', 'last_group_openid', '`last_group_openid` VARCHAR(255) NOT NULL DEFAULT \'\'');
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_name_split'`,
      );
      if (marks.length > 0) return;

      // 回填：每人最近一条群消息的昵称 = 群名片，最近一条私聊消息的昵称 = QQ 名字
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`author_name\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'group' AND \`author_name\` <> '') g
           ON g.\`user_openid\` = m.\`openid\` AND g.\`rn\` = 1
         SET m.\`group_name\` = g.\`author_name\`
         WHERE m.\`group_name\` = ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`author_name\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'c2c' AND \`author_name\` <> '') c
           ON c.\`user_openid\` = m.\`openid\` AND c.\`rn\` = 1
         SET m.\`c2c_name\` = c.\`author_name\`
         WHERE m.\`c2c_name\` = ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN (SELECT \`user_openid\`, \`group_openid\`,
                      ROW_NUMBER() OVER (PARTITION BY \`user_openid\` ORDER BY \`received_at\` DESC) AS \`rn\`
               FROM ${this.t('messages')} WHERE \`scene\` = 'group' AND \`group_openid\` <> '') g
           ON g.\`user_openid\` = m.\`openid\` AND g.\`rn\` = 1
         SET m.\`last_group_openid\` = g.\`group_openid\`
         WHERE m.\`last_group_openid\` = ''`,
      );

      // 回填补刀：老库的消息可能已经被清过，但签到表按 `group:openid` / `c2c:openid` 存过当时的名字
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('group:', m.\`openid\`)
         SET m.\`group_name\` = c.\`name\`
         WHERE m.\`group_name\` = '' AND c.\`name\` <> ''`,
      );
      await conn.query(
        `UPDATE ${this.t('members')} m
         JOIN ${this.t('checkins')} c ON c.\`key\` = CONCAT('c2c:', m.\`openid\`)
         SET m.\`c2c_name\` = c.\`name\`
         WHERE m.\`c2c_name\` = '' AND c.\`name\` <> ''`,
      );

      // 清掉「群名片 → QQ 名字」和「QQ 名字 → 群名片」这类被误判成改名的记录
      // （MySQL 在未选库的连接上不支持多表 DELETE，所以先查 id 再按 id 删）
      const [badRows] = await conn.query<RowDataPacket[]>(
        `SELECT h.\`id\` AS \`id\` FROM ${this.t('member_names')} h
         JOIN ${this.t('members')} m ON m.\`openid\` = h.\`openid\`
         WHERE m.\`group_name\` <> '' AND m.\`c2c_name\` <> '' AND (
               (h.\`scene\` = 'c2c' AND h.\`old_name\` = m.\`group_name\` AND h.\`new_name\` = m.\`c2c_name\`)
            OR (h.\`scene\` = 'group' AND h.\`old_name\` = m.\`c2c_name\` AND h.\`new_name\` = m.\`group_name\`)
         )`,
      );
      const badIds = badRows.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
      if (badIds.length > 0) {
        await conn.query(
          `DELETE FROM ${this.t('member_names')} WHERE \`id\` IN (${badIds.map(() => '?').join(',')})`,
          badIds,
        );
      }
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_name_split', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      if (badIds.length > 0) {
        this.log.info('已清理群名片/QQ 名字互相覆盖产生的误记改名', { rows: badIds.length });
      }
    } catch (error) {
      this.log.warn('群友名称拆列迁移失败，跳过', { error: String(error) });
    }
  }

/**
   * 从历史消息回填「谁在哪个群」和「见过哪些群」。
   * 用 `bot_meta.member_groups_v1` 幂等，只跑一次；之后的增量由 `upsertMember` 写。
   */
export async function migrateMemberGroups(this: Database, conn: PoolConnection): Promise<void> {
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_groups_v1'`,
      );
      if (marks.length > 0) return;

      await conn.query(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`first_seen\`, \`last_seen\`)
         SELECT \`user_openid\`, \`group_openid\`, COUNT(*), MIN(\`received_at\`), MAX(\`received_at\`)
         FROM ${this.t('messages')}
         WHERE \`scene\` = 'group' AND \`group_openid\` <> '' AND \`user_openid\` <> ''
         GROUP BY \`user_openid\`, \`group_openid\`
         ON DUPLICATE KEY UPDATE
           \`message_count\` = VALUES(\`message_count\`),
           \`first_seen\` = LEAST(\`first_seen\`, VALUES(\`first_seen\`)),
           \`last_seen\` = GREATEST(\`last_seen\`, VALUES(\`last_seen\`))`,
      );
      await conn.query(
        `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`)
         SELECT \`group_openid\`, MAX(\`received_at\`) FROM ${this.t('messages')}
         WHERE \`group_openid\` <> '' GROUP BY \`group_openid\`
         ON DUPLICATE KEY UPDATE \`last_seen\` = GREATEST(\`last_seen\`, VALUES(\`last_seen\`))`,
      );
      // 发送目标里人工填的标签，可以当群名先用着（官方接口刷新会覆盖）
      await conn.query(
        `UPDATE ${this.t('groups')} g
         JOIN ${this.t('send_targets')} t ON t.\`scene\` = 'group' AND t.\`openid\` = g.\`group_openid\`
         SET g.\`name\` = t.\`label\`
         WHERE g.\`name\` = '' AND t.\`label\` <> ''`,
      );
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_groups_v1', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      this.log.info('已从历史消息回填群友-群归属');
    } catch (error) {
      this.log.warn('群友-群归属回填失败，跳过', { error: String(error) });
    }
  }

/**
   * 群名片按群单独记（`member_groups.group_card`）：老库刚加列时一次性回填。
   * 1) 先用 `bot_members.group_name` 回填它最近说话的那个群（`last_group_openid`）；
   * 2) 其它群再从历史群消息里取每个人在该群最后说的名字。
   * 用 `bot_meta.member_group_card_v1` 幂等，只跑一次。
   */
export async function migrateMemberGroupCards(this: Database, conn: PoolConnection): Promise<void> {
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'member_group_card_v1'`,
      );
      if (marks.length > 0) return;
      // 先：最近说话的群（快）
      await conn.query(
        `UPDATE ${this.t('member_groups')} mg
         JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
         SET mg.\`group_card\` = m.\`group_name\`
         WHERE mg.\`group_card\` = '' AND m.\`group_name\` <> ''
           AND m.\`last_group_openid\` = mg.\`group_openid\``,
      );
      // 再：其它群从历史群消息里取最后一次说的名字（该成员在该群）
      await conn.query(
        `UPDATE ${this.t('member_groups')} mg
         JOIN (
           SELECT \`user_openid\`, \`group_openid\`,
                  SUBSTRING_INDEX(GROUP_CONCAT(\`author_name\` ORDER BY \`received_at\` DESC, \`id\` DESC SEPARATOR '\x1f'), '\x1f', 1) AS \`card\`
           FROM ${this.t('messages')}
           WHERE \`scene\` = 'group' AND \`author_name\` <> '' AND \`group_openid\` <> '' AND \`user_openid\` <> ''
           GROUP BY \`user_openid\`, \`group_openid\`
         ) x ON x.\`user_openid\` = mg.\`openid\` AND x.\`group_openid\` = mg.\`group_openid\`
         SET mg.\`group_card\` = x.\`card\`
         WHERE mg.\`group_card\` = ''`,
      );
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('member_group_card_v1', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
      this.log.info('已回填各群群名片');
    } catch (error) {
      this.log.warn('各群群名片回填失败，跳过', { error: String(error) });
    }
  }

/**
   * 幂等补列：MySQL 8 没有 ADD COLUMN IF NOT EXISTS，先用 information_schema 判断。
   * 失败只 warn 不阻断启动（老库没权限改表时，机器人仍能跑起来）。
   */
export async function ensureColumn(this: Database, 
    conn: PoolConnection,
    table: 'checkins' | 'group_config' | 'members' | 'member_groups' | 'custom_commands' | 'guilds' | 'groups' | 'activities' | 'messages' | 'greeting_images',
    column: string,
    ddl: string,
  ): Promise<void> {
    try {
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT \`COLUMN_NAME\` AS \`name\` FROM information_schema.\`COLUMNS\`
         WHERE \`TABLE_SCHEMA\` = ? AND \`TABLE_NAME\` = ? AND \`COLUMN_NAME\` = ?`,
        [this.dbName, `${this.prefix}${table}`, column],
      );
      if (rows.length > 0) return;
      await conn.query(`ALTER TABLE ${this.t(table)} ADD COLUMN ${ddl}`);
      this.log.info('表已补充列', { table: `${this.prefix}${table}`, column });
    } catch (error) {
      this.log.warn('补列失败，跳过', { table, column, error: String(error) });
    }
  }

/**
   * 幂等补索引：MySQL 8 没有 ADD INDEX IF NOT EXISTS，先查 information_schema.STATISTICS。
   * 失败只 warn 不阻断启动（老库没权限改表时，机器人仍能跑起来）。
   */
export async function ensureIndex(this: Database,
    conn: PoolConnection,
    table: 'messages' | 'greeting_images',
    indexName: string,
    ddl: string,
  ): Promise<void> {
    try {
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT \`INDEX_NAME\` AS \`name\` FROM information_schema.\`STATISTICS\`
         WHERE \`TABLE_SCHEMA\` = ? AND \`TABLE_NAME\` = ? AND \`INDEX_NAME\` = ? LIMIT 1`,
        [this.dbName, `${this.prefix}${table}`, indexName],
      );
      if (rows.length > 0) return;
      await conn.query(`ALTER TABLE ${this.t(table)} ADD ${ddl}`);
      this.log.info('表已补充索引', { table: `${this.prefix}${table}`, index: indexName });
    } catch (error) {
      this.log.warn('补索引失败，跳过', { table, index: indexName, error: String(error) });
    }
  }

/**
   * 旧版本把日志时间按 UTC 写库（其余表都是本地时间），这里一次性对齐到本地时间。
   * 用 bot_meta 做幂等标记，重复启动不会重复偏移。
   */
export async function migrateLogTimezone(this: Database, conn: PoolConnection): Promise<void> {
    try {
      const [marks] = await conn.query<RowDataPacket[]>(
        `SELECT \`v\` FROM ${this.t('meta')} WHERE \`k\` = 'log_time_local'`,
      );
      if (marks.length > 0) return;
      // getTimezoneOffset 返回「本地比 UTC 晚的分钟数」的相反数，东八区为 -480
      const offsetMinutes = -new Date().getTimezoneOffset();
      if (offsetMinutes !== 0) {
        const [result] = await conn.query<ResultSetHeader>(
          `UPDATE ${this.t('logs')} SET \`time\` = DATE_ADD(\`time\`, INTERVAL ? MINUTE)`,
          [offsetMinutes],
        );
        if (result.affectedRows > 0) {
          this.log.info('历史日志时间已对齐本地时区', { rows: result.affectedRows, offsetMinutes });
        }
      }
      await conn.query(
        `INSERT INTO ${this.t('meta')} (\`k\`, \`v\`) VALUES ('log_time_local', '1')
         ON DUPLICATE KEY UPDATE \`v\` = '1'`,
      );
    } catch (error) {
      this.log.warn('日志时区迁移失败，跳过', { error: String(error) });
    }
  }

/** 把旧 data/store.json 的数据导入 MySQL，重复执行不会重复插入。 */
export async function migrate(this: Database): Promise<number> {
    const file = path.resolve(process.cwd(), this.config.dataFile);
    if (!fs.existsSync(file)) return 0;
    let parsed: StoreFile;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as StoreFile;
    } catch {
      this.log.warn('旧数据文件解析失败，跳过迁移', { file });
      return 0;
    }

    let count = 0;
    try {
      for (const [key, record] of Object.entries(parsed.checkins ?? {})) {
        await this.q(
          `INSERT INTO ${this.t('checkins')} (\`key\`, \`name\`, \`last_date\`, \`streak\`, \`total\`, \`points\`)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`points\`=VALUES(\`points\`)`,
          [key, record.name ?? '', record.last || null, record.streak ?? 0, record.total ?? 0, record.points ?? 0],
        );
        count += 1;
      }
      for (const item of parsed.countdowns ?? []) {
        await this.q(
          `INSERT INTO ${this.t('countdowns')} (\`id\`, \`name\`, \`target_date\`, \`owner_openid\`, \`created_at\`)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`target_date\`=VALUES(\`target_date\`)`,
          [item.id, item.name, item.target, item.owner ?? '', item.createdAt ?? new Date().toISOString().slice(0, 10)],
        );
        count += 1;
      }
      if (count > 0) this.log.info('旧 JSON 数据已迁移到 MySQL', { rows: count, source: file });
    } catch (error) {
      this.log.warn('数据迁移失败（不影响新数据入库）', { error: String(error) });
    }
    return count;
  }
