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
  McPlayerRow,
  McPlayerLoginInfo,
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

export async function getCommandUsage(this: Database, limit: number): Promise<CommandUsageRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT u.\`id\`, u.\`command\`, u.\`user_openid\` AS \`userOpenid\`, u.\`scene\`, u.\`used_at\` AS \`usedAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('command_usage')} u
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = u.\`user_openid\`
       ORDER BY u.\`id\` DESC LIMIT ?`,
      [limit],
    );
    return rows as unknown as CommandUsageRow[];
  }

// ---- MC 角色绑定 ----
export async function getMcQuota(this: Database, qqOpenid: string): Promise<McQuotaRow> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`qq_openid\` AS \`qqOpenid\`, \`java_limit\` AS \`javaLimit\`,
              \`bedrock_limit\` AS \`bedrockLimit\`, \`note\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('mc_quota')} WHERE \`qq_openid\` = ? LIMIT 1`,
      [qqOpenid],
    );
    const row = rows[0] as unknown as McQuotaRow | undefined;
    if (row) return row;
    return {
      qqOpenid,
      javaLimit: this.config.mc.defaultJava,
      bedrockLimit: this.config.mc.defaultBedrock,
      note: '',
      updatedAt: '',
    };
  }

export async function getMcQuotas(this: Database, limit = 100): Promise<McQuotaRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT q.\`qq_openid\` AS \`qqOpenid\`, q.\`java_limit\` AS \`javaLimit\`,
              q.\`bedrock_limit\` AS \`bedrockLimit\`, q.\`note\`,
              DATE_FORMAT(q.\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('mc_quota')} q
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = q.\`qq_openid\`
       ORDER BY q.\`updated_at\` DESC LIMIT ?`,
      [Math.max(1, Math.min(1000, Math.floor(Number(limit) || 100)))],
    );
    return rows as unknown as McQuotaRow[];
  }

export async function setMcQuota(this: Database, qqOpenid: string, javaLimit: number, bedrockLimit: number, note = ''): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('mc_quota')} (\`qq_openid\`, \`java_limit\`, \`bedrock_limit\`, \`note\`)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`java_limit\`=VALUES(\`java_limit\`),
         \`bedrock_limit\`=VALUES(\`bedrock_limit\`), \`note\`=VALUES(\`note\`)`,
      [qqOpenid, javaLimit, bedrockLimit, note],
    );
  }

export async function getMcBindings(this: Database, qqOpenid?: string, limit = 200): Promise<McBindingRow[]> {
    const where = qqOpenid ? 'WHERE b.`qq_openid` = ?' : '';
    const size = Math.max(1, Math.min(1000, Math.floor(Number(limit) || 200)));
    const params: Array<string | number> = qqOpenid ? [qqOpenid, size] : [size];
    const rows = await this.q<RowDataPacket[]>(
      `SELECT b.\`id\`, b.\`qq_openid\` AS \`qqOpenid\`, b.\`platform\`, b.\`player_name\` AS \`playerName\`,
              b.\`uuid\`, b.\`bound_by\` AS \`boundBy\`, b.\`note\`,
              DATE_FORMAT(b.\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('mc_bindings')} b
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = b.\`qq_openid\`
       ${where}
       ORDER BY b.\`bound_at\` DESC LIMIT ?`,
      params,
    );
    return rows as unknown as McBindingRow[];
  }

export async function getMcBindingByPlayer(this: Database, platform: McPlatform, playerName: string): Promise<McBindingRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`qq_openid\` AS \`qqOpenid\`, \`platform\`, \`player_name\` AS \`playerName\`,
              \`uuid\`, \`bound_by\` AS \`boundBy\`, \`note\`,
              DATE_FORMAT(\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`
       FROM ${this.t('mc_bindings')} WHERE \`platform\` = ? AND \`player_name\` = ? LIMIT 1`,
      [platform, playerName],
    );
    return (rows[0] as unknown as McBindingRow) ?? null;
  }

