import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LocalHttpServer } from '../http';
import type { RouteContext } from './context';
import { GACHA_CARDS } from '../features/games';
import { invalidateCustomCommands } from '../features/customcommands';
import { DEFAULT_MUTE_SECONDS, MAX_MUTE_SECONDS, clampMuteSeconds, describeMuteError, formatDateTime, parseMuteDuration } from '../features/mute';
import { pickConsoleTarget, runConsoleCommand } from '../console';
import { chatCompletion } from '../features/ai';
import { LANES, LANE_TARGET, laneOf, missionByCode, tierOf } from '../guildwar';
import { PAGE_SIZE, fetchQunMembers, parseCookieInput, parseCurl, parseQunText } from '../qun';
import { addQunImportBatch, clearQunImportSession, getQunImportSession } from '../features/qunImportSession';
import { handleActivityApi } from '../features/activityapi';
import { handleScheduleApi } from '../features/scheduleapi';
import { greetingFilePath, greetingSendSource, handleGreetingApi } from '../features/greetingapi';
import { ensureAttachmentLocal, msgMediaFilePath, parseAttachmentsJson, proxyMedia } from '../features/msgmedia';
import { handleServerApi } from '../features/serverapi';
import { handleMcBridgeApi } from '../features/mcbridgeapi';
import { handleFavorApi } from '../features/favorapi';
import { handleFortuneApi } from '../features/fortuneapi';
import { handleFunApi } from '../features/funapi';
import { handleWelcomeApi } from '../features/welcomeapi';
import { avatarCacheFile, avatarExtFromMime, avatarMimeFromBuffer, isValidAvatarUrl, isValidAvatarRef, isLocalAvatarRef, localAvatarFilePath, LOCAL_AVATAR_PREFIX, localAvatarBaseName } from '../features/avatar';
import { compressImage } from '../imagecompress';
import { imageSize } from '../imageSize';
import { decodeBase64 } from '../features/greetingapi/helpers';
import { handleSoupApi } from '../features/soupapi';
import { isOfficialMembersDenied, OFFICIAL_MEMBERS_DENIED_HINT } from '../features/membersync';
import { findKickCandidates, hasKickFilter, normalizeKickCriteria } from '../features/memberkick';
import { imageMime, mediaMime } from '../imageSize';
import { normalizeSuggestPrompt } from '../official';
import { normalizeMcPlatform, normalizeMcUuid } from '../db';
import type { Scene } from '../types';
import type { Logger, LogEntry } from '../logger';
import type { RuntimeSettings } from '../settings';
import type { OutgoingMessage } from '../types';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { imageMime as _imageMime } from '../imageSize';
import {
  json, readJson, mask, clampLimit, memberLimit, clampOffset, csvCell,
  extractGroupName, parseTags, guildWarCheckin, customNameError,
  parseCustomCommandInput, customCommandConflict, isDuplicateEntry, daysUntil,
  KICK_CONFIRM_TEXT, MAX_KICK_PER_RUN,
} from './common';
import { signMediaUrl } from './sign';
// 由 src/http.ts 路由表化拆出；新增接口只需在 http.ts 的 ROUTES 加一行并在此实现处理函数。

export async function getApiMembersSearch(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const q = url.searchParams.get('q')?.trim() ?? '';
        const limit = clampLimit(url.searchParams.get('limit'), 20, 100);
        const offset = Math.max(0, Number(url.searchParams.get('offset') ?? '0') || 0);
        const group = url.searchParams.get('group')?.trim() ?? '';
        const scene = url.searchParams.get('scene') ?? '';
        const status = url.searchParams.get('status') ?? '';
        const filter = { group, scene, status };
        const [members, total] = await Promise.all([
          this.bot.db.searchMemberPicks(q, limit, filter, offset),
          this.bot.db.countMemberPicks(q, filter),
        ]);
        json(res, 200, { ok: true, members, total, offset, hasMore: offset + members.length < total });
        return;
}

