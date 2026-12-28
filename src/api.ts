import { createHash } from 'node:crypto';
import type { Config } from './config';
import type { Logger } from './logger';
import type { TokenManager } from './token';
import type { GatewayInfo, OutgoingMessage, SendResult } from './types';
import { toMysqlDate } from './timeutil';

/** 官方「获取群成员列表」的一行（GET /v2/groups/{group_openid}/members）。 */
export interface OfficialGroupMember {
  openid: string;
  /** 用户昵称（官方字段 username） */
  name: string;
  /** 群身份：0 成员 / 1 管理员 / 2 群主（官方 member_role：member / admin / owner） */
  role: 0 | 1 | 2;
  /** 入群时间（东八区 'YYYY-MM-DD HH:mm:ss'；官方没给就是空串） */
  joinedAt: string;
  /** 统一标识 union_openid（有就给） */
  unionOpenid: string;
  /** 是不是机器人成员 */
  bot: boolean;
}

/** RFC3339 时间 → 东八区 MySQL DATETIME 字符串；不是合法时间就返回空串。 */
export function rfc3339ToLocal(value: string): string {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const ms = Date.parse(text);
  if (!Number.isFinite(ms)) return '';
  return toMysqlDate(ms);
}

/** 官方素材管理（POST /v2/media-images/prepare 返回） */
export interface MediaImagePrepareResult {
  upload_id: string;
  presigned_url: string;
  expires_in: number;
}

/** 官方素材管理（POST /v2/media-images/complete 返回） */
export interface MediaImageCompleteResult {
  image_id: string;
  url: string;
  ttl: number;
  preview_url: string;
}

/** 官方素材管理（GET /v2/media-images 返回） */
export interface MediaImageListResult {
  images: Array<{
    image_id: string;
    url: string;
    file_name: string;
    preview_url: string;
    created_at: number;
    expires_at: number;
  }>;
  next_cursor: string;
  total: number;
}

export interface FileUploadResult {
  file_uuid?: string;
  file_info?: string;
  ttl?: number;
  id?: string;
  raw_url?: string;
  err_code?: number;
  message?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code?: number,
    public readonly traceId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** 官方 OpenAPI v2 客户端。鉴权头格式：Authorization: QQBot <access_token> */
export class QQApi {
  private readonly logger: Logger;

  constructor(
    private readonly config: Config,
    private readonly tokens: TokenManager,
    logger: Logger,
  ) {
    this.logger = logger.child('api');
  }

  async getGateway(): Promise<GatewayInfo> {
    return this.request<GatewayInfo>('GET', '/gateway');
  }

  async getGatewayBot(): Promise<GatewayInfo> {
    return this.request<GatewayInfo>('GET', '/gateway/bot');
  }

  sendGroupMessage(groupOpenid: string, message: OutgoingMessage): Promise<SendResult> {
    return this.request<SendResult>('POST', `/v2/groups/${encodeURIComponent(groupOpenid)}/messages`, message);
  }

  sendC2CMessage(userOpenid: string, message: OutgoingMessage): Promise<SendResult> {
    return this.request<SendResult>('POST', `/v2/users/${encodeURIComponent(userOpenid)}/messages`, message);
  }

  recallGroupMessage(groupOpenid: string, messageId: string): Promise<SendResult> {
    return this.request<SendResult>(
      'DELETE',
      `/v2/groups/${encodeURIComponent(groupOpenid)}/messages/${encodeURIComponent(messageId)}`,
    );
  }

  recallC2CMessage(userOpenid: string, messageId: string): Promise<SendResult> {
    return this.request<SendResult>(
      'DELETE',
      `/v2/users/${encodeURIComponent(userOpenid)}/messages/${encodeURIComponent(messageId)}`,
    );
  }

  /** 通过公网 URL 上传图片/文件，返回 file_info，再用 msg_type=7 发送。 */
  uploadGroupFileByUrl(
    groupOpenid: string,
    url: string,
    fileType = 1,
    srvSendMsg = false,
  ): Promise<FileUploadResult> {
    return this.request('POST', `/v2/groups/${encodeURIComponent(groupOpenid)}/files`, {
      file_type: fileType,
      url,
      srv_send_msg: srvSendMsg,
    });
  }

  uploadC2CFileByUrl(
    userOpenid: string,
    url: string,
    fileType = 1,
    srvSendMsg = false,
  ): Promise<FileUploadResult> {
    return this.request('POST', `/v2/users/${encodeURIComponent(userOpenid)}/files`, {
      file_type: fileType,
      url,
      srv_send_msg: srvSendMsg,
    });
  }

  /** 通过 base64 上传本地图片（≤5MB），无需公网图床。fileData 为纯 base64，不含 data: 前缀。 */
  uploadGroupFileByData(
    groupOpenid: string,
    fileData: string,
    fileName: string,
    fileType = 1,
    srvSendMsg = false,
  ): Promise<FileUploadResult> {
    return this.request('POST', `/v2/groups/${encodeURIComponent(groupOpenid)}/files`, {
      file_type: fileType,
      file_name: fileName,
      file_data: fileData,
      srv_send_msg: srvSendMsg,
    });
  }

