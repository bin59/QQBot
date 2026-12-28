import type { RowDataPacket } from 'mysql2/promise';

import { normalizeQueryTime, escapeLike, MessageQuery, Paged, MessageRow, MessageConversationRow, mentionIds, replaceMentions, EventRow } from '../types';
import type { Database } from '../../db';

export async function mentionNameMap(this: Database, texts: Array<string | null | undefined>): Promise<Map<string, string>> {
    const ids = new Set<string>();
    for (const text of texts) for (const id of mentionIds(String(text ?? ''))) ids.add(id);
    if (ids.size === 0) return new Map();
    const list = [...ids].slice(0, 500);
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`openid\`, \`name\` FROM ${this.t('members')} WHERE \`openid\` IN (${list.map(() => '?').join(',')})`,
      list,
    );
    const map = new Map<string, string>();
    for (const row of rows) map.set(String(row.openid), String(row.name ?? ''));
    return map;
  }

/** 消息内容里的 <@OpenID> 换成昵称后再交给界面。 */
export async function decorateMessageMentions(this: Database, rows: MessageRow[]): Promise<MessageRow[]> {
    if (rows.length === 0) return rows;
    const names = await this.mentionNameMap(rows.map((row) => row.content));
    if (names.size === 0) return rows;
    for (const row of rows) row.content = replaceMentions(String(row.content ?? ''), names);
    return rows;
  }

/** 事件摘要同理。 */
export async function decorateEventMentions(this: Database, rows: EventRow[]): Promise<EventRow[]> {
    if (rows.length === 0) return rows;
    const names = await this.mentionNameMap(rows.map((row) => row.summary));
    if (names.size === 0) return rows;
    for (const row of rows) row.summary = replaceMentions(String(row.summary ?? ''), names);
    return rows;
  }

