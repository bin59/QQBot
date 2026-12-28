import type { RowDataPacket } from 'mysql2/promise';

import { CHALLENGE_SIGNUP_HOURS, LIVE_HOURS, READY_TIMEOUT_HOURS, type GuildWarLane, type GuildWarStatus } from '../../guildwar';
import { GuildWarRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

export async function tickGuildWars(this: Database): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    await this.ensureGuildSeason();
    let locked = 0;
    let matched = 0;
    let settled = 0;
    let canceled = 0;

    const expired = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')}
       WHERE \`status\` = 'signup' AND \`signup_until\` IS NOT NULL AND \`signup_until\` <= NOW(3)`,
    );
    for (const row of expired) {
      const war = await this.getGuildWar(Number(row.id));
      if (!war) continue;
      const aCount = await this.countWarStarters(war.id, war.guildA);
      const bCount = war.guildB ? await this.countWarStarters(war.id, war.guildB) : 0;

      if (war.guildB) {
        // 约战：双方都得出人，否则取消
        if (aCount > 0 && bCount > 0) {
          await this.startGuildWarLive(war.id);
          matched += 1;
        } else {
          await this.cancelGuildWar(war.id, aCount > 0 || bCount > 0 ? '约战有一方没人报名，取消' : '约战双方都没报名，取消');
          canceled += 1;
        }
        continue;
      }
      if (aCount === 0) {
        await this.cancelGuildWar(war.id, '报名截止时没人报名，自动取消');
        canceled += 1;
        continue;
      }
      await this.refreshGuildWarPower(war.id);
      await this.q(
        `UPDATE ${this.t('guild_wars')} SET \`status\` = 'ready', \`starts_at\` = NOW(3) WHERE \`id\` = ?`,
        [war.id],
      );
      await this.addGuildWarEvent(war.id, war.guildA, '', 'match', 0, '报名截止，等待匹配对手');
      locked += 1;
    }

    // 等待匹配的战事：战力接近的两两配对；落单超过宽限期算轮空
    const readyRows = await this.q<RowDataPacket[]>(
      `SELECT ${this.warColumns()} FROM ${this.warFrom()}
       WHERE w.\`status\` = 'ready' AND w.\`guild_b\` IS NULL
       ORDER BY w.\`a_power\` ASC, w.\`id\` ASC`,
    );
    const ready = readyRows.map((row) => this.normalizeGuildWar(row));
    const used = new Set<number>();
    for (let i = 0; i < ready.length; i += 1) {
      const a = ready[i]!;
      if (used.has(a.id)) continue;
      let best: GuildWarRow | null = null;
      let bestGap = Number.POSITIVE_INFINITY;
      for (let j = 0; j < ready.length; j += 1) {
        const b = ready[j]!;
        if (i === j || used.has(b.id) || b.guildA === a.guildA) continue;
        const gap = Math.abs(a.aPower - b.aPower);
        if (gap < bestGap) { best = b; bestGap = gap; }
      }
      if (best) {
        await this.startGuildWarMatch(a, best);
        used.add(a.id);
        used.add(best.id);
        matched += 1;
        continue;
      }
      const lockedAt = new Date(a.startsAt.replace(' ', 'T')).getTime();
      if (lockedAt && Date.now() - lockedAt >= READY_TIMEOUT_HOURS * 3600_000) {
        await this.settleGuildWar(a.id, true);
        settled += 1;
      }
    }

    const dueRows = await this.q<RowDataPacket[]>(
      `SELECT \`id\` FROM ${this.t('guild_wars')} WHERE \`status\` = 'live' AND \`ends_at\` <= NOW(3)`,
    );
    for (const row of dueRows) {
      const result = await this.settleGuildWar(Number(row.id));
      if (result?.status === 'settled') settled += 1;
    }
    return { locked, matched, settled, canceled };
  }

export async function countWarStarters(this: Database, warId: number, guildId: number): Promise<number> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COUNT(*) AS \`n\` FROM ${this.t('guild_war_players')}
       WHERE \`war_id\` = ? AND \`guild_id\` = ? AND \`is_starter\` = 1`,
      [warId, guildId],
    );
    return Number(rows[0]?.n ?? 0);
  }