/** 按配额绑定角色；角色被占用、超出名额或重复绑定都会被拒绝。 */
export async function addMcBinding(this: Database, 
    qqOpenid: string,
    platform: McPlatform,
    playerName: string,
    uuid: string,
    boundBy: string,
    note = '',
  ): Promise<McBindResult> {
    const name = playerName.trim();
    if (!name || name.length > 64) return { ok: false, message: '角色名不能为空且不能超过 64 字符' };

    const occupied = await this.getMcBindingByPlayer(platform, name);
    if (occupied) {
      const owner = occupied.qqOpenid === qqOpenid ? '已被你绑定' : '已被其他 QQ 绑定';
      return { ok: false, message: `角色「${name}」${owner}` };
    }

    const quota = await this.getMcQuota(qqOpenid);
    const limit = platform === 'java' ? quota.javaLimit : quota.bedrockLimit;
    const existing = await this.getMcBindings(qqOpenid);
    const used = existing.filter((item) => item.platform === platform).length;
    if (used >= limit) {
      const label = platform === 'java' ? 'Java' : '基岩';
      return { ok: false, message: `${label} 名额已满（${used}/${limit}），找管理员调整名额` };
    }

    try {
      await this.q(
        `INSERT INTO ${this.t('mc_bindings')}
         (\`qq_openid\`, \`platform\`, \`player_name\`, \`uuid\`, \`bound_by\`, \`note\`)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [qqOpenid, platform, name, uuid.trim(), boundBy, note],
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'ER_DUP_ENTRY') return { ok: false, message: '这个角色或绑定记录已经存在' };
      throw error;
    }

    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`qq_openid\` AS \`qqOpenid\`, \`platform\`, \`player_name\` AS \`playerName\`,
              \`uuid\`, \`bound_by\` AS \`boundBy\`, \`note\`,
              DATE_FORMAT(\`bound_at\`, '%Y-%m-%d %H:%i:%s') AS \`boundAt\`
       FROM ${this.t('mc_bindings')}
       WHERE \`qq_openid\` = ? AND \`platform\` = ? AND \`player_name\` = ? LIMIT 1`,
      [qqOpenid, platform, name],
    );
    const label = platform === 'java' ? 'Java' : '基岩';
    return {
      ok: true,
      message: `已绑定 ${label} 角色「${name}」（${used + 1}/${limit}）`,
      binding: rows[0] as unknown as McBindingRow,
    };
  }

export async function removeMcBinding(this: Database, qqOpenid: string, platform: McPlatform, playerName: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('mc_bindings')}
       WHERE \`qq_openid\` = ? AND \`platform\` = ? AND \`player_name\` = ?`,
      [qqOpenid, platform, playerName.trim()],
    );
    return result.affectedRows;
  }

export async function removeMcBindingById(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('mc_bindings')} WHERE \`id\` = ?`,
      [id],
    );
    return result.affectedRows;
  }

/** 登录上报的 UUID 补进已有绑定记录（老绑定 uuid 为空 / 改名后更新）。 */
export async function updateMcBindingUuid(this: Database, platform: McPlatform, playerName: string, uuid: string): Promise<number> {
    const value = String(uuid ?? '').trim();
    if (!value || !playerName) return 0;
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('mc_bindings')} SET \`uuid\` = ?
       WHERE \`platform\` = ? AND \`player_name\` = ? AND (\`uuid\` = '' OR \`uuid\` <> ?)`,
      [value, platform, playerName, value],
    );
    return result.affectedRows;
  }

/** 玩家登录（插件 PLAYER_JOIN，哪怕随后因未绑定被踢）→ 更新玩家信息：名字 / UUID / IP / 服务器 / 次数。 */
export async function recordMcPlayer(this: Database, platform: McPlatform, info: McPlayerLoginInfo): Promise<void> {
    const name = String(info?.name ?? '').trim();
    if (!name) return;
    const uuid = String(info?.uuid ?? '').trim();
    const ip = String(info?.ip ?? '').trim().slice(0, 64);
    const serverId = String(info?.serverId ?? '').trim().slice(0, 64);
    await this.q(
      `INSERT INTO ${this.t('mc_players')}
         (\`platform\`, \`player_name\`, \`uuid\`, \`last_ip\`, \`last_server\`, \`login_count\`, \`last_seen\`)
       VALUES (?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE
         \`uuid\` = IF(VALUES(\`uuid\`) <> '', VALUES(\`uuid\`), \`uuid\`),
         \`last_ip\` = IF(VALUES(\`last_ip\`) <> '', VALUES(\`last_ip\`), \`last_ip\`),
         \`last_server\` = IF(VALUES(\`last_server\`) <> '', VALUES(\`last_server\`), \`last_server\`),
         \`login_count\` = \`login_count\` + 1,
         \`last_seen\` = CURRENT_TIMESTAMP(3)`,
      [platform, name.slice(0, 64), uuid.slice(0, 64), ip, serverId],
    );
  }