  uploadC2CFileByData(
    userOpenid: string,
    fileData: string,
    fileName: string,
    fileType = 1,
    srvSendMsg = false,
  ): Promise<FileUploadResult> {
    return this.request('POST', `/v2/users/${encodeURIComponent(userOpenid)}/files`, {
      file_type: fileType,
      file_name: fileName,
      file_data: fileData,
      srv_send_msg: srvSendMsg,
    });
  }

  // ---------- 官方群管理接口（机器人需为群管理员） ----------

  getGroupInfo(groupOpenid: string): Promise<Record<string, unknown>> {
    return this.request('GET', `/v2/groups/${encodeURIComponent(groupOpenid)}/info`);
  }

  getGroupBotState(groupOpenid: string): Promise<Record<string, unknown>> {
    return this.request('GET', `/v2/groups/${encodeURIComponent(groupOpenid)}/bot_state`);
  }

  /** 20261211：查询群公告列表，公告与入群须知合并，支持游标分页；需白名单机器人（11253）。 */
  getGroupAnnounces(groupOpenid: string, cursor?: string, limit = 10): Promise<Record<string, unknown>> {
    const params = new URLSearchParams({ limit: String(Math.min(Math.max(limit, 1), 50)) });
    if (cursor) params.set('cursor', cursor);
    return this.request('GET', `/v2/groups/${encodeURIComponent(groupOpenid)}/announces?${params}`);
  }

  /** 20261116：获取用户基本信息（昵称、头像、是否接收主动推送），需好友关系（40184001）。 */
  getUserInfo(userOpenid: string): Promise<Record<string, unknown>> {
    return this.request('GET', `/v2/users/${encodeURIComponent(userOpenid)}/info`);
  }

  getGroupMuteSetting(groupOpenid: string): Promise<Record<string, unknown>> {
    return this.request('GET', `/v2/groups/${encodeURIComponent(groupOpenid)}/restrict_chat_setting`);
  }

  /** 单次最多 20 人；mute_expire_at 用 RFC3339，op=del 时可传空串。 */
  setGroupMemberMute(
    groupOpenid: string,
    members: Array<{ op: 'add' | 'update' | 'del'; member_openid: string; mute_expire_at?: string }>,
  ): Promise<Record<string, unknown>> {
    return this.request('POST', `/v2/groups/${encodeURIComponent(groupOpenid)}/restrict_chat_setting`, {
      members: members.slice(0, 20),
    });
  }

  getGroupJoinRequests(groupOpenid: string, cursor?: string, limit = 20): Promise<Record<string, unknown>> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return this.request('GET', `/v2/groups/${encodeURIComponent(groupOpenid)}/join_request_list?${params}`);
  }

  approveGroupJoinRequest(
    groupOpenid: string,
    memberOpenid: string,
    body: { op: 'approve' | 'decline'; join_request_id?: string; reject_reason?: string; add_to_member_blacklist?: boolean },
  ): Promise<Record<string, unknown>> {
    return this.request(
      'POST',
      `/v2/groups/${encodeURIComponent(groupOpenid)}/approval_join_request/${encodeURIComponent(memberOpenid)}`,
      body,
    );
  }

  /**
   * 官方「获取群成员列表」（GET /v2/groups/{group_openid}/members）：游标分页，每次最多 30 条。
   * 这是 QQ 开放平台的**内邀（白名单）能力**：应用没开通时平台回 40012010 / 11253「应用无接口访问权限」。
   */
  getGroupMembers(groupOpenid: string, cursor?: string): Promise<Record<string, unknown>> {
    const query = `cursor=${encodeURIComponent(cursor ?? '')}`;
    return this.request('GET', `/v2/groups/${encodeURIComponent(groupOpenid)}/members?${query}`);
  }

  /**
   * 拉全量群成员（官方分页，每页最多 30 条，最多 maxPages 页）。机器人、后台「同步群成员」、
   * 进群欢迎都用这一份，省得每处各写一遍翻页逻辑。
   * 官方字段：member_openid / username / member_role(member|admin|owner) / bot / joined_at(RFC3339) / union_openid。
   */
  async listGroupMembers(
    groupOpenid: string,
    maxPages = 40,
  ): Promise<OfficialGroupMember[]> {
    const collected: OfficialGroupMember[] = [];
    let cursor = '';
    for (let page = 0; page < maxPages; page += 1) {
      const data = await this.getGroupMembers(groupOpenid, cursor);
      const raw = data as Record<string, unknown>;
      const list: Record<string, unknown>[] = Array.isArray(raw.members)
        ? raw.members
        : Array.isArray(raw.list) ? raw.list : [];
      for (const item of list) {
        const openid = String(item.member_openid ?? item.openid ?? '');
        if (!openid) continue;
        const roleText = String(item.member_role ?? '').toLowerCase();
        collected.push({
          openid,
          name: String(item.username ?? item.nickname ?? ''),
          role: roleText === 'owner' ? 2 : roleText === 'admin' ? 1 : 0,
          joinedAt: rfc3339ToLocal(String(item.joined_at ?? '')),
          unionOpenid: String(item.union_openid ?? ''),
          bot: item.bot === true,
        });
      }
      cursor = String(raw.next_cursor ?? '');
      if (!cursor || list.length === 0) break;
    }
    return collected;
  }

