import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

import type { Scene } from '../../types';
import { GameStatsRow, GachaLogRow, GachaStats, GachaMemberStats, FeedRow } from '../types';
import type { Database } from '../../db';

// 由 src/db.ts 按域拆出；通过 Object.assign 挂到 Database.prototype，方法名与签名完全不变。

export async function getGameData(this: Database, userOpenid: string): Promise<GameStatsRow | null> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`user_openid\` AS \`userOpenid\`, \`data_json\` AS \`dataJson\`,
              DATE_FORMAT(\`updated_at\`, '%Y-%m-%d %H:%i:%s') AS \`updatedAt\`
       FROM ${this.t('game_stats')} WHERE \`user_openid\` = ? LIMIT 1`, [userOpenid],
    );
    return (rows[0] as unknown as GameStatsRow) ?? null;
  }

export async function setGameData(this: Database, userOpenid: string, dataJson: string): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('game_stats')} (\`user_openid\`, \`data_json\`) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`data_json\` = VALUES(\`data_json\`)`,
      [userOpenid, dataJson.slice(0, 100000)],
    );
  }

/** 写入一条抽卡流水。 */
export async function insertGachaLog(this: Database, input: Omit<GachaLogRow, 'id' | 'createdAt'>): Promise<void> {
    await this.q(
      `INSERT INTO ${this.t('gacha_logs')}
       (\`user_openid\`, \`name\`, \`scene\`, \`group_openid\`, \`card_id\`, \`card_name\`, \`rarity\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.userOpenid, input.name.slice(0, 100), input.scene, input.groupOpenid,
        input.cardId, input.cardName.slice(0, 100), input.rarity.slice(0, 4)],
    );
  }

/** 抽卡流水，可按用户与稀有度筛选，按时间倒序。 */
export async function getGachaLogs(this: Database, filter: { userOpenid?: string; rarity?: string; limit?: number; offset?: number } = {}): Promise<GachaLogRow[]> {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.userOpenid) {
      where.push('(`user_openid` = ? OR `name` LIKE ?)');
      params.push(filter.userOpenid, `%${filter.userOpenid}%`);
    }
    if (filter.rarity) { where.push('`rarity` = ?'); params.push(filter.rarity.slice(0, 4)); }
    const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(200, Math.floor(filter.limit ?? 50)));
    const offset = Math.max(0, Math.floor(filter.offset ?? 0));
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`user_openid\` AS \`userOpenid\`, \`name\`, \`scene\`,
              \`group_openid\` AS \`groupOpenid\`, \`card_id\` AS \`cardId\`,
              \`card_name\` AS \`cardName\`, \`rarity\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('gacha_logs')}${clause}
       ORDER BY \`id\` DESC LIMIT ${limit} OFFSET ${offset}`,
      params,
    );
    return rows as unknown as GachaLogRow[];
  }

/** 抽卡总览：总量、参与人数、稀有度分布、卡牌拥有情况、欧皇榜。 */
export async function getGachaStats(this: Database): Promise<GachaStats> {
    const [overall, rarityRows, cardRows, topRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`total\`, COUNT(DISTINCT \`user_openid\`) AS \`users\` FROM ${this.t('gacha_logs')}`),
      this.q<RowDataPacket[]>(`SELECT \`rarity\`, COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} GROUP BY \`rarity\``),
      this.q<RowDataPacket[]>(`SELECT \`card_id\` AS \`cardId\`, \`card_name\` AS \`cardName\`, \`rarity\`, COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} GROUP BY \`card_id\`, \`card_name\`, \`rarity\` ORDER BY \`n\` DESC`),
      this.q<RowDataPacket[]>(`SELECT \`user_openid\` AS \`userOpenid\`, \`name\`, COUNT(*) AS \`n\`, SUM(\`rarity\` = 'SSR') AS \`ssr\` FROM ${this.t('gacha_logs')} GROUP BY \`user_openid\`, \`name\` ORDER BY \`ssr\` DESC, \`n\` DESC LIMIT 10`),
    ]);
    const byRarity: Record<string, number> = {};
    for (const row of rarityRows) byRarity[String(row.rarity)] = Number(row.n);
    return {
      total: Number(overall[0]?.total ?? 0),
      users: Number(overall[0]?.users ?? 0),
      byRarity,
      byCard: cardRows.map((row) => ({
        cardId: String(row.cardId), cardName: String(row.cardName), rarity: String(row.rarity), count: Number(row.n),
      })),
      top: topRows.map((row) => ({
        userOpenid: String(row.userOpenid), name: String(row.name), count: Number(row.n), ssr: Number(row.ssr),
      })),
    };
  }