export async function postApiMembersSync(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const allGroups = body.allGroups === true;
        const requested = String(body.groupOpenid ?? '').trim();
        let targets: string[] = [];
        if (allGroups) {
          targets = (await this.bot.db.getGroups()).map((item) => item.groupOpenid).slice(0, 20);
        } else {
          const groupOpenid = requested || await this.bot.db.getLatestGroupOpenid();
          if (groupOpenid) targets = [groupOpenid];
        }
        if (targets.length === 0) {
          json(res, 400, { ok: false, error: '找不到群 OpenID：先在群里正常聊一句，或手动传 groupOpenid' });
          return;
        }

        let fetched = 0;
        let added = 0;
        let left = 0;
        const failed: Array<{ groupOpenid: string; error: string }> = [];
        for (const groupOpenid of targets) {
          try {
            // force：后台点了按钮就真拉一次，不走 5 分钟节流
            const result = await this.bot.syncRoster(groupOpenid, true);
            fetched += result.fetched;
            added += result.added;
            left += result.left;
            // 顺手记一下群名，筛选下拉里能显示人话（拿不到不影响同步结果）
            try {
              const name = extractGroupName(await this.bot.api.getGroupInfo(groupOpenid));
              if (name) await this.bot.db.saveGroupName(groupOpenid, name);
            } catch {
              // 群名拿不到就算了，界面用尾号兜底
            }
          } catch (error) {
            failed.push({
              groupOpenid,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
        if (failed.length === targets.length) {
          const denied = failed.every((item) => isOfficialMembersDenied(item.error));
          json(res, 502, {
            ok: false,
            error: denied
              ? `官方接口拉取失败：${failed[0]?.error ?? '未知错误'}。${OFFICIAL_MEMBERS_DENIED_HINT}`
              : `官方接口拉取失败：${failed[0]?.error ?? '未知错误'}`,
            permissionDenied: denied,
            fetched,
            added,
            left,
            failed,
          });
          return;
        }
        json(res, 200, {
          ok: true,
          fetched,
          added,
          left,
          groups: targets.length,
          groupOpenid: targets.length === 1 ? targets[0] : '',
          failed,
        });
        return;
}

export async function postApiMembersKickCandidates(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '先选要踢人的群（groupOpenid）' });
          return;
        }
        try {
          const rawCriteria = body.criteria && typeof body.criteria === 'object' ? body.criteria : body;
          const criteria = normalizeKickCriteria(rawCriteria);
          const result = await findKickCandidates(this.bot.db, this.bot.plan, groupOpenid, criteria);
          const kickPassword = this.bot.settings?.get?.().memberAdmin?.kickPassword ?? '';
          json(res, 200, {
            ok: true,
            groupOpenid,
            ...result,
            filterApplied: hasKickFilter(criteria),
            confirmText: KICK_CONFIRM_TEXT,
            passwordRequired: Boolean(kickPassword),
            officialBatchSize: 20,
            maxPerRun: MAX_KICK_PER_RUN,
          });
        } catch (error) {
          json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
}

export async function postApiMembersKick(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '缺少群 groupOpenid' });
          return;
        }
        const openids = [...new Set((Array.isArray(body.openids) ? body.openids : [])
          .map((id: unknown) => String(id ?? '').trim()).filter(Boolean))];
        if (openids.length === 0) {
          json(res, 400, { ok: false, error: '没有选中任何群友' });
          return;
        }
        if (openids.length > MAX_KICK_PER_RUN) {
          json(res, 400, { ok: false, error: `一次最多踢 ${MAX_KICK_PER_RUN} 人，当前选了 ${openids.length} 人` });
          return;
        }
        if (String(body.confirm ?? '').trim() !== KICK_CONFIRM_TEXT) {
          json(res, 400, { ok: false, error: `需要二次确认：confirm 必须填「${KICK_CONFIRM_TEXT}」` });
          return;
        }
        const kickPassword = String(this.bot.settings?.get?.().memberAdmin?.kickPassword ?? '');
        if (kickPassword && String(body.password ?? '') !== kickPassword) {
          json(res, 403, { ok: false, error: '踢出确认密码不正确（在「群友档案 → 批量踢出」里设置 / 修改）' });
          return;
        }
        try {
          const result = await this.bot.kickGroupMembers(groupOpenid, openids, '后台批量踢出');
          json(res, 200, { ok: true, ...result, requested: openids.length });
        } catch (error) {
          json(res, 502, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        return;
}

export async function postApiMembersRepair(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res } = ctx;
  const body = await readJson(req);
  const allGroups = body.allGroups === true;
  const groupOpenid = String(body.groupOpenid ?? '').trim();
  const targets = allGroups
    ? [...new Set((await this.bot.db.getGroups()).map((item) => item.groupOpenid).filter(Boolean))].slice(0, 20)
    : groupOpenid ? [groupOpenid] : [];
  if (!targets.length) { json(res, 400, { ok: false, error: '先选一个群（groupOpenid），或传 allGroups: true' }); return; }
  if (typeof this.bot.db.repairGroupMemberProfiles !== 'function') {
    json(res, 400, { ok: false, error: '当前数据库不支持档案修复' }); return;
  }
  const results = [];
  for (const group of targets) {
    results.push(await this.bot.db.repairGroupMemberProfiles(group));
  }
  json(res, 200, {
    ok: true,
    results,
    rejoined: results.reduce((sum, item) => sum + item.rejoined, 0),
    qqBackfilled: results.reduce((sum, item) => sum + item.qqBackfilled, 0),
    placeholdersMerged: results.reduce((sum, item) => sum + item.placeholdersMerged, 0),
  });
}

