import assert from 'node:assert/strict';
import test from 'node:test';
import { Logger } from '../src/logger';
import { pickGreeting, resolveMediaUrl } from '../src/features/greeting';
import { handleGreetingApi } from '../src/features/greetingapi';
import {
  OFFICIAL_MATERIAL_MAX_BYTES, isOfficialMaterialUrl, normalizeOfficialMaterialFile,
  officialExpiresAt, officialMaterialMarkdown, parseOfficialMaterialList,
} from '../src/materials';

const logger = new Logger('error');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const URL1 = 'qqbot-media://image/v1/6awbXUyjS27ckbHEMVNHr_ot0jW19fqAAAA';
const URL2 = 'qqbot-media://image/v1/another_token_1234567890';

function stub() {
  const rows: any[] = [];
  const calls: string[] = [];
  const db: any = {
    getSetting: async () => null,
    saveSetting: async () => 'x',
    addGreetingImage: async (input: any) => {
      const row = { id: rows.length + 1, enabled: 1, useCount: 0, lastUsedAt: '', createdAt: '2026-12-28 19:00:00', ...input };
      rows.push(row);
      return row;
    },
    getGreetingImageByPath: async (p: string) => rows.find((r) => r.path === p) ?? null,
    deleteGreetingImage: async (id: number) => {
      const idx = rows.findIndex((r) => r.id === id);
      return idx < 0 ? null : rows.splice(idx, 1)[0];
    },
    listGreetingImages: async () => rows,
    greetingImageStats: async () => ({ total: rows.length, enabled: rows.length, morning: 0, night: 0, both: rows.length, used: 0 }),
    pickGreetingImage: async () => rows.find((r) => r.enabled) ?? null,
  };
  const api: any = {
    prepareMediaImage: async (input: any) => {
      calls.push('prepare:' + input.file_name);
      return { upload_id: 'upload_1', presigned_url: 'https://cos.example.com/put', expires_in: 3600 };
    },
    putMediaImage: async (presignedUrl: string, buffer: Buffer, contentType: string) => {
      calls.push('put:' + presignedUrl + ':' + contentType + ':' + buffer.length);
      return '5b41362bc82b7f14d3e56c694c52e5de';
    },
    completeMediaImage: async (uploadId: string, md5: string) => {
      calls.push('complete:' + uploadId + ':' + md5);
      return { image_id: '102083127_abc', url: URL1, ttl: 7776000, preview_url: 'https://cos.example.com/preview' };
    },
    listMediaImages: async () => ({
      images: [
        { image_id: 'id1', url: URL1, file_name: 'kline.png', preview_url: 'https://cos.example.com/p1', created_at: 1792051409, expires_at: 1792656210 },
        { image_id: 'id2', url: URL2, file_name: 'banner.webp', preview_url: 'https://cos.example.com/p2', created_at: 1792051410, expires_at: 1792656210 },
      ],
      next_cursor: '',
      total: 2,
    }),
    deleteMediaImage: async (imageId: string) => { calls.push('delete:' + imageId); return {}; },
  };
  const bot: any = { api };
  return { db, bot, calls, rows };
}

test('官方素材纯规则：格式 / MIME / 大小校验、引用识别、Markdown 与列表解析', () => {
  assert.equal(isOfficialMaterialUrl(URL1), true);
  assert.equal(isOfficialMaterialUrl('https://example.com/a.png'), false);
  assert.deepEqual(normalizeOfficialMaterialFile('kline.png', 'image/png', 1024), { fileName: 'kline.png', contentType: 'image/png' });
  assert.deepEqual(normalizeOfficialMaterialFile('a.jpg', '', 1024), { fileName: 'a.jpg', contentType: 'image/jpeg' });
  assert.match(JSON.stringify(normalizeOfficialMaterialFile('a.png', 'image/jpeg', 1024)), /不一致/);
  assert.match(JSON.stringify(normalizeOfficialMaterialFile('a.svg', 'image/svg+xml', 1024)), /只支持/);
  assert.match(JSON.stringify(normalizeOfficialMaterialFile('a.png', 'image/png', OFFICIAL_MATERIAL_MAX_BYTES + 1)), /10MB/);
  assert.equal(officialMaterialMarkdown(URL1, '说明', 800, 400), `![说明 #800px #400px](${URL1})`);
  assert.equal(officialExpiresAt(1792656210).length, 19);
  const parsed = parseOfficialMaterialList({
    images: [
      { image_id: 'id1', url: URL1, file_name: 'a.png', preview_url: 'https://p', created_at: 1, expires_at: 1792656210 },
      { image_id: 'bad', url: 'https://not-official', file_name: 'b.png' },
    ],
    total: 1,
  });
  assert.equal(parsed.images.length, 1);
  assert.equal(parsed.images[0]!.imageId, 'id1');
  assert.equal(parsed.total, 1);
});

test('图库官方素材：三步上传后入图库，列表去重导入，删除释放配额', async () => {
  const s = stub();
  const call = (method: string, pathname: string, body: Record<string, unknown> = {}) =>
    handleGreetingApi({ method, pathname, query: new URLSearchParams(), body, bot: s.bot, db: s.db, log: logger });

  const up = await call('POST', '/api/greeting/official-upload', {
    fileName: 'kline.png', contentType: 'image/png', data: PNG.toString('base64'), kind: 'both',
  });
  assert.equal(up!.status, 200);
  assert.deepEqual(s.calls.slice(0, 3), [
    'prepare:kline.png', 'put:https://cos.example.com/put:image/png:' + PNG.length, 'complete:upload_1:5b41362bc82b7f14d3e56c694c52e5de',
  ]);
  const upData = up!.data as any;
  assert.equal(upData.url, URL1);
  assert.equal(upData.image.path, URL1);
  assert.equal(upData.image.isOfficial, true);
  assert.equal(upData.image.previewUrl, 'https://cos.example.com/preview');
  assert.ok(upData.markdown.startsWith('![kline #'));

  const list = await call('GET', '/api/greeting/official-list');
  const listData = list!.data as any;
  assert.equal(listData.total, 2);
  assert.equal(listData.maxCount, 100);
  assert.equal(listData.steps.length, 4);
  assert.equal(listData.images.filter((i: any) => i.inGallery).length, 1);

  const imp = await call('POST', '/api/greeting/official-import', { all: true, kind: 'both' });
  assert.deepEqual({ added: (imp!.data as any).added, skipped: (imp!.data as any).skipped }, { added: 1, skipped: 1 });
  assert.equal(s.rows.length, 2);

  const del = await call('POST', '/api/greeting/official-delete', { imageId: 'id1', url: URL1 });
  assert.equal(del!.status, 200);
  assert.equal((del!.data as any).removedGallery, 1);
  assert.ok(s.calls.includes('delete:id1'));
  assert.equal(s.rows.length, 1);
});

test('官方素材链接无需公网基址，也能进早晚安配图池', async () => {
  assert.equal(resolveMediaUrl(URL1, ''), URL1);
  const s = stub();
  await s.db.addGreetingImage({ kind: 'both', path: URL1, width: 0, height: 0, bytes: 0, createdBy: 'test' });
  const pick = await pickGreeting(s.db, 'morning');
  assert.ok(pick);
  assert.equal(pick!.url, URL1);
  assert.equal(pick!.markdownWidth, 600);
  assert.equal(pick!.markdownHeight, 340);
});