/** 绑定成功后把玩家信息里的绑定 QQ 写上（没有这条玩家信息就补一条）。 */
export async function bindMcPlayerOwner(
    this: Database,
    platform: McPlatform,
    playerName: string,
    qqOpenid: string,
    uuid = '',
  ): Promise<void> {
    const name = String(playerName ?? '').trim();
    if (!name || !qqOpenid) return;
    await this.q(
      `INSERT INTO ${this.t('mc_players')} (\`platform\`, \`player_name\`, \`uuid\`, \`qq_openid\`)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`qq_openid\` = VALUES(\`qq_openid\`),
         \`uuid\` = IF(VALUES(\`uuid\`) <> '', VALUES(\`uuid\`), \`uuid\`)`,
      [platform, name.slice(0, 64), String(uuid ?? '').trim().slice(0, 64), qqOpenid],
    );
  }

/** 后台「玩家信息」列表：按最近登录倒序，带群友昵称。 */
export async function getMcPlayers(this: Database, limit = 200): Promise<McPlayerRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT p.\`platform\`, p.\`player_name\` AS \`playerName\`, p.\`uuid\`,
              p.\`last_ip\` AS \`lastIp\`, p.\`last_server\` AS \`lastServer\`,
              p.\`qq_openid\` AS \`qqOpenid\`, p.\`login_count\` AS \`loginCount\`,
              DATE_FORMAT(p.\`first_seen\`, '%Y-%m-%d %H:%i:%s') AS \`firstSeen\`,
              DATE_FORMAT(p.\`last_seen\`, '%Y-%m-%d %H:%i:%s') AS \`lastSeen\`,
              m.\`name\` AS \`memberName\`
       FROM ${this.t('mc_players')} p
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = p.\`qq_openid\`
       ORDER BY p.\`last_seen\` DESC LIMIT ?`,
      [Math.max(1, Math.min(1000, Math.floor(limit)))],
    );
    return rows as unknown as McPlayerRow[];
  }

/** 读取群级配置；未配置时返回 null，由调用方用全局默认值。 */
export async function getGroupConfig(this: Database, groupOpenid: string): Promise<GroupConfigRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`group_openid\` AS \`groupOpenid\`, \`welcome_enabled\` AS \`welcomeEnabled\`,
              \`welcome_text\` AS \`welcomeText\`, \`note\`, \`chat_enabled\` AS \`chatEnabled\`,
              \`updated_at\` AS \`updatedAt\`
       FROM ${this.t('group_config')} WHERE \`group_openid\` = ?`,
      [groupOpenid],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      groupOpenid: String(row.groupOpenid),
      welcomeEnabled: Boolean(row.welcomeEnabled),
      welcomeText: String(row.welcomeText ?? ''),
      note: String(row.note ?? ''),
      // NULL 表示没单独设置，跟随全局 QQBOT_CHAT_ENABLED
      chatEnabled: row.chatEnabled == null ? null : Number(row.chatEnabled) === 1,
      updatedAt: String(row.updatedAt ?? ''),
    };
  }

