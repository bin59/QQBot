import type { RowDataPacket } from 'mysql2/promise';

import { LANE_TARGET, LANES, WAR_DONATE_CAP, WAR_REWARD, rewardFor, seasonPointsFor, type GuildWarLane, type GuildWarStatus } from '../../guildwar';
import { GuildWarRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

export async function refreshGuildWarPower(this: Database, warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_power\` = (SELECT COALESCE(SUM(p.\`power\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_a\` AND p.\`is_starter\` = 1),
         w.\`b_power\` = (SELECT COALESCE(SUM(p.\`power\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_b\` AND p.\`is_starter\` = 1)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

/**
   * 战功入账（发言 / 捐献 / 军令 / 后台补录共用）。
   * 只算首发；入账后立刻检查三路有没有到 1000 分夺旗，三旗到手提前结算。
   */
export async function addGuildWarScore(this: Database, 
    warId: number,
    openid: string,
    points: number,
    kind: 'chat' | 'donate' | 'mission' | 'manual',
    note = '',
  ): Promise<{ ok: boolean; message: string; points: number; lane: GuildWarLane; flagged: GuildWarLane[]; ended: boolean }> {
    const war = await this.getGuildWar(warId);
    if (!war || war.status !== 'live') {
      return { ok: false, message: '战事不在进行中', points: 0, lane: 'center', flagged: [], ended: false };
    }
    const player = await this.getGuildWarPlayer(warId, openid);
    if (!player) return { ok: false, message: 'TA 不在出战名单里', points: 0, lane: 'center', flagged: [], ended: false };
    if (!player.isStarter) return { ok: false, message: 'TA 在替补席，暂时不计战功', points: 0, lane: player.lane, flagged: [], ended: false };

    let amount = Math.max(0, Math.trunc(points));
    if (amount <= 0) return { ok: false, message: '战功必须是正数', points: 0, lane: player.lane, flagged: [], ended: false };

    if (kind === 'donate') {
      const rows = await this.q<RowDataPacket[]>(
        `SELECT COALESCE(SUM(\`points\`), 0) AS \`n\` FROM ${this.t('guild_war_events')}
         WHERE \`war_id\` = ? AND \`user_openid\` = ? AND \`kind\` = 'donate'`,
        [warId, openid],
      );
      const used = Number(rows[0]?.n ?? 0);
      amount = Math.min(amount, Math.max(0, WAR_DONATE_CAP - used));
      if (amount <= 0) {
        return { ok: false, message: `本场捐献战功已经到上限（${WAR_DONATE_CAP}）`, points: 0, lane: player.lane, flagged: [], ended: false };
      }
    }

    await this.q(
      `UPDATE ${this.t('guild_war_players')} SET \`score\` = \`score\` + ?
       WHERE \`war_id\` = ? AND \`user_openid\` = ?`,
      [amount, warId, openid],
    );
    await this.addGuildWarEvent(warId, player.guildId, openid, kind, amount, note);
    await this.refreshGuildWarScore(warId);
    const captured = await this.captureGuildWarFlags(warId);
    return {
      ok: true,
      message: '已入账',
      points: amount,
      lane: player.lane,
      flagged: captured.captured,
      ended: captured.ended,
    };
  }

/** 把两边的总战功从选手表重算一遍，避免并发 / 补录后对不上。 */
export async function refreshGuildWarScore(this: Database, warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_score\` = (SELECT COALESCE(SUM(p.\`score\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_a\` AND p.\`is_starter\` = 1),
         w.\`b_score\` = (SELECT COALESCE(SUM(p.\`score\`), 0) FROM ${this.t('guild_war_players')} p
                          WHERE p.\`war_id\` = w.\`id\` AND p.\`guild_id\` = w.\`guild_b\` AND p.\`is_starter\` = 1)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

/** 检查三路据点：任一路先到 1000 且高于对手，立即夺旗；三旗到手提前结算。 */
export async function captureGuildWarFlags(this: Database, warId: number): Promise<{ captured: GuildWarLane[]; ended: boolean }> {
    const war = await this.getGuildWar(warId);
    if (!war || war.status !== 'live' || !war.guildB) return { captured: [], ended: false };
    const [scores, flags] = await Promise.all([
      this.getGuildWarLaneScores(warId),
      this.getGuildWarFlags(warId),
    ]);
    const taken = new Set(flags.map((row) => row.lane));
    const captured: GuildWarLane[] = [];

    for (const def of LANES) {
      if (taken.has(def.key)) continue;
      const a = scores.find((row) => row.lane === def.key && row.guildId === war.guildA)?.score ?? 0;
      const b = scores.find((row) => row.lane === def.key && row.guildId === war.guildB)?.score ?? 0;
      let winner = 0;
      if (a >= LANE_TARGET && a > b) winner = war.guildA;
      else if (b >= LANE_TARGET && b > a) winner = war.guildB;
      if (!winner) continue;
      await this.q(
        `INSERT INTO ${this.t('guild_war_flags')} (\`war_id\`, \`lane\`, \`guild_id\`)
         VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE \`guild_id\` = \`guild_id\``,
        [warId, def.key, winner],
      );
      const guildName = winner === war.guildA ? war.aName : war.bName;
      await this.addGuildWarEvent(warId, winner, '', 'flag', 0,
        `${guildName || '公会'}夺下${def.name}（${a}:${b}）`);
      captured.push(def.key);
    }

    if (captured.length === 0) return { captured, ended: false };
    await this.refreshGuildWarFlagCounts(warId);
    const fresh = await this.getGuildWar(warId);
    if (fresh && fresh.aFlags + fresh.bFlags >= LANES.length) {
      await this.settleGuildWar(warId);
      return { captured, ended: true };
    }
    return { captured, ended: false };
  }

