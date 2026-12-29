import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import type { MessageContext } from '../../types';
import { shouldRecordRename, MemberNameState, renameInScene } from '../types';
import { isLocalAvatarRef } from '../../features/avatar';
import type { Database } from '../../db';

export async function upsertMember(this: Database, ctx: MessageContext): Promise<void> {
    const text = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    const openid = text(ctx.userOpenid, 255);
    const name = text(ctx.authorName, 255);
    const scene = text(ctx.scene, 10);
    const avatar = text(ctx.avatar, 1000);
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
         (\`openid\`, \`name\`, \`scene\`, \`group_name\`, \`c2c_name\`, \`last_group_openid\`, \`avatar\`, \`message_count\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         \`name\`=IF(VALUES(\`name\`) = '', \`name\`, VALUES(\`name\`)),
         \`group_name\`=IF(VALUES(\`group_name\`) = '', \`group_name\`, VALUES(\`group_name\`)),
         \`c2c_name\`=IF(VALUES(\`c2c_name\`) = '', \`c2c_name\`, VALUES(\`c2c_name\`)),
         \`last_group_openid\`=IF(VALUES(\`last_group_openid\`) = '', \`last_group_openid\`, VALUES(\`last_group_openid\`)),
         \`avatar\`=IF(VALUES(\`avatar\`) = '', \`avatar\`, VALUES(\`avatar\`)),
         \`message_count\`=\`message_count\` + 1`,
      [openid, name, scene, inGroup ? name : '', inGroup ? '' : name, groupOpenid, avatar],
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



/** 把消息事件里 @ 到的成员头像一并记下（仅官方给了 avatar 的才写，不覆盖已有头像）。 */
export async function saveMemberAvatars(
  this: Database,
  entries: Array<{ openid: string; avatar: string }>,
): Promise<number> {
  const list = entries
    .map((item) => ({ openid: String(item.openid ?? '').slice(0, 255), avatar: String(item.avatar ?? '').slice(0, 1000) }))
    .filter((item) => item.openid && /^https:\/\//i.test(item.avatar));
  if (!list.length) return 0;
  let saved = 0;
  for (const item of list) {
    await this.q(
      `UPDATE ${this.t('members')} SET \`avatar\` = ? WHERE \`openid\` = ? AND (\`avatar\` IS NULL OR \`avatar\` = '')`,
      [item.avatar, item.openid],
    );
    saved += 1;
  }
  return saved;
}

/** 读取某人的头像 URL（后台头像代理与刷新用）。 */
export async function getMemberAvatar(this: Database, openid: string): Promise<string> {
  const id = String(openid ?? '').trim();
  if (!id) return '';
  const rows = await this.q<RowDataPacket[]>(
    `SELECT \`avatar\` FROM ${this.t('members')} WHERE \`openid\` = ? LIMIT 1`,
    [id],
  );
  return String(rows[0]?.avatar ?? '');
}

/** 手动刷新某人头像（走官方 GET /v2/users/{openid}/info）。 */
export async function setMemberAvatar(this: Database, openid: string, avatar: string): Promise<boolean> {
  const id = String(openid ?? '').trim();
  const url = String(avatar ?? '').trim().slice(0, 1000);
  if (!id || !isLocalAvatarRef(url) && !/^https:\/\//i.test(url)) return false;
  const result = await this.q<ResultSetHeader>(
    `INSERT INTO ${this.t('members')} (\`openid\`, \`name\`, \`avatar\`) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE \`avatar\` = VALUES(\`avatar\`)`,
    [id, id.slice(0, 255), url],
  );
  return Number(result.affectedRows) > 0;
}