export async function postApiMembersQunPull(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        if (!groupOpenid) {
          json(res, 400, { ok: false, error: '先选一个群（groupOpenid）' });
          return;
        }
        const parsed = parseCookieInput(String(body.cookie ?? ''));
        const curlText = typeof body.curl === 'string' ? body.curl.trim() : '';
        const curlReady = curlText ? Boolean(parseCurl(curlText)) : false;
        if (!curlReady && !parsed.cookie) {
          json(res, 400, { ok: false, error: '先把 qun.qq.com 的 Cookie 贴上（浏览器登录后 F12 → Network → 任一 qun.qq.com 请求 → 复制 Cookie 整行）；也可以直接粘一段 cURL' });
          return;
        }
        if (!curlReady && !parsed.skey) {
          json(res, 400, {
            ok: false,
            error: `Cookie 里没找到 skey${parsed.uin ? `（识别到 uin=${parsed.uin}）` : ''}：要复制整行，别只复制 uin 那一小段`,
          });
          return;
        }
        const groupCode = String(body.groupCode ?? '').trim();
        try {
          const pulled = await fetchQunMembers({
            groupCode: groupCode || (await this.bot.db.getGroups())
              .find((item) => item.groupOpenid === groupOpenid)?.groupCode || '',
            cookie: parsed.cookie,
            pageSize: Number(body.pageSize ?? PAGE_SIZE) || PAGE_SIZE,
            max: Number(body.max ?? 5000) || 5000,
            bkn: body.bkn as string | number | undefined,
            curl: curlText,
          });
          const complete = pulled.members.length >= pulled.total;
          const result = await this.bot.db.importQunMembers({
            groupOpenid,
            groupCode: pulled.groupCode,
            rows: pulled.members,
            dryRun: body.dryRun === true,
          });
          const session = body.dryRun === true
            ? getQunImportSession(groupOpenid)
            : addQunImportBatch(groupOpenid, { uins: result.uins ?? [], openids: result.matchedOpenids ?? [] });
          json(res, 200, {
            ok: true,
            pulled: pulled.total,
            members: pulled.members.length,
            complete,
            uin: parsed.uin,
            groupCode: pulled.groupCode,
            warning: parsed.missing.includes('uin') ? 'Cookie 里没抽到 uin，如果接口报 ec=1000，换个请求重抄一次整行' : '',
            debug: pulled.debug,
            session: { batches: session.batches, uins: typeof session.uins === 'number' ? session.uins : session.uins.length },
            result,
          });
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
            debug: (error as { debug?: string }).debug || '',
          });
        }
        return;
}