/** 写入/更新群级配置（upsert）。 */
export async function setGroupConfig(this: Database, 
    groupOpenid: string,
    patch: Partial<Pick<GroupConfigRow, 'welcomeEnabled' | 'welcomeText' | 'note' | 'chatEnabled'>>,
  ): Promise<GroupConfigRow> {
    const existing = await this.getGroupConfig(groupOpenid);
    const merged = {
      welcomeEnabled: patch.welcomeEnabled ?? existing?.welcomeEnabled ?? true,
      welcomeText: patch.welcomeText ?? existing?.welcomeText ?? '',
      note: patch.note ?? existing?.note ?? '',
      chatEnabled: patch.chatEnabled === undefined ? existing?.chatEnabled ?? null : patch.chatEnabled,
    };
    await this.q(
      `INSERT INTO ${this.t('group_config')} (\`group_openid\`, \`welcome_enabled\`, \`welcome_text\`, \`note\`, \`chat_enabled\`)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`welcome_enabled\` = VALUES(\`welcome_enabled\`),
         \`welcome_text\` = VALUES(\`welcome_text\`), \`note\` = VALUES(\`note\`),
         \`chat_enabled\` = VALUES(\`chat_enabled\`)`,
      [
        groupOpenid, merged.welcomeEnabled ? 1 : 0, merged.welcomeText, merged.note,
        merged.chatEnabled === null ? null : (merged.chatEnabled ? 1 : 0),
      ],
    );
    return (await this.getGroupConfig(groupOpenid)) ?? {
      groupOpenid,
      ...merged,
      updatedAt: '',
    };
  }

/** 读取常用发送目标；不传场景则返回全部，按使用次数与最近使用排序。 */
export async function getSendTargets(this: Database, scene?: Scene): Promise<SendTargetRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`label\`, \`use_count\` AS \`useCount\`,
              COALESCE(DATE_FORMAT(\`last_used_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastUsedAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('send_targets')}
       ${scene ? 'WHERE `scene` = ?' : ''}
       ORDER BY \`use_count\` DESC, \`last_used_at\` DESC, \`id\` DESC
       LIMIT 100`,
      scene ? [scene] : [],
    );
    return rows as unknown as SendTargetRow[];
  }

/** 保存常用目标（同场景同 OpenID 幂等）；备注留空时尝试用群友档案里的名字。 */
export async function saveSendTarget(this: Database, scene: Scene, openid: string, label = ''): Promise<SendTargetRow> {
    const target = openid.trim();
    let name = label.trim().slice(0, 100);
    if (!name) {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`name\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1`,
        [target],
      );
      name = String(rows[0]?.name ?? '').slice(0, 100);
    }
    await this.q(
      `INSERT INTO ${this.t('send_targets')} (\`scene\`, \`openid\`, \`label\`)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`label\` = IF(VALUES(\`label\`) = '', \`label\`, VALUES(\`label\`))`,
      [scene, target, name],
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`label\`, \`use_count\` AS \`useCount\`,
              COALESCE(DATE_FORMAT(\`last_used_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastUsedAt\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('send_targets')} WHERE \`scene\` = ? AND \`openid\` = ? LIMIT 1`,
      [scene, target],
    );
    return rows[0] as unknown as SendTargetRow;
  }

export async function deleteSendTarget(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `DELETE FROM ${this.t('send_targets')} WHERE \`id\` = ?`,
      [id],
    );
    return result.affectedRows;
  }

/** 发送成功后累加使用次数；未保存过的目标不会被自动创建。 */
export async function touchSendTarget(this: Database, scene: Scene, openid: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('send_targets')}
       SET \`use_count\` = \`use_count\` + 1, \`last_used_at\` = CURRENT_TIMESTAMP(3)
       WHERE \`scene\` = ? AND \`openid\` = ?`,
      [scene, openid.trim()],
    );
  }