/**
   * 单个群友的图鉴统计：openid 精确匹配或昵称模糊匹配。
   * 后台「按群友检索图鉴」用它算出该群友自己拥有哪些卡。
   */
export async function getGachaMemberStats(this: Database, user: string): Promise<GachaMemberStats> {
    const where = '(`user_openid` = ? OR `name` LIKE ?)';
    const params = [user, `%${user}%`];
    const [overall, rarityRows, cardRows] = await Promise.all([
      this.q<RowDataPacket[]>(`SELECT COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} WHERE ${where}`, params),
      this.q<RowDataPacket[]>(`SELECT \`rarity\`, COUNT(*) AS \`n\` FROM ${this.t('gacha_logs')} WHERE ${where} GROUP BY \`rarity\``, params),
      this.q<RowDataPacket[]>(
        `SELECT \`card_id\` AS \`cardId\`, \`card_name\` AS \`cardName\`, \`rarity\`, COUNT(*) AS \`n\`
         FROM ${this.t('gacha_logs')} WHERE ${where}
         GROUP BY \`card_id\`, \`card_name\`, \`rarity\` ORDER BY \`n\` DESC`,
        params,
      ),
    ]);
    const byRarity: Record<string, number> = {};
    for (const row of rarityRows) byRarity[String(row.rarity)] = Number(row.n);
    return {
      total: Number(overall[0]?.n ?? 0),
      byRarity,
      byCard: cardRows.map((row) => ({
        cardId: String(row.cardId), cardName: String(row.cardName), rarity: String(row.rarity), count: Number(row.n),
      })),
    };
  }

export async function getFeeds(this: Database, limit = 100): Promise<FeedRow[]> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`openid\`, \`url\`, \`keyword\`, \`last_guid\` AS \`lastGuid\`, \`enabled\`,
              DATE_FORMAT(\`created_at\`, '%Y-%m-%d %H:%i:%s') AS \`createdAt\`
       FROM ${this.t('feeds')} WHERE \`enabled\` = 1 ORDER BY \`id\` LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`,
    );
    return rows as unknown as FeedRow[];
  }

export async function addFeed(this: Database, scene: Scene, openid: string, url: string, keyword: string): Promise<FeedRow> {
    const result = await this.q<ResultSetHeader>(
      `INSERT INTO ${this.t('feeds')} (\`scene\`, \`openid\`, \`url\`, \`keyword\`) VALUES (?, ?, ?, ?)`,
      [scene, openid, url, keyword],
    );
    return { id: Number(result.insertId), scene, openid, url, keyword, lastGuid: '', enabled: true, createdAt: '' };
  }

export async function updateFeedGuid(this: Database, id: number, lastGuid: string): Promise<void> {
    await this.q(`UPDATE ${this.t('feeds')} SET \`last_guid\` = ? WHERE \`id\` = ?`, [lastGuid, id]);
  }

export async function deleteFeed(this: Database, id: number): Promise<number> {
    const result = await this.q<ResultSetHeader>(`DELETE FROM ${this.t('feeds')} WHERE \`id\` = ?`, [id]);
    return result.affectedRows;
  }


