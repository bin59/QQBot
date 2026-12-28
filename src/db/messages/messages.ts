import type { RowDataPacket } from 'mysql2/promise';

import type { MessageContext } from '../../types';
import type { Database } from '../../db';

// ---- 消息 / 群友 / 命令统计 ----
export async function insertMessage(this: Database, ctx: MessageContext): Promise<void> {
    const text = (value: unknown, max: number): string => String(value ?? '').slice(0, max);
    // 附件（图片 / 视频 / 语音 / 文件）存成 JSON：官方事件里的 attachments 字段，含 url / content_type / filename 等
    const attachments = (ctx.attachments ?? [])
      .map((item) => ({
        url: String(item.url ?? '').slice(0, 1000),
        contentType: String(item.content_type ?? '').slice(0, 100),
        filename: String(item.filename ?? '').slice(0, 255),
        size: Number(item.size ?? 0) || 0,
        width: Number(item.width ?? 0) || 0,
        height: Number(item.height ?? 0) || 0,
        voiceWav: String(item.voice_wav_url ?? '').slice(0, 1000),
        asr: String(item.asr_refer_text ?? '').slice(0, 500),
      }))
      .filter((item) => item.url || item.filename || item.voiceWav || item.asr);
    const attachmentsJson = attachments.length ? JSON.stringify(attachments).slice(0, 60000) : '';
    // 结构化卡片（小程序 / 分享卡片）：存官方 ark_data（含 fields.jump_url / preview 等）
    const arkJson = ctx.arkData ? JSON.stringify(ctx.arkData).slice(0, 60000) : '';
    // 所有字段先转字符串再截断：网关字段偶尔是数字/null，直接绑定会整条写入失败。
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`, \`attachments\`, \`ark_data\`, \`event_time\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`content\`=VALUES(\`content\`), \`author_name\`=VALUES(\`author_name\`),
         \`attachments\`=VALUES(\`attachments\`), \`ark_data\`=VALUES(\`ark_data\`)`,
      [
        text(ctx.dedupeKey || `${ctx.scene}:${ctx.msgId ?? ctx.eventId ?? Date.now()}`, 255),
        text(ctx.scene, 10),
        text(ctx.payload?.t, 64),
        ctx.scene === 'group' ? text(ctx.targetOpenid, 255) : '',
        text(ctx.userOpenid, 255),
        text(ctx.authorName, 255),
        text(ctx.content, 4000),
        attachmentsJson,
        arkJson,
        text(ctx.timestamp, 64),
      ],
    );
  }

/**
   * 服务器转发消息入库（群服互通：机器人把服务器事件/聊天转发到群里的那条）：
   * `event_type = 'SERVER_RELAY'`，消息记录里单独归成「服务器」卡片；
   * `author_name` 记服务器名，`group_openid` 记它被转发去的群。
   */
export async function insertServerMessage(this: Database, input: {
    serverId: string;
    serverName: string;
    groupOpenid: string;
    content: string;
  }): Promise<void> {
    const id = `SERVER_RELAY:${String(input.serverId ?? 'srv').slice(0, 40)}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`.slice(0, 255);
    await this.q(
      `INSERT INTO ${this.t('messages')}
       (\`id\`, \`scene\`, \`event_type\`, \`group_openid\`, \`user_openid\`, \`author_name\`, \`content\`)
       VALUES (?, 'group', 'SERVER_RELAY', ?, '', ?, ?)`,
      [
        id,
        String(input.groupOpenid ?? '').slice(0, 255),
        String(input.serverName || '服务器').slice(0, 255),
        String(input.content ?? '').slice(0, 4000),
      ],
    );
  }

/** 读一条消息的 attachments JSON（消息附件本地缓存回写用）。 */
export async function getMessageAttachments(this: Database, messageId: string): Promise<string> {
    const rows = await this.q<RowDataPacket[]>(
      `SELECT COALESCE(\`attachments\`, '') AS \`attachments\` FROM ${this.t('messages')} WHERE \`id\` = ? LIMIT 1`,
      [String(messageId ?? '').slice(0, 255)],
    );
    return String(rows[0]?.attachments ?? '');
  }

/** 回写 attachments JSON：附件下载到本地后，把 local 路径记回原附件里。 */
export async function updateMessageAttachments(this: Database, messageId: string, json: string): Promise<void> {
    await this.q(
      `UPDATE ${this.t('messages')} SET \`attachments\` = ? WHERE \`id\` = ?`,
      [String(json ?? '').slice(0, 60000), String(messageId ?? '').slice(0, 255)],
    );
  }



