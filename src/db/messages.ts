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
  MessageConversationRow,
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

// ---- 倒计时 ----
export async function getCountdowns(this: Database): Promise<CountdownRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`name\`, DATE_FORMAT(\`target_date\`, '%Y-%m-%d') AS \`target\`,
              \`owner_openid\` AS \`owner\`, DATE_FORMAT(\`created_at\`, '%Y-%m-%d') AS \`createdAt\`
       FROM ${this.t('countdowns')} ORDER BY \`target_date\` ASC LIMIT 200`,
    );
    return rows as unknown as CountdownRow[];
  }

export async function addCountdown(this: Database, id: string, name: string, target: string, owner: string, createdAt: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('countdowns')} (\`id\`, \`name\`, \`target_date\`, \`owner_openid\`, \`created_at\`)
       VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`target_date\`=VALUES(\`target_date\`)`,
      [id, name, target, owner, createdAt],
    );
  }

export async function deleteCountdown(this: Database, id: string): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('countdowns')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }

export async function resetCountdowns(this: Database): Promise<void> {
    await this.q(`DELETE FROM ${this.t('countdowns')}`);
  }

// ---- 日志 ----
export async function insertLog(this: Database, entry: LogEntry): Promise<void> {
    const time = toMysqlTime(entry.time);
    let fieldsJson: string | null = null;
    if (entry.fields) {
      try {
        fieldsJson = JSON.stringify(entry.fields);
      } catch {
        fieldsJson = null;
      }
    }
    await this.q(
      `INSERT INTO ${this.t('logs')} (\`time\`, \`level\`, \`scope\`, \`message\`, \`fields_json\`)
       VALUES (?, ?, ?, ?, ?)`,
      [time, entry.level, String(entry.scope ?? '').slice(0, 100), entry.message.slice(0, 2000), fieldsJson],
    );
  }

