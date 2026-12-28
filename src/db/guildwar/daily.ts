import type { RowDataPacket } from 'mysql2/promise';

import { GUILD_WAR_MISSIONS, WAR_CHAT_POINTS, WAR_DONATE_RATE, type GuildWarLane, type GuildWarStatus } from '../../guildwar';
import { GuildWarMission } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

/** 公会群发言顺带记战功：只对正在进行、且本人在首发名单里的战事生效。 */
export async function addGuildWarChatScores(this: Database, 
    entries: Array<{ openid: string; points: number; name?: string }>,
  ): Promise<number> {
    let touched = 0;
    for (const entry of entries) {
      const points = Math.max(0, Math.trunc(entry.points));
      if (!points) continue;
      const rows = await this.q<RowDataPacket[]>(
        `SELECT w.\`id\` AS \`warId\`, p.\`lane\`, p.\`is_starter\` AS \`starter\`
         FROM ${this.t('guild_war_players')} p
         JOIN ${this.t('guild_wars')} w ON w.\`id\` = p.\`war_id\`
         WHERE p.\`user_openid\` = ? AND w.\`status\` = 'live'
           AND p.\`guild_id\` IN (w.\`guild_a\`, w.\`guild_b\`)
         ORDER BY w.\`id\` DESC LIMIT 1`,
        [entry.openid],
      );
      if (!rows[0] || Number(rows[0].starter) !== 1) continue;
      if (entry.name) {
        await this.q(
          `UPDATE ${this.t('guild_war_players')} SET \`display_name\` = ?
           WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
          [entry.name.slice(0, 255), Number(rows[0].warId), entry.openid],
        );
      }
      const result = await this.addGuildWarScore(
        Number(rows[0].warId), entry.openid, points * WAR_CHAT_POINTS, 'chat', '群发言',
      );
      if (result.ok) touched += result.points;
    }
    return touched;
  }

/** /公会 捐献 时同步转战功（1 积分 = 2 战功，单场每人上限 1000）。 */
export async function addGuildWarDonation(this: Database, 
    guildId: number,
    openid: string,
    donated: number,
  ): Promise<{ points: number; lane: GuildWarLane; ended: boolean }> {
    const war = await this.getActiveGuildWar(guildId);
    if (!war || war.status !== 'live') return { points: 0, lane: 'center', ended: false };
    const result = await this.addGuildWarScore(
      war.id, openid, Math.max(0, Math.trunc(donated)) * WAR_DONATE_RATE, 'donate', `捐献 ${donated}`,
    );
    return { points: result.points, lane: result.lane, ended: result.ended };
  }

/** 今日军令进度：签到 / 发言 / 捐献三条，领取状态同一天只算一次。 */
export async function getGuildWarDaily(this: Database, 
    warId: number,
    openid: string,
    checkinDone: boolean,
  ): Promise<{ starter: boolean; tasks: GuildWarMission[] }> {
    const player = await this.getGuildWarPlayer(warId, openid);
    const [chatRows, donateRows, missionRows] = await Promise.all([
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'chat' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
      this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'donate' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
      this.q<RowDataPacket[]>(
        `SELECT \`note\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'mission' AND DATE(\`created_at\`) = CURDATE()`,
        [warId, openid],
      ),
    ]);
    const chat = Number(chatRows[0]?.n ?? 0);
    const donate = Math.floor(Number(donateRows[0]?.n ?? 0) / WAR_DONATE_RATE);
    const claimed = new Set(missionRows.map((row) => String(row.note)));
    const tasks: GuildWarMission[] = GUILD_WAR_MISSIONS.map((def) => {
      const progress = def.code === 'checkin' ? (checkinDone ? 1 : 0)
        : def.code === 'chat' ? chat : donate;
      return {
        code: def.code,
        name: def.name,
        desc: def.desc,
        progress: Math.min(progress, def.target),
        target: def.target,
        reward: def.reward,
        done: progress >= def.target,
        claimed: claimed.has(def.code),
      };
    });
    return { starter: Boolean(player?.isStarter), tasks };
  }

/** 领取军令战功：达成才给，领过不再给。 */
export async function claimGuildWarMission(this: Database, 
    warId: number,
    openid: string,
    code: string,
    checkinDone: boolean,
  ): Promise<{ ok: boolean; message: string; reward: number }> {
    const daily = await this.getGuildWarDaily(warId, openid, checkinDone);
    const task = daily.tasks.find((item) => item.code === code);
    if (!task) return { ok: false, message: '没有这条军令', reward: 0 };
    if (task.claimed) return { ok: false, message: '今天这条军令已经领过了', reward: 0 };
    if (!task.done) {
      return { ok: false, message: `还没完成：${task.progress}/${task.target}`, reward: 0 };
    }
    const result = await this.addGuildWarScore(warId, openid, task.reward, 'mission', code);
    if (!result.ok) return { ok: false, message: result.message, reward: 0 };
    return {
      ok: true,
      message: `军令「${task.name}」完成，战功 +${task.reward}${result.ended ? '，三路战旗已定，战事提前结束' : ''}`,
      reward: task.reward,
    };
  }


