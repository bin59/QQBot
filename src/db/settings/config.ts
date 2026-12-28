import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import type { Scene } from '../../types';
import { GroupConfigRow, SendTargetRow } from '../types';
import type { Database } from '../../db';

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