/** 运行日志检索：级别 + 关键词（消息/作用域）+ 时间范围 + 分页。 */
export async function queryLogs(this: Database, query: LogQuery = {}): Promise<Paged<LogEntry>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 200)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.level) {
      where.push('`level` = ?');
      params.push(query.level);
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`message` LIKE ? OR `scope` LIKE ? OR `fields_json` LIKE ?)');
      params.push(like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`time` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`time` <= ?');
      params.push(to);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('logs')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT SUBSTRING(DATE_FORMAT(\`time\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`time\`,
              \`level\`, \`scope\`, \`message\`, \`fields_json\`
       FROM ${this.t('logs')} ${clause}
       ORDER BY \`time\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return {
      total: Number(totals[0]?.n ?? 0),
      rows: rows.map((row) => {
        let fields: Record<string, unknown> | undefined;
        if (row.fields_json) {
          try {
            fields = JSON.parse(row.fields_json as string) as Record<string, unknown>;
          } catch {
            fields = undefined;
          }
        }
        return {
          time: String(row.time ?? ''),
          level: row.level as LogEntry['level'],
          scope: String(row.scope ?? ''),
          message: String(row.message ?? ''),
          fields,
        };
      }),
    };
  }

/** 兼容旧调用：按级别取最近 N 条，时间正序。 */
export async function getLogs(this: Database, level: string, limit: number): Promise<LogEntry[]> {
    const page = await this.queryLogs({ level: level || undefined, limit });
    return page.rows.reverse();
  }

export async function clearLogs(this: Database): Promise<void> {
    await this.q(`DELETE FROM ${this.t('logs')}`);
  }

// ---- 消息 / 群友 / 命令统计 ----
export async function insertMessage(this: Database, ctx: MessageContext): Promise<void> {
    const text = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    // 附件（图片 / 视频 / 语音 / 文件）存成 JSON：官方事件里的 attachments 字段，含 url / content_type / filename 等
    const attachments = (ctx.attachments ?? [])
      .map((item) => ({
        url: String(item.url ?? '').slice(0, 1000),
        contentType: String(item.content_type ?? '').slice(0, 100),
        filename: String(item.filename ?? '').slice(0, 255),
        size: Number(item.size ?? 0) || 0,
        width: Number(item.width ?? 0) || 0,
        height: Number(item.height ?? 0) || 0,
        voiceWav: String(item.voice_wav_url ?? '').slice(0, 1000),
        asr: String(item.asr_refer_text ?? '').slice(0, 500),
      }))
      .filter((item) => item.url || item.filename || item.voiceWav || item.asr);
    const attachmentsJson = attachments.length ? JSON.stringify(attachments).slice(0, 60000) : '';
    // 结构化卡片（小程序 / 分享卡片）：存官方 ark_data（含 fields.jump_url / preview 等）
    const arkJson = ctx.arkData ? JSON.stringify(ctx.arkData).slice(0, 60000) : '';
    // 所有字段先转字符串再截断：网关字段偶尔是数字/null，直接绑定会整条写入失败。
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`, \`attachments\`, \`ark_data\`, \`event_time\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`content\`=VALUES(\`content\`), \`author_name\`=VALUES(\`author_name\`),
         \`attachments\`=VALUES(\`attachments\`), \`ark_data\`=VALUES(\`ark_data\`)`,
      [
        text(ctx.dedupeKey || `${ctx.scene}:${ctx.msgId ?? ctx.eventId ?? Date.now()}`, 255),
        text(ctx.scene, 10),
        text(ctx.payload?.t, 64),
        ctx.scene === 'group' ? text(ctx.targetOpenid, 255) : '',
        text(ctx.userOpenid, 255),
        text(ctx.authorName, 255),
        text(ctx.content, 4000),
        attachmentsJson,
        arkJson,
        text(ctx.timestamp, 64),
      ],
    );
  }

/**
   * 服务器转发消息入库（群服互通：机器人把服务器事件/聊天转发到群里的那条）：
   * `event_type = 'SERVER_RELAY'`，消息记录里单独归成「服务器」卡片；
   * `author_name` 记服务器名，`group_openid` 记它被转发去的群。
   */
export async function insertServerMessage(this: Database, input: {
    serverId: string;
    serverName: string;
    groupOpenid: string;
    content: string;
  }): Promise<void> {
    const id = `SERVER_RELAY:${String(input.serverId ?? 'srv').slice(0, 40)}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`.slice(0, 255);
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`)
       VALUES (?, 'group', 'SERVER_RELAY', ?, '', ?, ?)`,
      [
        id,
        String(input.groupOpenid ?? '').slice(0, 255),
        String(input.serverName || '服务器').slice(0, 255),
        String(input.content ?? '').slice(0, 4000),
      ],
    );
  }

/** 读一条消息的 attachments JSON（消息附件本地缓存回写用）。 */
export async function getMessageAttachments(this: Database, messageId: string): Promise<string> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(\`attachments\`, '') AS \`attachments\` FROM ${this.t('messages')} WHERE \`id\` = ? LIMIT 1`,
      [String(messageId ?? '').slice(0, 255)],
    );
    return String(rows[0]?.attachments ?? '');
  }

/** 回写 attachments JSON：附件下载到本地后，把 local 路径记回原附件里。 */
export async function updateMessageAttachments(this: Database, messageId: string, json: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('messages')} SET \`attachments\` = ? WHERE \`id\` = ?`,
      [String(json ?? '').slice(0, 60000), String(messageId ?? '').slice(0, 255)],
    );
  }