export async function refreshGuildWarFlagCounts(this: Database, warId: number): Promise<void> {
    await this.q(
      `UPDATE ${this.t('guild_wars')} w SET
         w.\`a_flags\` = (SELECT COUNT(*) FROM ${this.t('guild_war_flags')} f
                         WHERE f.\`war_id\` = w.\`id\` AND f.\`guild_id\` = w.\`guild_a\`),
         w.\`b_flags\` = (SELECT COUNT(*) FROM ${this.t('guild_war_flags')} f
                         WHERE f.\`war_id\` = w.\`id\` AND f.\`guild_id\` = w.\`guild_b\`)
       WHERE w.\`id\` = ?`,
      [warId],
    );
  }

/**
   * 结算：已夺的旗保留，没夺的按结束时战功高者补旗；旗多者胜，平旗比总战功。
   * bye=true 表示轮空（报名了没对手），按小胜发赛季积分，不发参与奖励。
   */
export async function settleGuildWar(this: Database, warId: number, bye = false): Promise<GuildWarRow | null> {
    const war = await this.getGuildWar(warId);
    if (!war) return null;
    if (war.status === 'settled' || war.status === 'canceled' || war.status === 'merged') return war;
    if (!bye && war.status !== 'live') return war;

    if (!bye && war.guildB) {
      const [scores, flags] = await Promise.all([
        this.getGuildWarLaneScores(warId),
        this.getGuildWarFlags(warId),
      ]);
      const taken = new Set(flags.map((row) => row.lane));
      for (const def of LANES) {
        if (taken.has(def.key)) continue;
        const a = scores.find((row) => row.lane === def.key && row.guildId === war.guildA)?.score ?? 0;
        const b = scores.find((row) => row.lane === def.key && row.guildId === war.guildB)?.score ?? 0;
        if (a === b) continue;
        const winner = a > b ? war.guildA : war.guildB;
        await this.q(
          `INSERT INTO ${this.t('guild_war_flags')} (\`war_id\`, \`lane\`, \`guild_id\`)
           VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE \`guild_id\` = \`guild_id\``,
          [warId, def.key, winner],
        );
        await this.addGuildWarEvent(warId, winner, '', 'flag', 0,
          `时间到，${winner === war.guildA ? war.aName : war.bName || '公会'}以 ${Math.max(a, b)}:${Math.min(a, b)} 拿下${def.name}`);
      }
      await this.refreshGuildWarFlagCounts(warId);
      await this.refreshGuildWarScore(warId);
    }

    const fresh = await this.getGuildWar(warId);
    if (!fresh) return null;
    const scoreA = fresh.aScore;
    const scoreB = fresh.bScore;
    let winner: number | null = 0;
    if (bye) winner = fresh.guildA;
    else if (!fresh.guildB) winner = fresh.guildA;
    else if (fresh.aFlags > fresh.bFlags) winner = fresh.guildA;
    else if (fresh.bFlags > fresh.aFlags) winner = fresh.guildB;
    else if (scoreA > scoreB) winner = fresh.guildA;
    else if (scoreB > scoreA) winner = fresh.guildB;
    else winner = 0;

    const mvpRows = fresh.guildB
      ? await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`openid\`, \`guild_id\` AS \`guildId\`, \`display_name\` AS \`name\`, \`score\`
         FROM ${this.t('guild_war_players')}
         WHERE \`war_id\` = ? AND \`is_starter\` = 1 AND \`score\` > 0
         ORDER BY \`score\` DESC, \`signed_at\` ASC LIMIT 1`,
        [warId],
      )
      : [];
    const mvpOpenid = String(mvpRows[0]?.openid ?? '');
    const mvpName = String(mvpRows[0]?.name ?? '');
    const mvpGuild = Number(mvpRows[0]?.guildId ?? 0);

    const resultText = bye
      ? '轮空（本站没有匹配到对手）'
      : winner === 0
        ? `平局 ${scoreA}:${scoreB}`
        : `${winner === fresh.guildA ? fresh.aName : fresh.bName || '对手'}胜 · 战旗 ${fresh.aFlags}:${fresh.bFlags} · 战功 ${scoreA}:${scoreB}`;

    await this.q(
      `UPDATE ${this.t('guild_wars')} SET
         \`status\` = 'settled', \`winner_id\` = ?, \`mvp_openid\` = ?, \`mvp_name\` = ?,
         \`a_score\` = ?, \`b_score\` = ?, \`settled_at\` = NOW(3),
         \`note\` = COALESCE(NULLIF(?, ''), \`note\`)
       WHERE \`id\` = ?`,
      [winner, mvpOpenid, mvpName, scoreA, scoreB, bye ? '轮空' : '', warId],
    );
    await this.addGuildWarEvent(warId, 0, '', 'settle', 0, resultText);
    if (mvpOpenid) {
      await this.addGuildWarEvent(warId, mvpGuild, mvpOpenid, 'mvp', 0,
        `MVP · ${mvpName || '某位群友'}（${Number(mvpRows[0]?.score ?? 0)} 战功）`);
    }

    if (fresh.guildB) {
      const resultA = bye ? 'bye' : winner === 0 ? 'draw' : winner === fresh.guildA ? 'win' : 'loss';
      const resultB = bye ? 'loss' : winner === 0 ? 'draw' : winner === fresh.guildB ? 'win' : 'loss';
      await this.applyGuildWarStats(fresh.guildA, fresh.seasonId, resultA,
        fresh.aFlags, fresh.bFlags, scoreA, scoreB, mvpGuild === fresh.guildA);
      await this.applyGuildWarStats(fresh.guildB, fresh.seasonId, resultB,
        fresh.bFlags, fresh.aFlags, scoreB, scoreA, mvpGuild === fresh.guildB);
    } else {
      await this.applyGuildWarStats(fresh.guildA, fresh.seasonId, bye ? 'bye' : 'win',
        fresh.aFlags, 0, scoreA, 0, false);
    }

    if (!bye) await this.rewardGuildWar(fresh, winner, mvpOpenid);
    return this.getGuildWar(warId);
  }

