import assert from 'node:assert/strict';
import test from 'node:test';
import { matchRoute, type Route } from '../src/http/context';

const handler = (): void => {};
const route = (method: string, pattern: string): Route => ({ method, pattern, auth: 'token', handler });

test('路由表：精确路径、:id 参数与前缀通配', () => {
  assert.deepEqual(matchRoute(route('GET', '/api/overview'), 'GET', '/api/overview'), {});
  assert.equal(matchRoute(route('GET', '/api/overview'), 'POST', '/api/overview'), null);
  assert.equal(matchRoute(route('GET', '/api/overview'), 'GET', '/api/overview/extra'), null);

  const detail = matchRoute(route('GET', '/api/greeting/:id'), 'GET', '/api/greeting/42');
  assert.deepEqual(detail, { id: '42' });
  assert.equal(matchRoute(route('GET', '/api/greeting/:id'), 'GET', '/api/greeting/'), null);

  assert.deepEqual(matchRoute(route('*', '/api/soup*'), 'POST', '/api/soup/block'), {});
  assert.deepEqual(matchRoute(route('*', '/api/soup*'), 'GET', '/api/soup'), {});
  // 与原先 url.pathname.startsWith('/api/soup') 语义一致
  assert.deepEqual(matchRoute(route('*', '/api/soup*'), 'GET', '/api/soupother'), {});
  assert.deepEqual(matchRoute(route('GET', '/js/*.js'), 'GET', '/js/core.js'), {});
  assert.equal(matchRoute(route('GET', '/js/*.js'), 'GET', '/js/core.css'), null);
});