/** 消息检索：场景 / 用户 / 关键词（内容、昵称、OpenID）/ 时间范围 / 分页。 */
export async function queryMessages(this: Database, query: MessageQuery = {}): Promise<Paged<MessageRow>> {
    const limit = Math.max(1, Math.min(500, Math.floor(query.limit ?? 100)));
    const offset = Math.max(0, Math.floor(query.offset ?? 0));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (query.scene === 'group' || query.scene === 'c2c') {
      where.push('`scene` = ?');
      params.push(query.scene);
    }
    if (query.userOpenid) {
      where.push('`user_openid` = ?');
      params.push(String(query.userOpenid).slice(0, 255));
    }
    // 按群分页（消息记录页每个群一张卡）：只查这个群的消息
    if (query.groupOpenid) {
      where.push('`group_openid` = ?');
      params.push(String(query.groupOpenid).slice(0, 255));
    }
    // 服务器转发卡（eventType=SERVER_RELAY）/ 群聊卡排除服务器转发（excludeEventType=SERVER_RELAY）
    const eventType = String(query.eventType ?? '').trim();
    if (eventType) {
      where.push('`event_type` = ?');
      params.push(eventType.slice(0, 64));
    }
    const excludeEventType = String(query.excludeEventType ?? '').trim();
    if (excludeEventType) {
      where.push('`event_type` <> ?');
      params.push(excludeEventType.slice(0, 64));
    }
    const keyword = String(query.keyword ?? '').trim();
    if (keyword) {
      const like = `%${escapeLike(keyword)}%`;
      where.push('(`content` LIKE ? OR `author_name` LIKE ? OR `user_openid` LIKE ? OR `id` LIKE ?)');
      params.push(like, like, like, like);
    }
    const from = normalizeQueryTime(query.from, false);
    if (from) {
      where.push('`received_at` >= ?');
      params.push(from);
    }
    const to = normalizeQueryTime(query.to, true);
    if (to) {
      where.push('`received_at` <= ?');
      params.push(to);
    }
    // 增量拉取：只要 since（含）之后的新消息；气泡轮询用，避免每次拉 20 条全量
    const since = normalizeQueryTime(query.since, false);
    if (since) {
      where.push('`received_at` >= ?');
      params.push(since);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const countKey = `messages:count:${clause}:${JSON.stringify(params)}`;
    const runCount = async (): Promise<number> => {
      const totals = await this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\` FROM ${this.t('messages')} ${clause}`,
        params,
      );
      return Number(totals[0]?.n ?? 0);
    };
    // 翻页时才需要先知道总数；第一页先取数据，不满一页就说明到头了，省掉一次 COUNT(*)
    let total: number | null = offset > 0 ? await this.cachedNumber(countKey, 8000, runCount) : null;
    const rows = await this.q<RowDataPacket[]>(
      `SELECT \`id\`, \`scene\`, \`event_type\` AS \`eventType\`, \`group_openid\` AS \`groupOpenid\`,
              \`user_openid\` AS \`userOpenid\`, \`author_name\` AS \`authorName\`, \`content\`,
              COALESCE(\`attachments\`, '') AS \`attachments\`, COALESCE(\`ark_data\`, '') AS \`arkData\`,
              \`event_time\` AS \`eventTime\`,
              SUBSTRING(DATE_FORMAT(\`received_at\`, '%Y-%m-%d %H:%i:%s.%f'), 1, 23) AS \`receivedAt\`
       FROM ${this.t('messages')} ${clause}
       ORDER BY \`received_at\` DESC, \`id\` DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    if (total === null) {
      total = rows.length < limit ? offset + rows.length : await this.cachedNumber(countKey, 8000, runCount);
    }
    return { total, rows: await this.decorateMessageMentions(rows as unknown as MessageRow[]) };
  }

export async function getMessages(this: Database, limit: number): Promise<MessageRow[]> {
    return (await this.queryMessages({ limit })).rows;
  }

/**
 * 消息记录页的会话列表：**所有存在的群和私聊都列出来**（哪怕一条消息都没有），
 * 还有服务器转发卡（有 SERVER_RELAY 消息才出现）。每张卡片各自分页，所以这里同时给出每个会话的消息条数与最近时间。
 *
 * - 群：群目录（getGroups：成员表 / 群表 / 发送目标）+ 消息里出现过但目录里没有的群，一并列出；
 * - 私聊：消息里出现过的 c2c 会话 + 成员表里聊过私聊的人（c2c_name 非空）；
 * - 服务器：event_type = 'SERVER_RELAY'，单独一张卡。
 * 排序：有最近消息的在前（按最近时间倒序），没消息的排后面（按标题）。
 */
export async function listMessageConversations(
  this: Database,
  opts: { scene?: string } = {},
): Promise<MessageConversationRow[]> {
    const wantScene = opts.scene === 'group' || opts.scene === 'c2c' ? opts.scene : '';
    // 会话统计要扫整张 messages 表做 GROUP BY；10 秒内重复打开 / 刷新直接复用
    return this.cachedValue(`conversations:${wantScene}`, 10_000, async () => {
    const out: MessageConversationRow[] = [];

    if (wantScene !== 'c2c') {
      // 群聊：每个群的消息条数 / 最近一条时间（服务器转发不算群聊消息）
      const stats = await this.q<RowDataPacket[]>(
        `SELECT \`group_openid\` AS \`id\`, COUNT(*) AS \`n\`,
                DATE_FORMAT(MAX(\`received_at\`), '%Y-%m-%d %H:%i:%s') AS \`lastAt\`
         FROM ${this.t('messages')}
         WHERE \`scene\` = 'group' AND \`event_type\` <> 'SERVER_RELAY' AND \`group_openid\` <> ''
         GROUP BY \`group_openid\``,
      );
      const statMap = new Map<string, { n: number; lastAt: string }>();
      for (const row of stats) {
        const id = String(row.id ?? '').trim();
        if (id) statMap.set(id, { n: Number(row.n ?? 0), lastAt: String(row.lastAt ?? '') });
      }
      const seen = new Set<string>();
      const groups = typeof this.getGroups === 'function' ? await this.getGroups() : [];
      for (const group of groups) {
        const id = String(group.groupOpenid ?? '').trim();
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const st = statMap.get(id);
        out.push({
          key: 'g:' + id,
          scene: 'group',
          openid: id,
          title: String(group.name ?? '').trim() || ('群 ' + id.slice(-6)),
          total: st?.n ?? 0,
          lastAt: st?.lastAt ?? '',
        });
      }
      // 只在消息里出现过、群目录里没有的群也列出来（「所有存在的群都要显示」）
      for (const [id, st] of statMap) {
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ key: 'g:' + id, scene: 'group', openid: id, title: '群 ' + id.slice(-6), total: st.n, lastAt: st.lastAt });
      }
      // 服务器转发卡：有这类消息才显示
      const server = await this.q<RowDataPacket[]>(
        `SELECT COUNT(*) AS \`n\`, DATE_FORMAT(MAX(\`received_at\`), '%Y-%m-%d %H:%i:%s') AS \`lastAt\`
         FROM ${this.t('messages')} WHERE \`event_type\` = 'SERVER_RELAY'`,
      );
      const serverCount = Number(server[0]?.n ?? 0);
      if (serverCount > 0) {
        out.push({
          key: '__server__',
          scene: 'server',
          openid: '',
          title: '服务器消息',
          total: serverCount,
          lastAt: String(server[0]?.lastAt ?? ''),
        });
      }
    }

    if (wantScene !== 'group') {
      // 私聊：消息里出现过的 + 成员表里聊过私聊的人（c2c_name 非空）
      const stats = await this.q<RowDataPacket[]>(
        `SELECT \`user_openid\` AS \`id\`, COUNT(*) AS \`n\`,
                DATE_FORMAT(MAX(\`received_at\`), '%Y-%m-%d %H:%i:%s') AS \`lastAt\`
         FROM ${this.t('messages')}
         WHERE \`scene\` = 'c2c' AND \`user_openid\` <> '' AND \`event_type\` <> 'SERVER_RELAY'
         GROUP BY \`user_openid\``,
      );
      const statMap = new Map<string, { n: number; lastAt: string }>();
      for (const row of stats) {
        const id = String(row.id ?? '').trim();
        if (id) statMap.set(id, { n: Number(row.n ?? 0), lastAt: String(row.lastAt ?? '') });
      }
      const names = await this.q<RowDataPacket[]>(
        `SELECT \`openid\` AS \`id\`, COALESCE(NULLIF(\`c2c_name\`, ''), NULLIF(\`name\`, ''), '') AS \`title\`
         FROM ${this.t('members')} WHERE \`c2c_name\` <> ''`,
      );
      const nameMap = new Map<string, string>();
      for (const row of names) {
        const id = String(row.id ?? '').trim();
        if (id) nameMap.set(id, String(row.title ?? '').trim());
      }
      const seen = new Set<string>();
      for (const [id, st] of statMap) {
        seen.add(id);
        out.push({
          key: 'u:' + id,
          scene: 'c2c',
          openid: id,
          title: nameMap.get(id) || ('私聊 ' + id.slice(-6)),
          total: st.n,
          lastAt: st.lastAt,
        });
      }
      for (const [id, name] of nameMap) {
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ key: 'u:' + id, scene: 'c2c', openid: id, title: name || ('私聊 ' + id.slice(-6)), total: 0, lastAt: '' });
      }
    }

    // 有最近消息的在前（按时间倒序）；都没消息的排后面，按标题
    out.sort((a, b) => {
      if (a.lastAt && b.lastAt) return a.lastAt < b.lastAt ? 1 : (a.lastAt > b.lastAt ? -1 : 0);
      if (a.lastAt) return -1;
      if (b.lastAt) return 1;
      return a.title.localeCompare(b.title, 'zh-Hans-CN');
    });
    return out;
    });
  }

/** 消息附件保留策略设置键与默认值：超期消息只清 attachments / ark_data，正文永远保留。 */