export async function upsertMember(this: Database, ctx: MessageContext): Promise<void> {
    const text = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    const openid = text(ctx.userOpenid, 255);
    const name = text(ctx.authorName, 255);
    const scene = text(ctx.scene, 10);
    const groupOpenid = scene === 'group' ? text(ctx.targetOpenid, 255) : '';
    const inGroup = scene === 'group';

    // 群名片和 QQ 名字分开存：群里 authorName 是群名片，私聊是 QQ 名字。
    // 每个群的群名片也不一样：本群的上一次名片在 member_groups.group_card，按群单独比。
    // 原来分两条 SELECT（member_groups 群名片 + members 两个名字）串行查，这里合并成一条 LEFT JOIN。
    let oldName = '';
    if (name) {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT m.\`group_name\` AS \`groupName\`, m.\`c2c_name\` AS \`c2cName\`,
                m.\`last_group_openid\` AS \`lastGroup\`,
                COALESCE(mg.\`group_card\`, '') AS \`groupCard\`
         FROM ${this.t('members')} m
         LEFT JOIN ${this.t('member_groups')} mg
           ON mg.\`openid\` = m.\`openid\` AND mg.\`group_openid\` = ?
         WHERE m.\`openid\` = ? LIMIT 1`,
        [inGroup && groupOpenid ? groupOpenid : '', openid],
      );
      const groupCard = String(rows[0]?.groupCard ?? '');
      const state: MemberNameState | null = rows.length === 0
        ? null
        : {
            groupName: String(rows[0]?.groupName ?? ''),
            c2cName: String(rows[0]?.c2cName ?? ''),
            lastGroupOpenid: String(rows[0]?.lastGroup ?? ''),
          };
      // 有本群旧名片就按本群名片比；老数据没回填到名片时沿用「同一个群才比」兜底
      oldName = inGroup && groupCard
        ? (shouldRecordRename(groupCard, name, null) ? groupCard : '')
        : renameInScene(scene, groupOpenid, name, state);
    }

    // 三条写库互不依赖：改名记录（只在改名时）+ members upsert + member_groups upsert。
    // 并发发出去（连接池 5 个连接），把 3 次串行等待合成 1 次往返，顺序无关。
    const writes: Array<Promise<unknown>> = [];
    if (oldName) {
      writes.push(this.q(
        `INSERT INTO ${this.t('member_names')} (\`openid\`, \`scene\`, \`old_name\`, \`new_name\`) VALUES (?, ?, ?, ?)`,
        [openid, scene, oldName, name],
      ));
    }

    // 两个名字列各自只被对应场景写入，空值不覆盖；`name` 留作最近一次说话的名字
    writes.push(this.q(
      `INSERT INTO ${this.t('members')}
         (\`openid\`, \`name\`, \`scene\`, \`group_name\`, \`c2c_name\`, \`last_group_openid\`, \`message_count\`)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         \`name\`=IF(VALUES(\`name\`) = '', \`name\`, VALUES(\`name\`)),
         \`group_name\`=IF(VALUES(\`group_name\`) = '', \`group_name\`, VALUES(\`group_name\`)),
         \`c2c_name\`=IF(VALUES(\`c2c_name\`) = '', \`c2c_name\`, VALUES(\`c2c_name\`)),
         \`last_group_openid\`=IF(VALUES(\`last_group_openid\`) = '', \`last_group_openid\`, VALUES(\`last_group_openid\`)),
         \`message_count\`=\`message_count\` + 1`,
      [openid, name, scene, inGroup ? name : '', inGroup ? '' : name, groupOpenid],
    ));

    // 「谁在哪个群」单独记一份：同一个人可以待过多个群，群友档案和选人组件都按这个分类；
    // 每个群的群名片单独存 group_card（同一个人在不同群的群名片不一样）
    if (inGroup && groupOpenid) {
      writes.push(this.q(
        `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`group_card\`)
         VALUES (?, ?, 1, ?)
         ON DUPLICATE KEY UPDATE \`message_count\` = \`message_count\` + 1, \`in_group\` = 1, \`left_at\` = NULL,
           \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
        [openid, groupOpenid, name],
      ));
    }
    await Promise.all(writes);
  }

export async function recordCommand(this: Database, command: string, ctx: MessageContext): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('command_usage')} (\`command\`, \`user_openid\`, \`scene\`) VALUES (?, ?, ?)`,
      [String(command).slice(0, 64), String(ctx.userOpenid ?? '').slice(0, 255), String(ctx.scene ?? '').slice(0, 10)],
    );
  }

/** 把文本里被 @ 的 OpenID 批量查成昵称（一次 IN 查询，最多 500 个）。 */
export async function mentionNameMap(this: Database, texts: Array<string | null | undefined>): Promise<Map<string, string>> {
    const ids = new Set<string>();
    for (const text of texts) for (const id of mentionIds(String(text ?? ''))) ids.add(id);
    if (ids.size === 0) return new Map();
    const list = [...ids].slice(0, 500);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\` FROM ${this.t('members')} WHERE \`openid\` IN (${list.map(() => '?').join(',')})`,
      list,
    );
    const map = new Map<string, string>();
    for (const row of rows) map.set(String(row.openid), String(row.name ?? ''));
    return map;
  }

