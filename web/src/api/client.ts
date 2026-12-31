/**
 * 本地后台 API 客户端：统一带 Token、401 弹登录遮罩、错误透出接口原话。
 * 独立实现（不再桥接旧 core.js 的 window.api）。
 */
import { session, showAlert, uiConfirm, uiPrompt } from '@/stores/session';

export interface ApiOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export async function api<T = any>(urlPath: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (session.token) headers['X-Local-Token'] = session.token;
  if (options.headers) Object.assign(headers, options.headers);
  let res: Response;
  try {
    res = await fetch(urlPath, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined
        : (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)),
    });
  } catch (error) {
    throw new Error('无法连接本地服务：' + (error instanceof Error ? error.message : String(error)));
  }
  if (res.status === 401) {
    session.loginVisible = true;
    throw new Error('需要访问 Token');
  }
  let data: any;
  try { data = await res.json(); } catch {
    throw new Error('返回内容不是合法 JSON');
  }
  if (!res.ok || data.ok === false) {
    const failure = new Error(data.error || `HTTP ${res.status}`) as Error & { data?: unknown };
    failure.data = data; // 把接口原话（debug）一起带出去
    throw failure;
  }
  return data as T;
}

export { showAlert, uiConfirm, uiPrompt };

/** 旧模板里个别动态 HTML 拼接仍需转义（Vue 模板外）。 */
export { esc } from '@/utils/format';
