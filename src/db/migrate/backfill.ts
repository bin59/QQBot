import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Database } from '../../db';

// 由 src/db.ts 通过 Object.assign 挂到 Database.prototype，方法名与签名不变。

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
