import assert from 'node:assert/strict';
import test from 'node:test';
import { clearMediaBaseCache, getMediaBase, setMediaBase, MEDIA_BASE_CACHE_MS } from '../src/features/greeting';

function settingsDb(initial: string) {
  const map = new Map<string, string>();
  if (initial) map.set('media_base', initial);
  let reads = 0;
  let saves = 0;
  const db: any = {
    async getSetting(key: string) {
      reads += 1;
      return map.has(key) ? { value: map.get(key)!, updatedAt: '' } : null;
    },
    async saveSetting(key: string, value: string) {
      saves += 1;
      map.set(key, value);
      return '';
    },
  };
  return { db, map, stats: () => ({ reads, saves }) };
}

test('getMediaBase：5 秒内复用内存缓存，不再每个请求都查 bot_settings', async () => {
  const { db, stats } = settingsDb('https://bot.example.com/');
  clearMediaBaseCache();
  assert.equal(await getMediaBase(db), 'https://bot.example.com', '末尾斜杠去掉');
  assert.equal(await getMediaBase(db), 'https://bot.example.com');
  assert.equal(await getMediaBase(db), 'https://bot.example.com');
  assert.equal(stats().reads, 1, '三次读取只查库一次');

  // 缓存按 db 实例隔离：换一个库对象要重新读
  const other = settingsDb('https://other.example.com');
  assert.equal(await getMediaBase(other.db), 'https://other.example.com');
  assert.equal(stats().reads, 1);
  assert.equal(other.stats().reads, 1);
});

test('getMediaBase：setMediaBase 写入后缓存立即失效，下一次读到新值', async () => {
  const { db, stats } = settingsDb('https://old.example.com');
  clearMediaBaseCache();
  assert.equal(await getMediaBase(db), 'https://old.example.com');
  assert.equal(await setMediaBase(db, 'https://new.example.com/'), 'https://new.example.com');
  assert.equal(await getMediaBase(db), 'https://new.example.com');
  assert.equal(stats().reads, 2, '失效后重新读库一次');
  assert.equal(stats().saves, 1);

  // 清空缓存也立即失效
  await setMediaBase(db, 'https://third.example.com');
  clearMediaBaseCache(db);
  assert.equal(await getMediaBase(db), 'https://third.example.com');
  assert.equal(stats().reads, 3);
});

test('getMediaBase：未配置时缓存空串，5 秒后过期自动重读', async () => {
  const { db, map, stats } = settingsDb('');
  clearMediaBaseCache();
  const realNow = Date.now;
  let now = 1_700_000_000_000;
  Date.now = () => now;
  try {
    assert.equal(await getMediaBase(db), '');
    assert.equal(await getMediaBase(db), '', '空值也缓存');
    assert.equal(stats().reads, 1);

    // 5 秒内即使库里被其它路径改了，仍用缓存
    map.set('media_base', 'https://late.example.com');
    now += MEDIA_BASE_CACHE_MS - 1;
    assert.equal(await getMediaBase(db), '');
    assert.equal(stats().reads, 1);

    now += 2;
    assert.equal(await getMediaBase(db), 'https://late.example.com', '过期后重新读库');
    assert.equal(stats().reads, 2);
  } finally {
    Date.now = realNow;
    clearMediaBaseCache();
  }
});