export async function postApiMembersQunProbe(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const parsed = parseCookieInput(String(body.cookie ?? ''));
        const curlText = typeof body.curl === 'string' ? body.curl.trim() : '';
        const curlReady = curlText ? Boolean(parseCurl(curlText)) : false;
        if (!curlReady && !parsed.skey) {
          json(res, 400, { ok: false, error: 'Cookie 里没找到 skey，先复制 qun.qq.com 的 Cookie 整行；也可以直接粘一段 cURL' });
          return;
        }
        const groupOpenid = String(body.groupOpenid ?? '').trim();
        const groupCode = String(body.groupCode ?? '').trim() ||
          (groupOpenid ? (await this.bot.db.getGroups()).find((item) => item.groupOpenid === groupOpenid)?.groupCode || '' : '');
        try {
          const pulled = await fetchQunMembers({
            groupCode,
            cookie: parsed.cookie,
            pageSize: PAGE_SIZE,
            max: PAGE_SIZE,
            bkn: body.bkn as string | number | undefined,
            curl: curlText,
          });
          const sample = pulled.members.slice(0, 3).map((member) => ({
            uin: member.uin,
            label: member.card || member.nickname || member.uin,
            role: member.role,
          }));
          json(res, 200, {
            ok: true,
            uin: parsed.uin,
            groupCode: pulled.groupCode,
            total: pulled.total,
            sample,
            debug: pulled.debug,
            hint: pulled.total === 0
              ? '接口说这个群 0 人：要么群号不是这个群，要么当前登录的 QQ 不是群主 / 管理员（普通成员看不到成员列表），要么这个群是新版「QQ 群」用另一套接口'
              : '',
          });
        } catch (error) {
          json(res, 502, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
            debug: (error as { debug?: string }).debug || '',
          });
        }
        return;
}

export async function postApiMembersQunImport(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res } = ctx;
  const body = await readJson(req);
  const groupOpenid = String(body.groupOpenid ?? '').trim();
  if (!groupOpenid) {
    json(res, 400, { ok: false, error: '先选一个群（groupOpenid）' });
    return;
  }
  // 全部「从 Q群 导入」请求完成后再统一对账标记退群（只对本群生效）
  if (body.action === 'reconcile') {
    const session = getQunImportSession(groupOpenid);
    if (typeof this.bot.db.markMissingQunUins !== 'function') {
      json(res, 400, { ok: false, error: '当前数据库不支持名单对账' });
      return;
    }
    const out = await this.bot.db.markMissingQunUins(groupOpenid, session.uins, session.openids);
    if (!out.skipped) clearQunImportSession(groupOpenid);
    json(res, 200, { ok: true, fetched: session.uins.length, batches: session.batches, ...out });
    return;
  }
  const text = String(body.text ?? '');
  const rows = parseQunText(text);
  if (!rows.length) {
    json(res, 400, {
      ok: false,
      error: '没解析出成员：贴 JSON 数组，或每行「QQ号,群名片,昵称,身份,入群时间,最后发言」（Tab 分隔也行）',
    });
    return;
  }
  const result = await this.bot.db.importQunMembers({
    groupOpenid,
    groupCode: String(body.groupCode ?? '').trim(),
    rows,
    dryRun: body.dryRun === true,
  });
  const session = body.dryRun === true
    ? getQunImportSession(groupOpenid)
    : addQunImportBatch(groupOpenid, { uins: result.uins ?? [], openids: result.matchedOpenids ?? [] });
  json(res, 200, { ok: true, parsed: rows.length, session: { batches: session.batches, uins: typeof session.uins === 'number' ? session.uins : session.uins.length }, result });
}


export async function getApiMemberDetail(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const openid = url.searchParams.get('openid')?.trim() ?? '';
        if (!openid) {
          json(res, 400, { ok: false, error: '缺少 openid' });
          return;
        }
        const scene = url.searchParams.get('scene') === 'c2c' ? 'c2c' : 'group';
        // 从某个群的筛选里点进来的，禁言就针对那个群，不要用「最近说话的群」
        const wantedGroup = url.searchParams.get('group')?.trim() ?? '';
        const [detail, mute, lastGroup] = await Promise.all([
          this.bot.db.getMemberDetail(openid, scene),
          this.bot.db.getActiveMuteOf(openid, formatDateTime(Date.now())),
          this.bot.db.getMemberGroup(openid),
        ]);
        json(res, 200, { ok: true, detail, mute, groupOpenid: wantedGroup || lastGroup });
        return;
}

