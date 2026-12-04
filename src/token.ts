import type { Config } from './config';
import type { Logger } from './logger';

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  code?: number;
  message?: string;
}

export class TokenError extends Error {
  constructor(
    message: string,
    public readonly code?: number,
  ) {
    super(message);
    this.name = 'TokenError';
  }
}

/** 管理 AppAccessToken：缓存、提前刷新、并发请求合并。 */
export class TokenManager {
  private cached?: { token: string; expiresAt: number };
  private pending?: Promise<string>;
  private readonly logger: Logger;

  constructor(
    private readonly config: Config,
    logger: Logger,
  ) {
    this.logger = logger.child('token');
  }

  async get(force = false): Promise<string> {
    if (!force && this.cached && Date.now() < this.cached.expiresAt - 60_000) {
      return this.cached.token;
    }
    if (this.pending) return this.pending;
    this.pending = this.refresh().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  invalidate(): void {
    this.cached = undefined;
  }

  private async refresh(): Promise<string> {
    const response = await fetch(`${this.config.apiBase}/app/getAppAccessToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appId: this.config.appId, clientSecret: this.config.clientSecret }),
      signal: AbortSignal.timeout(this.config.requestTimeoutMs),
    });

    const data = (await response.json()) as TokenResponse;
    if (!response.ok || (data.code !== undefined && data.code !== 0) || !data.access_token) {
      throw new TokenError(`获取 access_token 失败 (code=${data.code ?? response.status})`, data.code ?? response.status);
    }

    const ttl = Number(data.expires_in ?? 7200);
    this.cached = {
      token: data.access_token,
      expiresAt: Date.now() + (Number.isFinite(ttl) ? ttl : 7200) * 1000,
    };
    this.logger.info('access_token 已刷新', { expiresInSeconds: ttl });
    return this.cached.token;
  }
}
