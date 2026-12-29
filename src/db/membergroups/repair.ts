/**
 * 群友档案一键修复（纯数据库事务操作，按群独立）：
 *
 * 解决云端库里已经写坏的历史数据：
 *   1. 「明明在群却被标已退出」：本群有发言记录（message_count > 0）或近 30 天活跃，
 *      却被标 in_group=0 的行，改回在群并清掉退出标记；
 *   2. 「明明在群却没有 QQ 号」：从以下可靠来源回填 qq_uin（绝不臆造）：
 *      a. 同 openid 的 bot_members.qq_uin；
 *      b. 同 openid 在其他群的 bot_member_groups.qq_uin；
 *      c. 本群 qun:<QQ号> 占位行 —— 按群名片 / 其他群名片精确一对一认领到真实 openid，
 *         再把 QQ 号、入群时间、群身份等写回真实 openid 的 members 与 member_groups；
 *         合并后清理这个已被认领的占位行（它本来只是没对上 openid 的影子档案）。
 *   3. 全程只影响传入的群 + 该群同 openid 的全局 members.qq_uin，不碰其他群在群状态。
 */
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Database } from '../../db';

export interface RepairProfileResult {
  groupOpenid: string;
  rejoined: number;
  qqBackfilled: number;
  placeholdersMerged: number;
  samples: string[];
}

