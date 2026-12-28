import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Logger } from '../logger';
import type { QQBot } from '../bot';
import { normalizeCommandName, parseCommandAliases } from '../db';
import type { RuntimeSettings } from '../settings';
import type { Scene } from '../types';

/** 接口响应压缩阈值：小响应压了反而更慢（gzip 头 + CPU）。 */
const JSON_GZIP_MIN_BYTES = 1024;

function json(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data);
  const req = (res as ServerResponse & { __req?: IncomingMessage }).__req;
  const wantsGzip = Boolean(req) && body.length >= JSON_GZIP_MIN_BYTES
    && /\bgzip\b/i.test(String(req?.headers['accept-encoding'] ?? ''));
  if (wantsGzip) {
    const gz = zlib.gzipSync(body, { level: 6 });
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Encoding': 'gzip',
      'Vary': 'Accept-Encoding',
      'Content-Length': String(gz.length),
    });
    res.end(gz);
    return;
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

/** 后台批量踢出：二次确认文字 + 单次请求上限（官方接口每批 20 人，自动分批）。 */
const KICK_CONFIRM_TEXT = '确认踢出';
const MAX_KICK_PER_RUN = 200;

function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString();
      // base64 媒体（5MB 原文件约 6.7MB 字符）要留够余量
      if (raw.length > 12 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function mask(value: string): string {
  if (!value || value === 'DRY_RUN_APP_ID') return '(未配置)';
  return value.length <= 8 ? '***' : `${value.slice(0, 4)}***${value.slice(-4)}`;
}

function clampLimit(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(max, Math.floor(parsed))) : fallback;
}

/** 群友档案「显示全部」：limit=all 返回 0（db.getMembers 不加 LIMIT），数字则放宽到 100000。 */
function memberLimit(value: string | null, fallback: number): number {
  if (value?.trim().toLowerCase() === 'all') return 0;
  return clampLimit(value, fallback, 100000);
}

function clampOffset(value: string | null): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** 官方群信息里群名可能叫这几个键之一，都试一遍，拿不到就是空串。 */
function extractGroupName(info: unknown): string {
  if (!info || typeof info !== 'object') return '';
  const row = info as Record<string, unknown>;
  for (const key of ['group_name', 'groupName', 'name', 'group_finger_memo', 'group_memo']) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 255);
  }
  return '';
}

function parseTags(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/** 公会战军令里的签到：群里 / 私聊任一场景今天签过就算。 */
async function guildWarCheckin(db: { getCheckin: (key: string) => Promise<{ last: string | null } | null> }, openid: string): Promise<boolean> {
  const today = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  const stamp = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  for (const scene of ['group', 'c2c']) {
    const row = await db.getCheckin(`${scene}:${openid}`).catch(() => null);
    if (row?.last === stamp) return true;
  }
  return false;
}

/** 网页后台自定义命令参数校验。命令名不许跟已有命令（含别名）重复。 */
const CUSTOM_NAME_RE = /^[\w\u4e00-\u9fa5-]+$/u;

/** 检查一个命令名是否合法（主命令名与别名共用）。 */
function customNameError(name: string): string | null {
  if (!name) return '命令名不能为空';
  if (name.length < 2 || name.length > 32) return '命令名要 2~32 个字符';
  if (!CUSTOM_NAME_RE.test(name)) return '命令名只能用中英文、数字、下划线、短横线';
  return null;
}

function parseCustomCommandInput(body: Record<string, unknown>, takenNames: string[]):
  | { ok: true; value: { name: string; aliases: string[]; reply: string; scope: 'all' | 'group'; groupOpenid: string } }
  | { ok: false; error: string } {
  const name = normalizeCommandName(body.name);
  const reply = String(body.reply ?? '');
  const nameError = customNameError(name);
  if (nameError) return { ok: false, error: nameError };
  if (takenNames.some((item) => item.toLowerCase() === name)) {
    return { ok: false, error: `/${name} 已经被已有命令占用，换一个名字` };
  }
  const aliases = parseCommandAliases(body.aliases).filter((alias) => alias !== name);
  if (aliases.length > 12) return { ok: false, error: '一条命令最多 12 个别名' };
  for (const alias of aliases) {
    const error = customNameError(alias);
    if (error) return { ok: false, error: `别名 /${alias} 不合法：${error}` };
    if (takenNames.some((item) => item.toLowerCase() === alias)) {
      return { ok: false, error: `别名 /${alias} 已经被已有命令占用，换一个` };
    }
  }
  if (!reply.trim()) return { ok: false, error: '回复内容不能为空' };
  if (reply.length > 4000) return { ok: false, error: '回复内容不能超过 4000 字' };
  const scope = body.scope === 'group' ? 'group' : 'all';
  const groupOpenid = scope === 'group' ? String(body.groupOpenid ?? '').trim() : '';
  if (scope === 'group' && !groupOpenid) return { ok: false, error: '本群命令需要填群 OpenID（群里 @机器人 发 /id）' };
  return { ok: true, value: { name, aliases, reply, scope, groupOpenid } };
}

/**
 * 别名也要避开其它自定义命令的主命令名和别名（数据库唯一键只管主命令名）。
 * excludeId 用于编辑时跳过自己。
 */
async function customCommandConflict(
  bot: QQBot, name: string, aliases: string[], excludeId = 0,
): Promise<string | null> {
  const triggers = [name, ...aliases];
  const rows = await bot.db.getCustomCommandList(500);
  for (const row of rows) {
    if (row.id === excludeId) continue;
    const taken = [row.name, ...(row.aliases ?? [])];
    const hit = triggers.find((item) => taken.includes(item));
    if (hit) return `/${hit} 已被自定义命令 /${row.name} 使用`;
  }
  return null;
}

/** MySQL 唯一键冲突翻译成人话。 */
function isDuplicateEntry(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === 'ER_DUP_ENTRY' || code === 'ER_DUP_KEY';
}

function daysUntil(target: string): number | null {
  const timestamp = new Date(`${target}T00:00:00+08:00`).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Math.ceil((timestamp - Date.now()) / 86_400_000);
}
export {
  json, readJson, mask, clampLimit, memberLimit, clampOffset, csvCell,
  extractGroupName, parseTags, guildWarCheckin, customNameError,
  parseCustomCommandInput, customCommandConflict, isDuplicateEntry, daysUntil,
  KICK_CONFIRM_TEXT, MAX_KICK_PER_RUN,
};