  /** 部分能力需要官方内邀白名单；没开通时会返回 11253。 */
  removeGroupMember(groupOpenid: string, memberOpenid: string): Promise<Record<string, unknown>> {
    return this.request(
      'DELETE',
      `/v2/groups/${encodeURIComponent(groupOpenid)}/members/${encodeURIComponent(memberOpenid)}`,
    );
  }

  /**
   * 群成员批量移除（20260903 新接口）：POST /v2/groups/{group_openid}/batch_remove_members
   * 官方限制：单次最多 20 个 openid、30 QPM；需机器人有「移除群成员」权限（否则 40103011/40103012/11253）。
   * 成功响应 remove_members_result === 'success'。
   */
  batchRemoveGroupMembers(groupOpenid: string, memberOpenids: string[]): Promise<Record<string, unknown>> {
    return this.request(
      'POST',
      `/v2/groups/${encodeURIComponent(groupOpenid)}/batch_remove_members`,
      { member_openids: memberOpenids.slice(0, 20) },
    );
  }

  /** 官方素材管理：申请上传（POST /v2/media-images/prepare） */
  prepareMediaImage(input: { file_name: string; file_size: number; content_type: string; md5: string; sha1: string }): Promise<MediaImagePrepareResult> {
    return this.request('POST', '/v2/media-images/prepare', input);
  }

  /** 官方素材管理：用预签名 URL PUT 直传图片二进制，返回 COS ETag（即文件 MD5） */
  async putMediaImage(presignedUrl: string, buffer: Buffer, contentType: string): Promise<string> {
    const response = await fetch(presignedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(this.config.requestTimeoutMs),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new ApiError(`预签名上传失败 code=${response.status}${text ? `: ${text.slice(0, 160)}` : ''}`, response.status);
    }
    return String(response.headers.get('etag') ?? '').replace(/^"|"$/g, '').trim();
  }

  /** 官方素材管理：完成上传（POST /v2/media-images/complete） */
  completeMediaImage(uploadId: string, md5: string): Promise<MediaImageCompleteResult> {
    return this.request('POST', '/v2/media-images/complete', { upload_id: uploadId, md5 });
  }

  /** 官方素材管理：查询有效图片（GET /v2/media-images） */
  listMediaImages(cursor = ''): Promise<MediaImageListResult> {
    return this.request('GET', `/v2/media-images${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
  }

  /** 官方素材管理：删除图片释放配额（DELETE /v2/media-images/{image_id}/delete） */
  deleteMediaImage(imageId: string): Promise<Record<string, unknown>> {
    return this.request('DELETE', `/v2/media-images/${encodeURIComponent(imageId)}/delete`);
  }

  /** 官方素材管理一站式上传：prepare → PUT → complete，返回 qqbot-media:// 引用。 */
  async uploadMediaImage(fileName: string, contentType: string, buffer: Buffer): Promise<MediaImageCompleteResult> {
    const md5 = createHash('md5').update(buffer).digest('hex');
    const sha1 = createHash('sha1').update(buffer).digest('hex');
    const prepared = await this.prepareMediaImage({
      file_name: fileName, file_size: buffer.length, content_type: contentType, md5, sha1,
    });
    const etag = await this.putMediaImage(prepared.presigned_url, buffer, contentType);
    return this.completeMediaImage(prepared.upload_id, etag || md5);
  }

  private async request<T>(method: string, endpoint: string, body?: unknown): Promise<T> {
    const token = await this.tokens.get();
    const response = await fetch(`${this.config.apiBase}${endpoint}`, {
      method,
      headers: {
        Authorization: `QQBot ${token}`,
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.config.requestTimeoutMs),
    });

    const text = await response.text();
    let data: Record<string, unknown> = {};
    if (text) {
      try {
        data = JSON.parse(text) as Record<string, unknown>;
      } catch {
        throw new ApiError(`OpenAPI 返回非 JSON 内容: ${text.slice(0, 160)}`, response.status);
      }
    }

    if (!response.ok || (data.err_code !== undefined && data.err_code !== 0)) {
      const code = Number(data.err_code ?? response.status) || response.status;
      const traceId = (typeof data.trace_id === 'string' ? data.trace_id : undefined) ?? response.headers.get('x-tps-trace-id') ?? undefined;
      // 官方有时把原因放在 message / msg 里，日志带上才能查（以前只有裸 code）
      const detail = String(data.message ?? data.msg ?? data.error ?? '');
      this.logger.warn('OpenAPI 调用失败', { endpoint, code, traceId, detail });
      throw new ApiError(`OpenAPI 调用失败 code=${code}${detail ? `: ${detail}` : ''}`, code, traceId);
    }
    return data as T;
  }
}
