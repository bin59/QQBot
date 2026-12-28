import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { Config } from '../../config';
import type { Logger, LogEntry } from '../../logger';
import type { MessageContext, Scene } from '../../types';
import {
  CHALLENGE_SIGNUP_HOURS, GUILD_WAR_MISSIONS, LANE_TARGET, LANES, LIVE_HOURS, READY_TIMEOUT_HOURS,
  SEASON_DAYS, SIGNUP_HOURS, WAR_CHAT_POINTS, WAR_DONATE_CAP, WAR_DONATE_RATE, WAR_REWARD,
  WAR_SIGNUPS, WAR_STARTERS, laneLabel, rewardFor, seasonPointsFor,
} from '../../guildwar';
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
} from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。


export async function ensureMembers(this: Database, 
    list: Array<{ openid: string; name: string; role?: number; joinedAt?: string }>,
    groupOpenid = '',
  ): Promise<number> {
    const rows = list
      .map((item) => ({
        openid: String(item.openid ?? '').slice(0, 255),
        name: String(item.name ?? '').slice(0, 255),
        // 官方「群成员列表」带的群身份（0 成员 / 1 管理员 / 2 群主）与入群时间；没给就是 -1 / ''
        role: typeof item.role === 'number' && item.role >= 0 && item.role <= 2 ? Math.trunc(item.role) : -1,
        joinedAt: String(item.joinedAt ?? '').slice(0, 19),
      }))
      .filter((item) => item.openid)
      .slice(0, 3000);
    if (rows.length === 0) return 0;
    const group = String(groupOpenid ?? '').trim().slice(0, 255);

    // 先记下官方名单里这些人的旧名字 / 本群旧归属 / 旧群身份与入群时间：后面写变更历史用（每个字段一条）
    const priorNames = new Map<string, string>();
    const priorGroups = new Map<string, { inGroup: boolean; leaveKind: string; qunRole: number; joinAt: string; groupCard: string }>();
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const ids = chunk.map((item) => item.openid);
      const marks = ids.map(() => '?').join(',');
      const nameRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`group_name\` AS \`groupName\` FROM ${this.t('members')} WHERE \`openid\` IN (${marks})`,
        ids,
      );
      for (const row of nameRows) priorNames.set(String(row.openid), String(row.groupName ?? ''));
      if (!group) continue;
      const groupRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`in_group\` AS \`inGroup\`, COALESCE(\`leave_kind\`, '') AS \`leaveKind\`,
                COALESCE(\`qun_role\`, 0) AS \`qunRole\`, COALESCE(\`group_card\`, '') AS \`groupCard\`,
                IFNULL(DATE_FORMAT(\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${marks})`,
        [group, ...ids],
      );
      for (const row of groupRows) {
        priorGroups.set(String(row.openid), {
          inGroup: Number(row.inGroup ?? 0) === 1, leaveKind: String(row.leaveKind ?? ''),
          qunRole: Number(row.qunRole ?? 0), joinAt: String(row.joinAt ?? ''),
          groupCard: String(row.groupCard ?? ''),
        });
      }
    }

    let added = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const placeholders = chunk.map(() => '(?, ?, ?, ?)').join(', ');
      const params: string[] = [];
      for (const item of chunk) params.push(item.openid, item.name, item.name, 'group');
      const result = await this.q<ResultSetHeader>(
        `INSERT IGNORE INTO ${this.t('members')}
           (\`openid\`, \`name\`, \`group_name\`, \`scene\`)
         VALUES ${placeholders}`,
        params,
      );
      added += Number(result.affectedRows ?? 0);
    }

    // 老成员可能是私聊先入库、群名片空着，这里补一次空名字。
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100).filter((item) => item.name);
      if (chunk.length === 0) continue;
      const ids = chunk.map(() => '?').join(', ');
      const cases = chunk.map(() => 'WHEN ? THEN ?').join(' ');
      const caseParams = chunk.flatMap((item) => [item.openid, item.name]);
      const idParams = chunk.map((item) => item.openid);
      await this.q(
        `UPDATE ${this.t('members')}
         SET \`group_name\` = CASE \`openid\` ${cases} ELSE \`group_name\` END
         WHERE \`openid\` IN (${ids}) AND \`group_name\` = ''`,
        [...caseParams, ...idParams],
      );
      await this.q(
        `UPDATE ${this.t('members')}
         SET \`name\` = CASE \`openid\` ${cases} ELSE \`name\` END
         WHERE \`openid\` IN (${ids}) AND \`name\` = ''`,
        [...caseParams, ...idParams],
      );
    }

    // 官方名单里名字变了（本群群名片改了）：更新并记一条变更历史（按本群的群名片比，不拿别的群比）
    for (const item of rows) {
      if (!item.name) continue;
      const pg = priorGroups.get(item.openid);
      const prior = pg ? pg.groupCard : (priorNames.get(item.openid) ?? '');
      if (prior && prior !== item.name) {
        await this.q(
          `UPDATE ${this.t('members')} SET \`group_name\` = ?, \`name\` = ? WHERE \`openid\` = ?`,
          [item.name, item.name, item.openid],
        );
        await this.recordMemberChange({
          openid: item.openid, groupOpenid: group, field: 'groupName',
          oldValue: prior, newValue: item.name, source: 'official',
        });
      }
    }

    // 官方名单里的人未必发过言，但确实在这个群：补一条「群归属」，筛选这个群时能看到他们。
    if (group) {
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100);
        const placeholders = chunk.map(() => '(?, ?, 0, ?)').join(', ');
        const params: string[] = [];
        for (const item of chunk) params.push(item.openid, group, item.name);
        await this.q(
          `INSERT INTO ${this.t('member_groups')} (\`openid\`, \`group_openid\`, \`message_count\`, \`group_card\`)
           VALUES ${placeholders}
           ON DUPLICATE KEY UPDATE \`openid\` = \`openid\`, \`in_group\` = 1, \`left_at\` = NULL,
             \`leave_kind\` = '', \`kicked_by\` = '', \`kicked_at\` = NULL,
             \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`))`,
          params,
        );
        // 以前退出 / 被踢的人又回到名单里了：记一条「回来了」
        const back = chunk.filter((item) => {
          const prev = priorGroups.get(item.openid);
          return prev !== undefined && !prev.inGroup;
        });
        for (const item of back) {
          const prev = priorGroups.get(item.openid)!;
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'inGroup',
            oldValue: prev.leaveKind === 'kicked' ? '已被踢出' : '已退出',
            newValue: '在群', source: 'official',
          });
        }
      }

      // 官方成员列表自带的群身份 / 入群时间：有就写回，变了记一条变更历史（字段名和 Q群导入一致：qunRole / joinAt）
      const roleName = (value: number): string => (value === 2 ? '群主' : value === 1 ? '管理员' : '成员');
      for (const item of rows) {
        const prev = priorGroups.get(item.openid) ?? { inGroup: true, leaveKind: '', qunRole: 0, joinAt: '', groupCard: '' };
        const sets: string[] = [];
        const params: Array<string | number> = [];
        if (item.role >= 0 && item.role !== prev.qunRole) {
          sets.push('\`qun_role\` = ?');
          params.push(item.role);
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'qunRole',
            oldValue: roleName(prev.qunRole), newValue: roleName(item.role), source: 'official',
          });
        }
        if (item.joinedAt && item.joinedAt !== prev.joinAt) {
          sets.push('\`join_at\` = ?');
          params.push(item.joinedAt);
          await this.recordMemberChange({
            openid: item.openid, groupOpenid: group, field: 'joinAt',
            oldValue: prev.joinAt, newValue: item.joinedAt, source: 'official',
          });
        }
        if (sets.length === 0) continue;
        await this.q(
          `UPDATE ${this.t('member_groups')} SET ${sets.join(', ')}
           WHERE \`openid\` = ? AND \`group_openid\` = ?`,
          [...params, item.openid, group],
        );
      }
      await this.q(
        `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`last_seen\`) VALUES (?, NOW(3))
         ON DUPLICATE KEY UPDATE \`last_seen\` = NOW(3)`,
        [group],
      );
    }
    return added;
  }