/** 后台群友头像代理：从库里取头像 URL，首次抓取缓存到 public/avatars/，失败回退 404 让前端显示首字母色块。 */
export async function getApiMemberAvatar(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url } = ctx;
  const openid = String(url.searchParams.get('openid') ?? '').trim().slice(0, 255);
  if (!openid) { json(res, 400, { ok: false, error: '缺少 openid' }); return; }
  const avatarUrl = await this.bot.db.getMemberAvatar(openid).catch(() => '');
  if (!isValidAvatarRef(avatarUrl)) { json(res, 404, { ok: false, error: '还没有头像' }); return; }
  const dir = path.join(process.cwd(), 'public', 'avatars');
  if (isLocalAvatarRef(avatarUrl)) {
    const manual = path.join(process.cwd(), 'public', localAvatarFilePath(avatarUrl));
    if (!fs.existsSync(manual)) { json(res, 404, { ok: false, error: '手工头像文件丢了' }); return; }
    await proxyMedia(req, res, { filePath: manual, filename: path.basename(manual) }, 'inline');
    return;
  }
  const probe = avatarCacheFile(avatarUrl);
  // 可能已有不同后缀的同哈希缓存
  const existing = ['png', 'jpg', 'gif', 'webp'].map((ext) => path.join(dir, `${probe.filename.slice(0, -probe.ext.length || undefined)}.${ext}`));
  const hit = [path.join(dir, probe.filename), ...existing].find((file) => fs.existsSync(file));
  if (hit) {
    await proxyMedia(req, res, { filePath: hit, filename: path.basename(hit) }, 'inline');
    return;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(avatarUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!upstream.ok) { json(res, 404, { ok: false, error: '头像下载失败' }); return; }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length === 0 || buf.length > 2 * 1024 * 1024) { json(res, 404, { ok: false, error: '头像大小异常' }); return; }
    const mime = avatarMimeFromBuffer(buf) || avatarCacheFile(avatarUrl, upstream.headers.get('content-type') ?? '').contentType;
    const ext = avatarExtFromMime(mime);
    if (!ext) { json(res, 404, { ok: false, error: '不是支持的图片格式' }); return; }
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${avatarCacheFile(avatarUrl).filename.slice(0, -probe.ext.length || undefined)}.${ext}`);
    try { if (!fs.existsSync(file)) fs.writeFileSync(file, buf); } catch { /* 缓存失败不影响本次返回 */ }
    await proxyMedia(req, res, { filePath: file, filename: path.basename(file), contentType: mime }, 'inline');
  } catch {
    json(res, 404, { ok: false, error: '头像暂时取不到' });
  }
}

/** 管理员刷新某个群友的头像（走官方 GET /v2/users/{openid}/info，需好友关系）。 */
export async function postApiMemberAvatarRefresh(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res } = ctx;
  const body = await readJson(req);
  const openid = String(body.openid ?? '').trim().slice(0, 255);
  if (!openid) { json(res, 400, { ok: false, error: '缺少 openid' }); return; }
  try {
    const info = await this.bot.api.getUserInfo(openid);
    const avatar = String(info?.avatar ?? '');
    if (!isValidAvatarUrl(avatar)) {
      json(res, 400, { ok: false, error: '官方没有返回头像；若报 40184001 需先与机器人成为好友' });
      return;
    }
    await this.bot.db.setMemberAvatar(openid, avatar);
    json(res, 200, { ok: true, avatar, url: signMediaUrl('/api/member/avatar', { openid }, this.bot.config.http.token) });
  } catch (error) {
    json(res, 400, { ok: false, error: `刷新失败：${error instanceof Error ? error.message : String(error)}（40184001 = 无好友关系，可改用「📷 上传头像」）` });
  }
}

/** 手工上传头像：base64 图片 → 校验真实格式 → 压到 200KB → 落盘 public/avatars/manual/ → 写入 bot_members.avatar。 */
export async function postApiMemberAvatarUpload(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res } = ctx;
  const body = await readJson(req);
  const openid = String(body.openid ?? '').trim().slice(0, 255);
  if (!openid) { json(res, 400, { ok: false, error: '缺少 openid' }); return; }
  const decoded = decodeBase64(body.data, 4 * 1024 * 1024);
  if (!decoded) { json(res, 400, { ok: false, error: '图片数据不合法或超过 4MB' }); return; }
  const raw = Buffer.from(decoded.base64, 'base64');
  const mime = avatarMimeFromBuffer(raw);
  if (!mime || !imageSize(raw)) { json(res, 400, { ok: false, error: '只支持 png / jpg / gif / webp 图片' }); return; }
  const packed = await compressImage(raw, { limitBytes: 200 * 1024 });
  const data = packed.buffer;
  const realMime = avatarMimeFromBuffer(data) || mime;
  const ext = avatarExtFromMime(realMime);
  if (!ext) { json(res, 400, { ok: false, error: '压缩后格式异常' }); return; }
  const dir = path.join(process.cwd(), 'public', 'avatars', 'manual');
  fs.mkdirSync(dir, { recursive: true });
  const base = localAvatarBaseName(openid);
  const file = path.join(dir, `${base}.${ext}`);
  // 换新后缀时清掉旧后缀文件
  for (const oldExt of ['png', 'jpg', 'gif', 'webp']) {
    const old = path.join(dir, `${base}.${oldExt}`);
    if (old !== file && fs.existsSync(old)) { try { fs.unlinkSync(old); } catch { /* 忽略 */ } }
  }
  fs.writeFileSync(file, data);
  const ref = `${LOCAL_AVATAR_PREFIX}${base}.${ext}`;
  await this.bot.db.setMemberAvatar(openid, ref);
  json(res, 200, { ok: true, avatar: ref, bytes: data.length, url: signMediaUrl('/api/member/avatar', { openid }, this.bot.config.http.token) });
}

export async function postApiMemberProfile(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const body = await readJson(req);
        const openid = String(body.openid ?? '').trim();
        const scene = body.scene === 'c2c' ? 'c2c' : 'group';
        if (!openid) {
          json(res, 400, { ok: false, error: '缺少 openid' });
          return;
        }
        const tags = Array.isArray(body.tags)
          ? body.tags.map((tag: unknown) => String(tag))
          : typeof body.tags === 'string'
            ? String(body.tags).split(/[,，\s]+/).filter(Boolean)
            : undefined;
        const profile = await this.bot.db.saveMemberProfile(openid, scene, {
          note: body.note === undefined ? undefined : String(body.note),
          tags,
          favorite: body.favorite === true || body.favorite === 1 || body.favorite === '1',
        });
        json(res, 200, { ok: true, profile });
        return;
}

export async function getApiMemberExportcsv(this: LocalHttpServer, ctx: RouteContext): Promise<void> {
  const { req, res, url, method } = ctx;
        const members = await this.bot.db.getMembers(0, 'messages');
        const header = ['群昵称', 'QQ号', 'QQ名字', '场景', '所在群', '群数', '在群数', '已退群数', '状态', '消息数', '总积分', '连续签到', 'MC绑定数', '命令数', '违规数', '首次出现', '最近出现', '备注', '标签', '收藏'];
        const lines = [header.join(',')];
        for (const member of members) {
          lines.push([
            member.groupName, member.qqUin, member.c2cName, member.scene,
            (member.groupList
              ? String(member.groupList).split('|').filter(Boolean)
                .map((item) => (item[0] === '-' ? `${item.slice(1)}（已退）` : item[0] === 'x' ? `${item.slice(1)}（已被踢）` : item.slice(1)))
              : String(member.groupNames || '').split('|').filter(Boolean)
            ).join(' / '),
            member.groupCount ?? 0,
            member.activeGroups ?? 0,
            member.leftGroups ?? 0,
            (member.activeGroups ?? 0) > 0 ? '在群' : (member.groupCount ?? 0) > 0 ? '已退群' : '仅私聊',
            member.messageCount, member.points,
            member.streak, member.bindingCount, member.commandCount, member.violationCount,
            member.firstSeen, member.lastSeen, member.note,
            parseTags(member.tagsJson).join('|'), member.favorite ? '是' : '否',
          ].map(csvCell).join(','));
        }
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="qqbot-members.csv"',
          'Cache-Control': 'no-store',
        });
        res.end(`\uFEFF${lines.join('\r\n')}\r\n`);
        return;
}