/** 赛季战绩累加：胜场 + 积分（含连胜加成），负 / 平清零连胜。 */
export async function applyGuildWarStats(this: Database, 
    guildId: number,
    seasonId: number,
    result: 'win' | 'draw' | 'loss' | 'bye',
    flagsFor: number,
    flagsAgainst: number,
    scoreFor: number,
    scoreAgainst: number,
    mvp: boolean,
  ): Promise<void> {
    const prev = await this.getGuildWarStats(guildId, seasonId);
    const win = result === 'win' || result === 'bye';
    const draw = result === 'draw';
    const points = seasonPointsFor(result, prev.streak);
    const streak = win ? prev.streak + 1 : 0;
    const best = Math.max(prev.bestStreak, streak);
    await this.q(
      `INSERT INTO ${this.t('guild_war_stats')}
       (\`guild_id\`, \`season_id\`, \`played\`, \`wins\`, \`losses\`, \`draws\`, \`points\`,
        \`streak\`, \`best_streak\`, \`flags_for\`, \`flags_against\`, \`score_for\`, \`score_against\`, \`mvp_count\`)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         \`played\` = \`played\` + 1,
         \`wins\` = \`wins\` + VALUES(\`wins\`),
         \`losses\` = \`losses\` + VALUES(\`losses\`),
         \`draws\` = \`draws\` + VALUES(\`draws\`),
         \`points\` = \`points\` + VALUES(\`points\`),
         \`streak\` = VALUES(\`streak\`),
         \`best_streak\` = GREATEST(\`best_streak\`, VALUES(\`best_streak\`)),
         \`flags_for\` = \`flags_for\` + VALUES(\`flags_for\`),
         \`flags_against\` = \`flags_against\` + VALUES(\`flags_against\`),
         \`score_for\` = \`score_for\` + VALUES(\`score_for\`),
         \`score_against\` = \`score_against\` + VALUES(\`score_against\`),
         \`mvp_count\` = \`mvp_count\` + VALUES(\`mvp_count\`)`,
      [guildId, seasonId, win ? 1 : 0, result === 'loss' ? 1 : 0, draw ? 1 : 0,
        points, streak, best, flagsFor, flagsAgainst, scoreFor, scoreAgainst, mvp ? 1 : 0],
    );
  }