export async function startGuildWarLive(this: Database, warId: number): Promise<void> {
    await this.refreshGuildWarPower(warId);
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'live', \`starts_at\` = NOW(3),
         \`ends_at\` = DATE_ADD(NOW(3), INTERVAL ? HOUR), \`signup_until\` = NULL
       WHERE \`id\` = ?`,
      [LIVE_HOURS, warId],
    );
    const war = await this.getGuildWar(warId);
    await this.addGuildWarEvent(warId, 0, '', 'match', 0,
      `对战开始：${war?.aName || '?'} vs ${war?.bName || '?'}，${LIVE_HOURS} 小时内分胜负`);
  }

/** 把 B 的报名表并进 A，A 变成正式对战，B 标记已并入。 */
export async function startGuildWarMatch(this: Database, a: GuildWarRow, b: GuildWarRow): Promise<void> {
    const players = this.t('guild_war_players');
    await this.q(
      `INSERT INTO ${players}
       (\`war_id\`, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`score\`, \`is_starter\`, \`signed_at\`)
       SELECT ?, \`guild_id\`, \`user_openid\`, \`display_name\`, \`lane\`, \`power\`, \`score\`, \`is_starter\`, \`signed_at\`
       FROM ${players} WHERE \`war_id\` = ?
       ON DUPLICATE KEY UPDATE \`display_name\` = VALUES(\`display_name\`), \`score\` = VALUES(\`score\`)`,
      [a.id, b.id],
    );
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET
         \`guild_b\` = ?, \`status\` = 'live', \`b_power\` = ?,
         \`starts_at\` = NOW(3), \`ends_at\` = DATE_ADD(NOW(3), INTERVAL ? HOUR), \`signup_until\` = NULL
       WHERE \`id\` = ?`,
      [b.guildA, b.aPower, LIVE_HOURS, a.id],
    );
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'merged',
         \`note\` = CONCAT('并入 #', ?), \`settled_at\` = NOW(3) WHERE \`id\` = ?`,
      [a.id, b.id],
    );
    await this.refreshGuildWarPower(a.id);
    await this.addGuildWarEvent(a.id, 0, '', 'match', 0,
      `配对成功：${a.aName || '公会 A'} vs ${b.aName || '公会 B'}，战力 ${a.aPower}:${b.aPower}`);
    await this.addGuildWarEvent(b.id, b.guildA, '', 'cancel', 0, `已并入 #${a.id}`);
  }

export async function cancelGuildWar(this: Database, warId: number, note: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`status\` = 'canceled', \`note\` = ?, \`settled_at\` = NOW(3)
       WHERE \`id\` = ?`,
      [note.slice(0, 255), warId],
    );
    await this.addGuildWarEvent(warId, 0, '', 'cancel', 0, note);
  }

/** 立即把报名中的战事推进到匹配（后台按钮 / 测试用）。 */
export async function forceMatchGuildWars(this: Database): Promise<{ locked: number; matched: number; settled: number; canceled: number }> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} SET \`signup_until\` = NOW(3)
       WHERE \`status\` = 'signup' AND (\`guild_b\` IS NULL)`,
    );
    return this.tickGuildWars();
  }

export async function challengeGuildWar(this: Database, 
    guildId: number,
    targetName: string,
  ): Promise<{ ok: boolean; message: string; war?: GuildWarRow }> {
    const target = await this.getGuildByName(targetName);
    if (!target) return { ok: false, message: `没有叫「${targetName}」的公会` };
    if (target.id === guildId) return { ok: false, message: '不能约战自己' };
    return this.openGuildWar(guildId, CHALLENGE_SIGNUP_HOURS, target.id, '约战');
  }

export async function rejectGuildWarChallenge(this: Database, guildId: number): Promise<boolean> {
    const active = await this.getActiveGuildWar(guildId);
    if (!active || active.status !== 'signup' || active.guildB !== guildId) return false;
    await this.cancelGuildWar(active.id, `「${active.bName || '对方'}」拒绝了约战`);
    return true;
  }



