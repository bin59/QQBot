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


export async function importQunMembers(this: Database, input: {
    groupOpenid: string;
    groupCode?: string;
    rows: QunMemberRow[];
    dryRun?: boolean;
    markLeft?: boolean;
  }): Promise<QunImportResult> {
    const group = String(input.groupOpenid ?? '').trim().slice(0, 255);
    if (!group) throw new Error('缺少 groupOpenid');
    const groupCode = String(input.groupCode ?? '').trim().slice(0, 20);
    const dryRun = !!input.dryRun;
    const result: QunImportResult = {
      groupOpenid: group, groupCode, fetched: 0, added: 0, updated: 0, claimed: 0, rejoined: 0, left: 0,
      samples: [], dryRun,
    };

    // 同一个 QQ 号在名单里出现两次时只认第一条
    const byUin = new Map<string, QunMemberRow>();
    for (const row of input.rows ?? []) {
      const uin = String(row?.uin ?? '').trim();
      if (!/^\d{4,12}$/.test(uin) || byUin.has(uin)) continue;
      byUin.set(uin, row);
    }
    const list = [...byUin.values()];
    result.fetched = list.length;
    if (!list.length) return result;
    if (!dryRun && groupCode) await this.setGroupCode(group, groupCode);

    // 1) 已有的 QQ 号档案
    const existing = new Map<string, string>();
    const uins = list.map((row) => row.uin);
    for (let i = 0; i < uins.length; i += 200) {
      const chunk = uins.slice(i, i + 200);
      const rows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, \`qq_uin\` AS \`uin\` FROM ${this.t('members')}
         WHERE \`qq_uin\` IN (${chunk.map(() => '?').join(',')})`,
        chunk,
      );
      for (const row of rows) existing.set(String(row.uin), String(row.openid));
    }

    // 2) 本群里还没绑 QQ 号的老档案，作为「认领」候选
    // 认领必须用**本群群名片** mg.group_card（同一人在不同群昵称不同），不能用全局 m.group_name；
    // 同时带出同 openid 在其他群的群名片 otherCards，供跨群同名认领（避免建 qun:QQ号 占位造成同人分裂）。
    const candidates = await this.q<RowDataPacket[]>(
      `SELECT mg.\`openid\`, mg.\`qq_uin\` AS \`uin\`, mg.\`in_group\` AS \`inGroup\`,
              COALESCE(NULLIF(mg.\`group_card\`, ''), m.\`group_name\`, m.\`name\`, '') AS \`card\`,
              COALESCE(m.\`name\`, '') AS \`name\`,
              (SELECT GROUP_CONCAT(DISTINCT mg2.\`group_card\`)
               FROM ${this.t('member_groups')} mg2
               WHERE mg2.\`openid\` = mg.\`openid\` AND mg2.\`group_card\` <> '') AS \`otherCards\`
       FROM ${this.t('member_groups')} mg
       LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
       WHERE mg.\`group_openid\` = ?`,
      [group],
    );
    const byCard = new Map<string, string[]>();
    const byOtherCard = new Map<string, string[]>();
    const byName = new Map<string, string[]>();
    const inGroupOf = new Map<string, boolean>();
    const push = (map: Map<string, string[]>, key: string, openid: string): void => {
      if (!key) return;
      const list2 = map.get(key) ?? [];
      if (!list2.includes(openid)) list2.push(openid);
      map.set(key, list2);
    };
    for (const row of candidates) {
      const openid = String(row.openid);
      inGroupOf.set(openid, Number(row.inGroup ?? 1) === 1);
      if (String(row.uin ?? '').trim()) continue;
      push(byCard, String(row.card ?? '').trim(), openid);
      for (const name of String(row.otherCards ?? '').split(',')) push(byOtherCard, name.trim(), openid);
      push(byName, String(row.name ?? '').trim(), openid);
    }
    // 认领是「一对一」的：一个人被认走就不再参与下一行的匹配
    const claim = (map: Map<string, string[]>, key: string): string => {
      const list2 = map.get(key);
      if (!list2 || list2.length !== 1) return '';
      const openid = list2[0]!;
      const other = map.get(key)!;
      other.length = 0;
      for (const [k, ids] of byCard) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); if (!ids.length) byCard.delete(k); }
      for (const [k, ids] of byOtherCard) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); if (!ids.length) byOtherCard.delete(k); }
      for (const [k, ids] of byName) { const at = ids.indexOf(openid); if (at >= 0) ids.splice(at, 1); if (!ids.length) byName.delete(k); }
      return openid;
    };

    const touched = new Set<string>();
    // 第一遍：先解析出每行要对谁动手（新增 / 认领 / 更新），这遍不写库
    type QunPlan = { row: QunMemberRow; openid: string; action: 'added' | 'updated' | 'claimed' };
    const plans: QunPlan[] = [];
    for (const row of list) {
      let openid = existing.get(row.uin) ?? '';
      let action: 'added' | 'updated' | 'claimed' = 'updated';
      if (!openid) {
        openid = claim(byCard, row.card.trim())
          || claim(byOtherCard, row.card.trim())
          || claim(byName, row.nickname.trim());
        if (openid) action = 'claimed';
      }
      if (!openid) {
        openid = `qun:${row.uin}`;
        action = 'added';
      }
      const isNew = action === 'added';
      if (isNew) result.added += 1;
      else if (action === 'claimed') result.claimed += 1;
      else result.updated += 1;
      if (inGroupOf.get(openid) === false) result.rejoined += 1;
      touched.add(openid);
      if (result.samples.length < 20) {
        result.samples.push({
          action, uin: row.uin, openid,
          label: row.card || row.nickname || row.uin,
        });
      }
      plans.push({ row, openid, action });
    }
    if (dryRun) return result;

    // 第二遍：批量取旧值（每项字段一条「资料变更历史」），再统一落库
    const priorMember = new Map<string, { qqUin: string; groupName: string; name: string }>();
    const priorGroup = new Map<string, {
      qqUin: string; inGroup: boolean; leaveKind: string; joinAt: string; lastSpeakAt: string; qunRole: number; groupCard: string;
    }>();
    const planIds = [...new Set(plans.map((item) => item.openid))];
    for (let i = 0; i < planIds.length; i += 200) {
      const chunk = planIds.slice(i, i + 200);
      const marks = chunk.map(() => '?').join(',');
      const memRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`, COALESCE(\`group_name\`, '') AS \`groupName\`,
                COALESCE(\`name\`, '') AS \`name\`
         FROM ${this.t('members')} WHERE \`openid\` IN (${marks})`,
        chunk,
      );
      for (const row of memRows) {
        priorMember.set(String(row.openid), {
          qqUin: String(row.qqUin ?? ''), groupName: String(row.groupName ?? ''), name: String(row.name ?? ''),
        });
      }
      const grpRows = await this.q<RowDataPacket[]>(
        `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`, \`in_group\` AS \`inGroup\`,
                COALESCE(\`leave_kind\`, '') AS \`leaveKind\`,
                COALESCE(DATE_FORMAT(\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`,
                COALESCE(DATE_FORMAT(\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
                COALESCE(\`qun_role\`, 0) AS \`qunRole\`, COALESCE(\`group_card\`, '') AS \`groupCard\`
         FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` IN (${marks})`,
        [group, ...chunk],
      );
      for (const row of grpRows) {
        priorGroup.set(String(row.openid), {
          qqUin: String(row.qqUin ?? ''), inGroup: Number(row.inGroup ?? 1) === 1,
          leaveKind: String(row.leaveKind ?? ''), joinAt: String(row.joinAt ?? ''),
          lastSpeakAt: String(row.lastSpeakAt ?? ''), qunRole: Number(row.qunRole ?? 0),
          groupCard: String(row.groupCard ?? ''),
        });
      }
    }

    const roleLabel = (role: number): string => (role === 2 ? '群主' : role === 1 ? '管理员' : '成员');
    const changes: Array<{
      openid: string; groupOpenid: string; field: string; oldValue: string; newValue: string; source: string;
    }> = [];

    for (const plan of plans) {
      const { row, openid, action } = plan;
      const isNew = action === 'added';
      const pm = priorMember.get(openid);
      const pg = priorGroup.get(openid);
      const card = String(row.card ?? '').trim();
      const nickname = String(row.nickname ?? '').trim();
      const role = Number(row.role ?? 0);

      if (isNew) {
        await this.q(
          `INSERT INTO ${this.t('members')}
             (\`openid\`, \`qq_uin\`, \`name\`, \`scene\`, \`group_name\`, \`c2c_name\`, \`last_group_openid\`, \`message_count\`)
           VALUES (?, ?, ?, 'group', ?, '', ?, 0)
           ON DUPLICATE KEY UPDATE
             \`qq_uin\` = VALUES(\`qq_uin\`),
             \`name\` = IF(\`name\` = '', VALUES(\`name\`), \`name\`),
             \`group_name\` = IF(\`group_name\` = '', VALUES(\`group_name\`), \`group_name\`),
             \`last_group_openid\` = VALUES(\`last_group_openid\`)`,
          [openid, row.uin, nickname || card, card, group],
        );
      } else {
        await this.q(
          `UPDATE ${this.t('members')} SET
             \`qq_uin\` = ?,
             \`name\` = IF(\`name\` = '', ?, \`name\`),
             \`group_name\` = CASE WHEN ? = '' THEN \`group_name\` ELSE ? END
           WHERE \`openid\` = ?`,
          [row.uin, nickname || card, card, card, openid],
        );
      }

      await this.q(
        `INSERT INTO ${this.t('member_groups')}
           (\`openid\`, \`group_openid\`, \`message_count\`, \`in_group\`, \`qq_uin\`, \`join_at\`, \`last_speak_at\`, \`qun_role\`, \`qun_synced_at\`, \`group_card\`)
         VALUES (?, ?, 0, 1, ?, ?, ?, ?, NOW(3), ?)
         ON DUPLICATE KEY UPDATE
           \`qq_uin\` = VALUES(\`qq_uin\`),
           \`join_at\` = COALESCE(VALUES(\`join_at\`), \`join_at\`),
           \`last_speak_at\` = COALESCE(VALUES(\`last_speak_at\`), \`last_speak_at\`),
           \`qun_role\` = VALUES(\`qun_role\`),
           \`qun_synced_at\` = NOW(3),
           \`group_card\` = IF(VALUES(\`group_card\`) = '', \`group_card\`, VALUES(\`group_card\`)),
           \`in_group\` = 1,
           \`left_at\` = NULL,
           \`leave_kind\` = '',
           \`kicked_by\` = '',
           \`kicked_at\` = NULL`,
        [openid, group, row.uin, row.joinAt, row.lastSpeakAt, role, card],
      );

      if (pg) {
        const oldCard = pg.groupCard || pm?.groupName || pm?.name || '';
        if (!pg.inGroup) {
          changes.push({
            openid, groupOpenid: group, field: 'inGroup',
            oldValue: pg.leaveKind === 'kicked' ? '已被踢出' : '已退出', newValue: '在群', source: 'qun',
          });
        }
        if (card && oldCard && card !== oldCard) {
          changes.push({ openid, groupOpenid: group, field: 'groupName', oldValue: oldCard, newValue: card, source: 'qun' });
        }
        const oldUin = pm?.qqUin || pg.qqUin || '';
        if (row.uin && oldUin !== row.uin) {
          changes.push({ openid, groupOpenid: group, field: 'qqUin', oldValue: oldUin, newValue: row.uin, source: 'qun' });
        }
        if (row.joinAt && row.joinAt !== pg.joinAt) {
          changes.push({ openid, groupOpenid: group, field: 'joinAt', oldValue: pg.joinAt, newValue: row.joinAt, source: 'qun' });
        }
        if (row.lastSpeakAt && row.lastSpeakAt !== pg.lastSpeakAt) {
          changes.push({
            openid, groupOpenid: group, field: 'lastSpeakAt',
            oldValue: pg.lastSpeakAt, newValue: row.lastSpeakAt, source: 'qun',
          });
        }
        if (role !== pg.qunRole) {
          changes.push({
            openid, groupOpenid: group, field: 'qunRole',
            oldValue: roleLabel(pg.qunRole), newValue: roleLabel(role), source: 'qun',
          });
        }
      }
    }
    if (changes.length > 0) await this.recordMemberChanges(changes);

    // 3) 单次导入只正向标记「在群」，绝不在中途判退群；
    // 等全部页 / 多次导入完成后，由 /api/members/qun/reconcile 用累积名单做一次统一对账。
    result.matchedOpenids = [...touched];
    result.uins = list.map((row) => String(row.uin ?? '').trim()).filter(Boolean);

    return result;
  }

/**
   * 全部「从 Q群 导入」完成后的一次性对账：
   * 用累积的完整 QQ 号 + openid 名单找出本群缺席者，只标这些人为「已退出」，不会影响其他群。
   * 名单为空或明显过少时跳过，避免半截名单把整群人误标。
   */
export async function markMissingQunUins(
  this: Database,
  groupOpenid: string,
  uins: string[],
  openids: string[] = [],
): Promise<{ left: number; skipped: string }> {
  const group = String(groupOpenid ?? '').trim().slice(0, 255);
  const keepUins = new Set((uins ?? []).map((u) => String(u ?? '').trim()).filter(Boolean));
  const keepOpenids = new Set((openids ?? []).map((id) => String(id ?? '').trim()).filter(Boolean));
  for (const uin of keepUins) keepOpenids.add(`qun:${uin}`);
  if (!group || keepUins.size < 10) return { left: 0, skipped: '累积名单不足 10 人，跳过对账以防误标' };
  // 官方同步建档的本群行可能没带 qq_uin：先从全库 members 与同 openid 其他群的 member_groups 回填，
  // 避免「同一人在不同群昵称不同 / 某群没跑过 Q群导入」时被误判缺席。
  await this.q(
    `UPDATE ${this.t('member_groups')} mg
     LEFT JOIN (SELECT \`openid\`, MAX(\`qq_uin\`) AS \`uin\` FROM (
       SELECT \`openid\`, \`qq_uin\` FROM ${this.t('members')} WHERE \`qq_uin\` <> ''
       UNION ALL
       SELECT \`openid\`, \`qq_uin\` FROM ${this.t('member_groups')} WHERE \`qq_uin\` <> ''
     ) x GROUP BY \`openid\`) u ON u.\`openid\` = mg.\`openid\`
     SET mg.\`qq_uin\` = u.\`uin\`
     WHERE mg.\`group_openid\` = ? AND mg.\`in_group\` = 1
       AND (mg.\`qq_uin\` IS NULL OR mg.\`qq_uin\` = '') AND u.\`uin\` IS NOT NULL`,
    [group],
  );
  const activeRows = await this.q<RowDataPacket[]>(
    `SELECT \`openid\`, COALESCE(\`qq_uin\`, '') AS \`qqUin\`,
            COALESCE(\`message_count\`, 0) AS \`messageCount\`,
            COALESCE(DATE_FORMAT(\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
            COALESCE(DATE_FORMAT(\`last_seen\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSeen\`
     FROM ${this.t('member_groups')}
     WHERE \`group_openid\` = ? AND \`in_group\` = 1`,
    [group],
  );
  const recentCutoff = Date.now() - 30 * 86_400_000;
  const gone = activeRows
    .map((row) => ({
      openid: String(row.openid ?? ''),
      qqUin: String(row.qqUin ?? ''),
      messageCount: Number(row.messageCount ?? 0),
      lastActive: Date.parse(String(row.lastSpeakAt || row.lastSeen || '').replace(' ', 'T') + '+08:00') || 0,
    }))
    // 有发言记录或近 30 天活跃的人「明明在群」：名单里没他多半是 QQ 号没对上或名单不全，绝不标退群
    .filter((row) => row.openid && !keepOpenids.has(row.openid) && !(row.qqUin && keepUins.has(row.qqUin))
      && row.messageCount === 0 && row.lastActive < recentCutoff)
    .map((row) => row.openid);
  for (let i = 0; i < gone.length; i += 500) {
    const chunk = gone.slice(i, i + 500);
    const marks = chunk.map(() => '?').join(',');
    await this.q(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 0, \`left_at\` = COALESCE(\`left_at\`, NOW(3)),
           \`leave_kind\` = 'left', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`group_openid\` = ? AND \`in_group\` = 1 AND \`openid\` IN (${marks})`,
      [group, ...chunk],
    );
    await this.recordMemberChanges(chunk.map((openid) => ({
      openid, groupOpenid: group, field: 'inGroup', oldValue: '在群', newValue: '已退出', source: 'qun',
    })));
  }
  return { left: gone.length, skipped: '' };
}

/** 记住群号（qun.qq.com 的 gid），下次导入不用手填。 */
export async function setGroupCode(this: Database, groupOpenid: string, groupCode: string): Promise<void> {
    const id = String(groupOpenid ?? '').trim().slice(0, 255);
    const code = String(groupCode ?? '').trim().slice(0, 20);
    if (!id || !/^\d{5,12}$/.test(code)) return;
    await this.q(
      `INSERT INTO ${this.t('groups')} (\`group_openid\`, \`name\`, \`group_code\`, \`last_seen\`)
       VALUES (?, '', ?, NOW(3))
       ON DUPLICATE KEY UPDATE \`group_code\` = VALUES(\`group_code\`), \`last_seen\` = NOW(3)`,
      [id, code],
    );
  }

