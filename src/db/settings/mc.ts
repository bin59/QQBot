import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import { McPlatform, McBindingRow, McPlayerRow, McPlayerLoginInfo, McQuotaRow, McBindResult } from '../types';
import type { Database } from '../../db';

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


