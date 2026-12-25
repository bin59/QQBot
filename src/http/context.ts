import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LocalHttpServer } from '../http';

/** 路由上下文：把请求信息与匹配参数一次性交给处理函数。 */
export interface RouteContext {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  method: string;
  query: URLSearchParams;
  params: Record<string, string>;
  server: LocalHttpServer;
}

export type RouteHandler = (this: LocalHttpServer, ctx: RouteContext) => Promise<void> | void;

export interface Route {
  method: string;            // 'GET' | 'POST' | 'DELETE' | '*'
  pattern: string;           // 精确路径 / ':id' 参数 / '/prefix*' 前缀
  auth: 'public' | 'token';  // 免鉴权静态资源 vs 需要 X-Local-Token 的接口
  queryToken?: boolean;      // 允许 ?token=（仅媒体查看/下载链接）
  handler: RouteHandler;
  regex?: RegExp;
}

/** 编译路由模式：支持 :param 段与 * 前缀通配，编译结果缓存在 route.regex。 */
export function compileRoute(route: Route): RegExp | null {
  if (route.regex) return route.regex;
  if (route.pattern.includes(':') || route.pattern.includes('*')) {
    const escaped = route.pattern.split('/').map((seg) => {
      if (seg.startsWith(':')) return '([^/]+)';
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '.*');
    }).join('/');
    route.regex = new RegExp('^' + escaped + '$');
    return route.regex;
  }
  return null;
}

/** 匹配方法与路径，返回命名/位置参数；不匹配返回 null。 */
export function matchRoute(route: Route, method: string, pathname: string): Record<string, string> | null {
  if (route.method !== '*' && route.method !== method) return null;
  const regex = compileRoute(route);
  if (!regex) return route.pattern === pathname ? {} : null;
  const m = regex.exec(pathname);
  if (!m) return null;
  const params: Record<string, string> = {};
  const names = [...route.pattern.matchAll(/:([A-Za-z_][A-Za-z0-9_]*)/g)].map((x) => x[1]!);
  for (let i = 0; i < names.length; i += 1) params[names[i]!] = m[i + 1] ?? '';
  return params;
}
