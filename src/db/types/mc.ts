export type McPlatform = 'java' | 'bedrock';

export interface McBindingRow {
  id: number;
  qqOpenid: string;
  platform: McPlatform;
  playerName: string;
  uuid: string;
  boundBy: string;
  note: string;
  boundAt: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}

export interface McPlayerRow {
  platform: McPlatform;
  playerName: string;
  uuid: string;
  /** 最近一次登录上报的 IP（插件 PLAYER_JOIN 携带） */
  lastIp: string;
  /** 最近一次登录所在服务器 id */
  lastServer: string;
  /** 绑定的 QQ OpenID（未绑定为空） */
  qqOpenid: string;
  loginCount: number;
  firstSeen: string;
  lastSeen: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}

/** 插件上报的玩家登录信息（名字/UUID/IP/所在服务器）。 */
export interface McPlayerLoginInfo {
  name: string;
  uuid?: string;
  ip?: string;
  serverId?: string;
}

export interface McQuotaRow {
  qqOpenid: string;
  javaLimit: number;
  bedrockLimit: number;
  note: string;
  updatedAt: string;
  /** 群友昵称：只在后台展示用，OpenID 不外显 */
  memberName?: string;
}

export interface McBindResult {
  ok: boolean;
  message: string;
  binding?: McBindingRow;
}


/** 把用户写法归一化为 java / bedrock。 */
export function normalizeMcPlatform(value: string): McPlatform | null {
  const text = value.trim().toLowerCase();
  if (text === 'java' || text === 'je' || text === 'java版') return 'java';
  if (text === 'bedrock' || text === 'be' || text === '基岩' || text === '基岩版') return 'bedrock';
  return null;
}

/** 校验 UUID 写法：允许标准 8-4-4-4-12，也允许基岩 XUID 等纯数字/短标识。 */
export function normalizeMcUuid(value: string | undefined): string {
  const text = (value ?? '').trim();
  if (!text) return '';
  return /^[0-9a-fA-F-]{32,36}$/.test(text) || /^\d{6,20}$/.test(text) ? text.slice(0, 64) : '';
}
