import type { Config } from './config';
import { asObj } from './types';

export interface AccountConfig {
  label: string;
  config: Config;
}

/**
 * 多账号：QQBOT_ACCOUNTS 是 JSON 数组，每项 { label, appId, clientSecret, allowedGroups?, adminUsers? }。
 * 未配置时沿用 .env 的单账号；数组第一项占用管理后台端口，其余账号关闭 HTTP 服务。
 */
export function loadAccounts(base: Config, env: NodeJS.ProcessEnv = process.env): AccountConfig[] {
  const raw = env.QQBOT_ACCOUNTS?.trim();
  if (!raw) return [{ label: 'default', config: base }];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('QQBOT_ACCOUNTS 不是合法 JSON');
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('QQBOT_ACCOUNTS 必须是非空数组');
  }

  return parsed.map((rawItem: unknown, index: number) => {
    const item = asObj(rawItem);
    if (!item.appId || !item.clientSecret) {
      throw new Error(`QQBOT_ACCOUNTS[${index}] 缺少 appId 或 clientSecret`);
    }
    const config: Config = {
      ...base,
      appId: String(item.appId),
      clientSecret: String(item.clientSecret),
      gatewayUrl: item.gatewayUrl ? String(item.gatewayUrl) : base.gatewayUrl,
      allowedGroups: Array.isArray(item.allowedGroups)
        ? new Set(item.allowedGroups.map(String))
        : new Set(base.allowedGroups),
      adminUsers: Array.isArray(item.adminUsers)
        ? new Set(item.adminUsers.map(String))
        : new Set(base.adminUsers),
      http: index === 0 ? base.http : { ...base.http, enabled: false },
      webhook: index === 0 ? base.webhook : { ...base.webhook, enabled: false },
    };
    return { label: String(item.label ?? `account-${index + 1}`), config };
  });
}

/** 日志里只显示账号标签与脱敏 AppID，不泄露密钥。 */
export function maskAccount(label: string, config: Config): string {
  const id = config.appId === 'DRY_RUN_APP_ID' ? '(未配置)' : `${config.appId.slice(0, 4)}***`;
  return `${label}:${id}`;
}