/** 消息内容里的 <@OpenID> 换成昵称后再交给界面。 */
export async function decorateMessageMentions(this: Database, rows: MessageRow[]): Promise<MessageRow[]> {
    if (rows.length === 0) return rows;
    const names = await this.mentionNameMap(rows.map((row) => row.content));
    if (names.size === 0) return rows;
    for (const row of rows) row.content = replaceMentions(String(row.content ?? ''), names);
    return rows;
  }

/** 事件摘要同理。 */
export async function decorateEventMentions(this: Database, rows: EventRow[]): Promise<EventRow[]> {
    if (rows.length === 0) return rows;
    const names = await this.mentionNameMap(rows.map((row) => row.summary));
    if (names.size === 0) return rows;
    for (const row of rows) row.summary = replaceMentions(String(row.summary ?? ''), names);
    return rows;
  }

/** 消息检索：场景 / 用户 / 关键词（内容、昵称、OpenID）/ 时间范围 / 分页。 */
export async function queryMessages(this: Database, query: MessageQuery = {}): Promise<Paged<MessageRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.scene === 'group' || query.scene === 'c2c') {
      where.push('`scene` = ?');
      params.push(query.scene);
    }
    if (query.userOpenid) {
      where.push('`user_openid` = ?');
      params.push(String(query.userOpenid).slice(0, 255));
    }
    // 按群分页（消息记录页每个群一张卡）：只查这个群的消息
    if (query.groupOpenid) {
      where.push('`group_openid` = ?');
      params.push(String(query.groupOpenid).slice(0, 255));
    }
    // 服务器转发卡（eventType=SERVER_RELAY）/ 群聊卡排除服务器转发（excludeEventType=SERVER_RELAY）
    const eventType = String(query.eventType ?? '').trim();
    if (eventType) {
      where.push('`event_type` = ?');
      params.push(eventType.slice(0, 64));
    }
    const excludeEventType = String(query.excludeEventType ?? '').trim();
    if (excludeEventType) {
      where.push('`event_type` <> ?');
      params.push(excludeEventType.slice(0, 64));
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`content` LIKE ? OR `author_name` LIKE ? OR `user_openid` LIKE ? OR `id` LIKE ?)');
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
    // 增量拉取：只要 since（含）之后的新消息；气泡轮询用，避免每次拉 20 条全量
    const since = normalizeQueryTime(query.since, false);
    if (since) {
      where.push('`received_at` >= ?');
      params.push(since);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totals = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('messages')} ${clause}`,
      params,
    );
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              COALESCE(\`attachments\`, '') AS \`attachments\`, COALESCE(\`ark_data\`, '') AS \`arkData\`,
              \`event_time\` AS \`eventTime\`,
              SUBSTRING(DATE_FORMAT(\`received_at\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`receivedAt\`
       FROM ${this.t('messages')} ${clause}
       ORDER BY \`received_at\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { total: Number(totals[0]?.n ?? 0), rows: await this.decorateMessageMentions(rows as unknown as MessageRow[]) };
  }

export async function getMessages(this: Database, limit: number): Promise<MessageRow[]> {
    return (await this.queryMessages({ limit })).rows;
  }

/**
 * 消息记录页的会话列表：**所有存在的群和私聊都列出来**（哪怕一条消息都没有），
 * 还有服务器转发卡（有 SERVER_RELAY 消息才出现）。每张卡片各自分页，所以这里同时给出每个会话的消息条数与最近时间。
 *
 * - 群：群目录（getGroups：成员表 / 群表 / 发送目标）+ 消息里出现过但目录里没有的群，一并列出；
 * - 私聊：消息里出现过的 c2c 会话 + 成员表里聊过私聊的人（c2c_name 非空）；
 * - 服务器：event_type = 'SERVER_RELAY'，单独一张卡。
 * 排序：有最近消息的在前（按最近时间倒序），没消息的排后面（按标题）。
 */
export async function listMessageConversations(
  this: Database,
  opts: { scene?: string } = {},
): Promise<MessageConversationRow[]> {
    const wantScene = opts.scene === 'group' || opts.scene === 'c2c' ? opts.scene : '';
    const out: MessageConversationRow[] = [];

    if (wantScene !== 'c2c') {
      // 群聊：每个群的消息条数 / 最近一条时间（服务器转发不算群聊消息）
      const stats = await this.q<RowDataPacket[]>(
        `SELECT \`group_openid\` AS \`id\`, COUNT(*) AS \`n\`,
                DATE_FORMAT(MAX(\`received_at\`), '%Y-%m-%d %H:%i:%s') AS \`lastAt\`
         FROM ${this.t('messages')}
         WHERE \`scene\` = 'group' AND \`event_type\` <> 'SERVER_RELAY' AND \`group_openid\` <> ''
         GROUP BY \`group_openid\``,
      );
      const statMap = new Map<string, { n: number; lastAt: string }>();
      for (const row of stats) {
        const id = String(row.id ?? '').trim();
        if (id) statMap.set(id, { n: Number(row.n ?? 0), lastAt: String(row.lastAt ?? '') });
      }
      const seen = new Set<string>();
      const groups = typeof this.getGroups === 'function' ? await this.getGroups() : [];
      for (const group of groups) {
        const id = String(group.groupOpenid ?? '').trim();
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const st = statMap.get(id);
        out.push({
          key: 'g:' + id,
          scene: 'group',
          openid: id,
          title: String(group.name ?? '').trim() || ('群 ' + id.slice(-6)),
          total: st?.n ?? 0,
          lastAt: st?.lastAt ?? '',
        });
      }
      // 只在消息里出现过、群目录里没有的群也列出来（「所有存在的群都要显示」）
      for (const [id, st] of statMap) {
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ key: 'g:' + id, scene: 'group', openid: id, title: '群 ' + id.slice(-6), total: st.n, lastAt: st.lastAt });
      }
      // 服务器转发卡：有这类消息才显示
      const server = await this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, DATE_FORMAT(MAX(\`received_at\`), '%Y-%m-%d %H:%i:%s') AS \`lastAt\`
         FROM ${this.t('messages')} WHERE \`event_type\` = 'SERVER_RELAY'`,
      );
      const serverCount = Number(server[0]?.n ?? 0);
      if (serverCount > 0) {
        out.push({
          key: '__server__',
          scene: 'server',
          openid: '',
          title: '服务器消息',
          total: serverCount,
          lastAt: String(server[0]?.lastAt ?? ''),
        });
      }
    }

    if (wantScene !== 'group') {
      // 私聊：消息里出现过的 + 成员表里聊过私聊的人（c2c_name 非空）
      const stats = await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`id\`, COUNT(*) AS \`n\`,
                DATE_FORMAT(MAX(\`received_at\`), '%Y-%m-%d %H:%i:%s') AS \`lastAt\`
         FROM ${this.t('messages')}
         WHERE \`scene\` = 'c2c' AND \`user_openid\` <> '' AND \`event_type\` <> 'SERVER_RELAY'
         GROUP BY \`user_openid\``,
      );
      const statMap = new Map<string, { n: number; lastAt: string }>();
      for (const row of stats) {
        const id = String(row.id ?? '').trim();
        if (id) statMap.set(id, { n: Number(row.n ?? 0), lastAt: String(row.lastAt ?? '') });
      }
      const names = await this.q<RowDataPacket[]>(
        `SELECT \`openid\` AS \`id\`, COALESCE(NULLIF(\`c2c_name\`, ''), NULLIF(\`name\`, ''), '') AS \`title\`
         FROM ${this.t('members')} WHERE \`c2c_name\` <> ''`,
      );
      const nameMap = new Map<string, string>();
      for (const row of names) {
        const id = String(row.id ?? '').trim();
        if (id) nameMap.set(id, String(row.title ?? '').trim());
      }
      const seen = new Set<string>();
      for (const [id, st] of statMap) {
        seen.add(id);
        out.push({
          key: 'u:' + id,
          scene: 'c2c',
          openid: id,
          title: nameMap.get(id) || ('私聊 ' + id.slice(-6)),
          total: st.n,
          lastAt: st.lastAt,
        });
      }
      for (const [id, name] of nameMap) {
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ key: 'u:' + id, scene: 'c2c', openid: id, title: name || ('私聊 ' + id.slice(-6)), total: 0, lastAt: '' });
      }
    }

    // 有最近消息的在前（按时间倒序）；都没消息的排后面，按标题
    out.sort((a, b) => {
      if (a.lastAt && b.lastAt) return a.lastAt < b.lastAt ? 1 : (a.lastAt > b.lastAt ? -1 : 0);
      if (a.lastAt) return -1;
      if (b.lastAt) return 1;
      return a.title.localeCompare(b.title, 'zh-Hans-CN');
    });
    return out;
  }