/** 结算奖励：胜 120 / 平 80 / 负 50 签到积分，MVP 再 +100。 */
export async function rewardGuildWar(this: Database, war: GuildWarRow, winner: number | null, mvpOpenid: string): Promise<void> {
    const players = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`openid\`, \`guild_id\` AS \`guildId\`, \`display_name\` AS \`name\`
       FROM ${this.t('guild_war_players')} WHERE \`war_id\` = ? AND \`is_starter\` = 1`,
      [war.id],
    );
    let paid = 0;
    for (const row of players) {
      const openid = String(row.openid);
      if (!openid) continue;
      const guildId = Number(row.guildId);
      const result = winner === 0 ? 'draw' : winner === guildId ? 'win' : 'loss';
      const base = rewardFor(result);
      const extra = openid === mvpOpenid ? WAR_REWARD.mvp : 0;
      await this.addCheckinPoints(`group:${openid}`, String(row.name ?? ''), base + extra);
      paid += 1;
    }
    if (paid > 0) {
      await this.addGuildWarEvent(war.id, 0, '', 'reward', 0,
        `已给 ${paid} 位出战成员发放结算奖励${mvpOpenid ? '，MVP 额外 +100' : ''}`);
    }
  }

/**
   * 推进所有战事：报名截止锁阵容 → 自动匹配 → 到期结算。
   * 由 /api 与面板调用时懒执行，另有 5 分钟一次的插件兜底，不依赖定时任务精度。
   */