/** 记录一条非消息类事件；rawJson 截断避免超大事件撑爆字段。 */
export async function insertEvent(this: Database, entry: Omit<EventRow, 'id' | 'receivedAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('events')}
       (\`event_type\`, \`scene\`, \`group_openid\`, \`user_openid\`, \`summary\`, \`raw_json\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(entry.eventType).slice(0, 64),
        String(entry.scene ?? '').slice(0, 10),
        String(entry.groupOpenid ?? '').slice(0, 255),
        String(entry.userOpenid ?? '').slice(0, 255),
        String(entry.summary ?? '').slice(0, 500),
        String(entry.rawJson ?? '').slice(0, 60000),
      ],
    );
  }

/** 事件检索：类型 / 关键词（摘要、OpenID）/ 时间范围 / 分页。 */
export async function queryEvents(this: Database, query: EventQuery = {}): Promise<Paged<EventRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.eventType) {
      where.push('`event_type` = ?');
      params.push(String(query.eventType).slice(0, 64));
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`summary` LIKE ? OR `user_openid` LIKE ? OR `group_openid` LIKE ? OR `raw_json` LIKE ?)');
      params.push(like, like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`received_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`received_at` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('events')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`event_type\` AS \`eventType\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`summary\`, \`raw_json\` AS \`rawJson\`,
              SUBSTRING(DATE_FORMAT(\`received_at\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`receivedAt\`
       FROM ${this.t('events')} ${clause}
       ORDER BY \`received_at\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { total: Number(totals[0]?.n ?? 0), rows: await this.decorateEventMentions(rows as unknown as EventRow[]) };
  }

export async function getEvents(this: Database, limit: number, eventType?: string): Promise<EventRow[]> {
    return (await this.queryEvents({ eventType, limit })).rows;
  }

// ---------- 自定义命令（网页配置，群里打 /名字 触发） ----------
export function customCommandSelect(this: Database): string {
    return `SELECT \`id\`, \`name\`, \`aliases\`, \`reply\`, \`scope\`, \`group_openid\` AS \`groupOpenid\`,
                   \`enabled\`, \`hit_count\` AS \`hitCount\`,
                   DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
            FROM ${this.t('custom_commands')}`;
  }

export function toCustomCommand(this: Database, row: RowDataPacket): CustomCommandRow {
    return { ...(row as unknown as CustomCommandRow), aliases: parseCommandAliases(row.aliases) };
  }

/** 某场景可见的启用命令：全局 + 该群。 */
export async function getCustomCommands(this: Database, groupOpenid?: string): Promise<CustomCommandRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.customCommandSelect()} WHERE \`enabled\` = 1 AND (\`scope\` = 'all' OR \`group_openid\` = ?)
       ORDER BY \`name\``,
      [groupOpenid ?? ''],
    );
    return rows.map((row) => this.toCustomCommand(row));
  }

export async function getCustomCommandList(this: Database, limit = 200): Promise<CustomCommandRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `${this.customCommandSelect()} ORDER BY \`id\` DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows.map((row) => this.toCustomCommand(row));
  }

export async function addCustomCommand(this: Database, 
    name: string, reply: string, scope: 'all' | 'group', groupOpenid: string, aliases: string[] = [],
  ): Promise<CustomCommandRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('custom_commands')} (\`name\`, \`aliases\`, \`reply\`, \`scope\`, \`group_openid\`)
       VALUES (?, ?, ?, ?, ?)`,
      [name, aliases.join(','), reply, scope, scope === 'group' ? groupOpenid : ''],
    );
    return {
      id: Number(result.insertId), name, aliases, reply, scope,
      groupOpenid: scope === 'group' ? groupOpenid : '',
      enabled: true, hitCount: 0, createdAt: '',
    };
  }

export async function updateCustomCommand(this: Database, 
    id: number,
    patch: Partial<Pick<CustomCommandRow, 'name' | 'aliases' | 'reply' | 'scope' | 'groupOpenid' | 'enabled'>>,
  ): Promise<number> {
    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];
    if (patch.name !== undefined) { fields.push('`name` = ?'); values.push(patch.name); }
    if (patch.aliases !== undefined) { fields.push('`aliases` = ?'); values.push(patch.aliases.join(',')); }
    if (patch.reply !== undefined) { fields.push('`reply` = ?'); values.push(patch.reply); }
    if (patch.scope !== undefined) { fields.push('`scope` = ?'); values.push(patch.scope); }
    if (patch.groupOpenid !== undefined) { fields.push('`group_openid` = ?'); values.push(patch.groupOpenid); }
    if (patch.enabled !== undefined) { fields.push('`enabled` = ?'); values.push(patch.enabled ? 1 : 0); }
    if (fields.length === 0) return 0;
    values.push(id);
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('custom_commands')} SET ${fields.join(', ')} WHERE \`id\` = ?`, values,
    );
    return result.affectedRows;
  }

export async function setCustomCommandEnabled(this: Database, id: number, enabled: boolean): Promise<number> {
    const result = await this.q<ResultSetHeader>(
      `UPDATE ${this.t('custom_commands')} SET \`enabled\` = ? WHERE \`id\` = ?`, [enabled ? 1 : 0, id],
    );
    return result.affectedRows;
  }