/** 消息附件保留策略设置键与默认值：超期消息只清 attachments / ark_data，正文永远保留。 */
export const MESSAGE_RETENTION_SETTING = 'message.attachment_retention_days';
export const DEFAULT_MESSAGE_RETENTION_DAYS = 7;

export async function getMessageRetentionDays(this: Database): Promise<number> {
    const row = await this.getSetting(MESSAGE_RETENTION_SETTING);
    const value = Number(row?.value);
    if (!Number.isFinite(value)) return DEFAULT_MESSAGE_RETENTION_DAYS;
    return Math.min(365, Math.max(0, Math.trunc(value)));
  }

export async function saveMessageRetentionDays(this: Database, days: number): Promise<number> {
    const next = Math.min(365, Math.max(0, Math.trunc(Number(days) || 0)));
    await this.saveSetting(MESSAGE_RETENTION_SETTING, String(next));
    return next;
  }

/**
   * 可选保留策略：把超过 N 天的消息里的长 JSON（attachments / ark_data）清空，只留正文。
   * 按 received_at 升序分批 UPDATE，走 idx_messages_received；0 天表示不清理。
   */
export async function pruneMessageAttachments(this: Database, opts: {
    olderThanDays?: number;
    batch?: number;
  } = {}): Promise<{ scanned: number; cleared: number; retentionDays: number }> {
    const retentionDays = opts.olderThanDays === undefined
      ? await this.getMessageRetentionDays()
      : Math.min(365, Math.max(0, Math.trunc(Number(opts.olderThanDays) || 0)));
    if (retentionDays <= 0) return { scanned: 0, cleared: 0, retentionDays };
    const batch = Math.min(5000, Math.max(1, Math.trunc(Number(opts.batch) || 1000)));
    let scanned = 0;
    let cleared = 0;
    for (let round = 0; round < 10; round += 1) {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`id\` FROM ${this.t('messages')}
         WHERE \`received_at\` < DATE_SUB(NOW(), INTERVAL ? DAY)
           AND ((\`attachments\` IS NOT NULL AND \`attachments\` <> '')
             OR (\`ark_data\` IS NOT NULL AND \`ark_data\` <> ''))
         ORDER BY \`received_at\` ASC LIMIT ?`,
        [retentionDays, batch],
      );
      if (rows.length === 0) break;
      const ids = rows.map((row) => String(row.id ?? '')).filter(Boolean);
      if (ids.length === 0) break;
      const result = await this.q<ResultSetHeader>(
        `UPDATE ${this.t('messages')} SET \`attachments\` = NULL, \`ark_data\` = NULL
         WHERE \`id\` IN (${ids.map(() => '?').join(',')})`,
        ids,
      );
      scanned += rows.length;
      cleared += result.affectedRows;
      if (rows.length < batch) break;
    }
    return { scanned, cleared, retentionDays };
  }

/** 按关键词搜索入库消息（内容或发言人），返回最近 N 条。 */
export async function searchMessages(this: Database, keyword: string, limit = 8): Promise<MessageRow[]> {
    const like = `%${keyword}%`;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              COALESCE(\`attachments\`, '') AS \`attachments\`, COALESCE(\`ark_data\`, '') AS \`arkData\`,
              \`event_time\` AS \`eventTime\`, \`received_at\` AS \`receivedAt\`
       FROM ${this.t('messages')}
       WHERE \`content\` LIKE ? OR \`author_name\` LIKE ?
       ORDER BY \`received_at\` DESC LIMIT ?`,
      [like, like, limit],
    );
    return rows as unknown as MessageRow[];
  }