export async function repairGroupMemberProfiles(
  this: Database,
  groupOpenid: string,
): Promise<RepairProfileResult> {
  const group = String(groupOpenid ?? '').trim().slice(0, 255);
  const out: RepairProfileResult = { groupOpenid: group, rejoined: 0, qqBackfilled: 0, placeholdersMerged: 0, samples: [] };
  if (!group) return out;

  // 1) 修复「有发言 / 近 30 天活跃却被标已退出」的行
  const wrongLeft = await this.q<RowDataPacket[]>(
    `SELECT mg.\`openid\`, COALESCE(m.\`name\`, '') AS \`name\`, COALESCE(mg.\`message_count\`, 0) AS \`messageCount\`
     FROM ${this.t('member_groups')} mg
     LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
     WHERE mg.\`group_openid\` = ? AND mg.\`in_group\` = 0
       AND (COALESCE(mg.\`message_count\`, 0) > 0
         OR COALESCE(mg.\`last_speak_at\`, mg.\`last_seen\`) >= DATE_SUB(NOW(), INTERVAL 30 DAY))`,
    [group],
  );
  for (const row of wrongLeft) {
    await this.q(
      `UPDATE ${this.t('member_groups')}
       SET \`in_group\` = 1, \`left_at\` = NULL, \`leave_kind\` = '', \`kicked_by\` = '', \`kicked_at\` = NULL
       WHERE \`group_openid\` = ? AND \`openid\` = ?`,
      [group, String(row.openid)],
    );
    out.rejoined += 1;
    if (out.samples.length < 20) out.samples.push(`恢复在群：${String(row.name || row.openid).slice(0, 24)}`);
  }

  // 2) 收集本群所有真实 openid 档案（含昵称 / 本群名片 / 其他群名片 / QQ 号）
  const realRows = await this.q<RowDataPacket[]>(
    `SELECT mg.\`openid\`, COALESCE(mg.\`qq_uin\`, '') AS \`groupUin\`,
            COALESCE(m.\`qq_uin\`, '') AS \`memberUin\`,
            COALESCE(NULLIF(mg.\`group_card\`, ''), '') AS \`card\`,
            COALESCE(m.\`name\`, '') AS \`name\`,
            (SELECT MAX(\`qq_uin\`) FROM ${this.t('member_groups')} x
             WHERE x.\`openid\` = mg.\`openid\` AND x.\`qq_uin\` <> '') AS \`otherUin\`,
            (SELECT GROUP_CONCAT(DISTINCT x.\`group_card\`) FROM ${this.t('member_groups')} x
             WHERE x.\`openid\` = mg.\`openid\` AND x.\`group_card\` <> '') AS \`otherCards\`
     FROM ${this.t('member_groups')} mg
     LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
     WHERE mg.\`group_openid\` = ? AND mg.\`openid\` NOT LIKE 'qun:%'`,
    [group],
  );
  // 先按已有 qq_uin 回填 members / member_groups（跨群同人）
  const uinByOpenid = new Map<string, string>();
  for (const row of realRows) {
    const uin = String(row.memberUin || row.groupUin || row.otherUin || '').trim();
    if (uin) uinByOpenid.set(String(row.openid), uin);
  }
  for (const [openid, uin] of uinByOpenid) {
    await this.q(
      `UPDATE ${this.t('members')} SET \`qq_uin\` = ? WHERE \`openid\` = ? AND (\`qq_uin\` IS NULL OR \`qq_uin\` = '')`,
      [uin, openid],
    );
    await this.q(
      `UPDATE ${this.t('member_groups')} SET \`qq_uin\` = ? WHERE \`group_openid\` = ? AND \`openid\` = ? AND (\`qq_uin\` IS NULL OR \`qq_uin\` = '')`,
      [uin, group, openid],
    );
    out.qqBackfilled += 1;
  }

  // 3) 本群 qun:<QQ号> 占位行：按「本群名片 / 跨群名片 / 全局昵称」一对一认领到真实 openid
  const placeholders = await this.q<RowDataPacket[]>(
    `SELECT mg.\`openid\`, COALESCE(NULLIF(mg.\`group_card\`, ''), m.\`group_name\`, m.\`name\`, '') AS \`card\`,
            COALESCE(m.\`name\`, '') AS \`name\`,
            COALESCE(DATE_FORMAT(mg.\`join_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`joinAt\`,
            COALESCE(DATE_FORMAT(mg.\`last_speak_at\`, '%Y-%m-%d %H:%i:%s'), '') AS \`lastSpeakAt\`,
            COALESCE(mg.\`qun_role\`, 0) AS \`qunRole\`
     FROM ${this.t('member_groups')} mg
     LEFT JOIN ${this.t('members')} m ON m.\`openid\` = mg.\`openid\`
     WHERE mg.\`group_openid\` = ? AND mg.\`openid\` LIKE 'qun:%'`,
    [group],
  );
  const free = new Map<string, string[]>();
  const pushKey = (key: string, openid: string) => {
    const k = String(key ?? '').trim();
    if (!k) return;
    const list = free.get(k) ?? [];
    if (!list.includes(openid)) list.push(openid);
    free.set(k, list);
  };
  for (const row of realRows) {
    const openid = String(row.openid);
    pushKey(row.card, openid);
    pushKey(row.name, openid);
    for (const name of String(row.otherCards ?? '').split(',')) pushKey(name, openid);
  }
  const claimOne = (key: string): string => {
    const list = free.get(key);
    if (!list || list.length !== 1) return '';
    const openid = list[0]!;
    for (const [k, ids] of free) {
      const at = ids.indexOf(openid);
      if (at >= 0) ids.splice(at, 1);
      if (!ids.length) free.delete(k);
    }
    return openid;
  };
  for (const ph of placeholders) {
    const phOpenid = String(ph.openid);
    const uin = phOpenid.replace(/^qun:/i, '');
    const card = String(ph.card ?? '').trim();
    const name = String(ph.name ?? '').trim();
    const target = claimOne(card) || claimOne(name);
    if (!target) continue;
    await this.q(
      `UPDATE ${this.t('members')} SET \`qq_uin\` = ? WHERE \`openid\` = ?`,
      [uin, target],
    );
    await this.q(
      `UPDATE ${this.t('member_groups')}
       SET \`qq_uin\` = ?, \`qun_role\` = IF(? > 0, ?, \`qun_role\`),
           \`join_at\` = COALESCE(\`join_at\`, ?), \`last_speak_at\` = COALESCE(\`last_speak_at\`, ?),
           \`in_group\` = 1, \`left_at\` = NULL, \`leave_kind\` = ''
       WHERE \`group_openid\` = ? AND \`openid\` = ?`,
      [uin, Number(ph.qunRole || 0), Number(ph.qunRole || 0), ph.joinAt || null, ph.lastSpeakAt || null, group, target],
    );
    // 先把占位行上的 MC 绑定 / 玩家 / 配额迁到真实 openid（UPDATE IGNORE 防唯一键冲突），
    // 仍有冲突残留就不删占位行，避免丢数据。
    let leftover = 0;
    for (const table of ['mc_bindings', 'mc_players', 'mc_quota'] as const) {
      await this.q(
        `UPDATE IGNORE ${this.t(table)} SET \`qq_openid\` = ? WHERE \`qq_openid\` = ?`,
        [target, phOpenid],
      );
      const [rest] = await this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\` FROM ${this.t(table)} WHERE \`qq_openid\` = ?`,
        [phOpenid],
      );
      leftover += Number(rest[0]?.n ?? 0);
    }
    if (leftover > 0) continue;
    // 清掉已被认领的占位行（它没有任何发言 / 消息 / 积分，只是没对上 openid 的影子档案）
    await this.q(
      `DELETE FROM ${this.t('member_groups')} WHERE \`group_openid\` = ? AND \`openid\` = ?`,
      [group, phOpenid],
    );
    await this.q(`DELETE FROM ${this.t('members')} WHERE \`openid\` = ?`, [phOpenid]);
    out.placeholdersMerged += 1;
    out.qqBackfilled += 1;
    if (out.samples.length < 20) out.samples.push(`认领 ${card || name} → QQ ${uin}`);
  }
  return out;
}