export async function hitCustomCommand(this: Database, id: number): Promise<void> {
    await this.q(`UPDATE ${this.t('custom_commands')} SET \`hit_count\` = \`hit_count\` + 1 WHERE \`id\` = ?`, [id]);
  }

export async function deleteCustomCommand(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('custom_commands')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

// ---------- AI 会话历史 ----------
export async function getAiHistory(this: Database, userOpenid: string): Promise<AiSessionRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`userOpenid\`, \`history_json\` AS \`historyJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('ai_sessions')} WHERE \`user_openid\` = ? LIMIT 1`, [userOpenid],
    );
    return (rows[0] as unknown as AiSessionRow) ?? null;
  }

export async function setAiHistory(this: Database, userOpenid: string, historyJson: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('ai_sessions')} (\`user_openid\`, \`history_json\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`history_json\` = VALUES(\`history_json\`)`,
      [userOpenid, historyJson.slice(0, 200000)],
    );
  }

export async function clearAiHistory(this: Database, userOpenid: string): Promise<void> {
    await this.q(`DELETE FROM ${this.t('ai_sessions')} WHERE \`user_openid\` = ?`, [userOpenid]);
  }

/** 记一条 AI 问答流水（成功/失败都记，失败时 answer 存错误理由）。 */
export async function insertAiLog(this: Database, entry: Omit<AiLogRow, 'id' | 'createdAt'>): Promise<number> {
    const cut = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    const rows = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('ai_logs')}
       (\`scene\`, \`group_openid\`, \`user_openid\`, \`user_name\`, \`source\`, \`model\`,
        \`question\`, \`answer\`, \`ok\`, \`error\`, \`latency_ms\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cut(entry.scene, 10), cut(entry.groupOpenid, 255), cut(entry.userOpenid, 255),
        cut(entry.userName, 255), cut(entry.source, 16), cut(entry.model, 100),
        cut(entry.question, 4000), cut(entry.answer, 8000),
        entry.ok ? 1 : 0, cut(entry.error, 255), Math.max(0, Math.min(600_000, Math.floor(entry.latencyMs))),
      ],
    );
    return Number(rows.insertId ?? 0);
  }

export async function queryAiLogs(this: Database, query: AiLogQuery = {}): Promise<Paged<AiLogRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    const user = String(query.user ?? '').trim();
    if (user) {
      where.push('(`user_openid` = ? OR `user_name` LIKE ?)');
      params.push(user, `%${escapeLike(user)}%`);
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`question` LIKE ? OR `answer` LIKE ? OR `user_name` LIKE ?)');
      params.push(like, like, like);
    }
    if (query.source) {
      where.push('`source` = ?');
      params.push(query.source.slice(0, 16));
    }
    if (query.scene === 'group' || query.scene === 'c2c') {
      where.push('`scene` = ?');
      params.push(query.scene);
    }
    if (query.ok === true || query.ok === false) {
      where.push('`ok` = ?');
      params.push(query.ok ? 1 : 0);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`created_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`created_at` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('ai_logs')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`group_openid\` AS \`groupOpenid\`, \`user_openid\` AS \`userOpenid\`,
              \`user_name\` AS \`userName\`, \`source\`, \`model\`, \`question\`, \`answer\`,
              \`ok\`, \`error\`, \`latency_ms\` AS \`latencyMs\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('ai_logs')} ${clause}
       ORDER BY \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    const list = (rows as unknown as AiLogRow[]).map((row) => ({ ...row, ok: Number(row.ok) === 1 }));
    return { total: Number(totals[0]?.n ?? 0), rows: list };
  }

export async function getAiLogs(this: Database, limit = 100): Promise<AiLogRow[]> {
    return (await this.queryAiLogs({ limit })).rows;
  }

/** 清空 AI 流水；给 before 时只删该时间之前的。返回删除条数。 */
export async function clearAiLogs(this: Database, before?: string): Promise<number> {
    const cut = normalizeQueryTime(before, true);
    const rows = cut
      ? await this.q<ResultSetHeader>(`DELETE FROM ${this.t('ai_logs')} WHERE \`created_at\` <= ?`, [cut])
      : await this.q<ResultSetHeader>(`DELETE FROM ${this.t('ai_logs')}`);
    return Number(rows.affectedRows ?? 0);
  }
