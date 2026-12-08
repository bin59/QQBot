import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodePng,
  encodePng,
  fetchSkinTexture,
  forgetSkin,
  parseSkinProperty,
  renderSkin,
  skinPngFor,
  type RgbaImage,
} from '../src/skin';

/** 画一块实心色块，用来标记皮肤纹理的某个 UV 区域。 */
function fill(img: RgbaImage, x: number, y: number, w: number, h: number, rgba: [number, number, number, number]): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const i = (yy * img.width + xx) * 4;
      img.data[i] = rgba[0];
      img.data[i + 1] = rgba[1];
      img.data[i + 2] = rgba[2];
      img.data[i + 3] = rgba[3];
    }
  }
}

function blank(width = 64, height = 64): RgbaImage {
  return { width, height, data: Buffer.alloc(width * height * 4) };
}

/** 标准 64×64 皮肤：每个部位一个颜色。 */
function markerSkin(): Buffer {
  const img = blank();
  fill(img, 8, 8, 8, 8, [255, 0, 0, 255]); // 头 front
  fill(img, 20, 20, 8, 12, [0, 200, 0, 255]); // 身体 front
  fill(img, 44, 20, 4, 12, [0, 0, 255, 255]); // 右臂 front
  fill(img, 36, 52, 4, 12, [255, 255, 0, 255]); // 左臂 front
  fill(img, 4, 20, 4, 12, [255, 0, 255, 255]); // 右腿 front
  fill(img, 20, 52, 4, 12, [0, 255, 255, 255]); // 左腿 front
  return encodePng(img);
}

function pixel(img: RgbaImage, x: number, y: number): number[] {
  const i = (y * img.width + x) * 4;
  return Array.from(img.data.subarray(i, i + 4));
}

test('PNG 编解码：RGBA 往返不丢像素', () => {
  const img = blank(8, 8);
  fill(img, 2, 3, 3, 2, [12, 34, 56, 200]);
  const decoded = decodePng(encodePng(img));
  assert.equal(decoded.width, 8);
  assert.equal(decoded.height, 8);
  assert.deepEqual(pixel(decoded, 2, 3), [12, 34, 56, 200]);
  assert.deepEqual(pixel(decoded, 0, 0), [0, 0, 0, 0]);
  assert.equal(decodePng(encodePng(img)).data.length, 8 * 8 * 4);
});

test('PNG 解码：非 PNG 数据报错', () => {
  assert.throws(() => decodePng(Buffer.from('not a png')), /不是 PNG/);
});

test('渲染：头 / 身体 / 双臂 / 双腿都贴在正确位置', () => {
  const out = decodePng(renderSkin(markerSkin(), 'classic', 10));
  assert.equal(out.width, 16 * 10);
  assert.equal(out.height, 32 * 10);
  assert.deepEqual(pixel(out, 80, 40), [255, 0, 0, 255]); // 头
  assert.deepEqual(pixel(out, 80, 140), [0, 200, 0, 255]); // 身体
  assert.deepEqual(pixel(out, 20, 140), [0, 0, 255, 255]); // 右臂（画面左侧）
  assert.deepEqual(pixel(out, 140, 140), [255, 255, 0, 255]); // 左臂（画面右侧）
  assert.deepEqual(pixel(out, 60, 260), [255, 0, 255, 255]); // 右腿
  assert.deepEqual(pixel(out, 100, 260), [0, 255, 255, 255]); // 左腿
  // 腿只到身体宽度，画布两侧留白
  assert.equal(pixel(out, 0, 260)[3], 0);
  assert.equal(pixel(out, 159, 260)[3], 0);
});

test('渲染：slim 模型手臂 3 像素，画布更窄', () => {
  const img = blank();
  fill(img, 8, 8, 8, 8, [255, 0, 0, 255]);
  fill(img, 44, 20, 3, 12, [0, 0, 255, 255]); // slim 右臂只有 3 宽
  fill(img, 36, 52, 3, 12, [255, 255, 0, 255]);
  const out = decodePng(renderSkin(encodePng(img), 'slim', 10));
  assert.equal(out.width, 14 * 10);
  assert.equal(out.height, 320);
  assert.deepEqual(pixel(out, 10, 140), [0, 0, 255, 255]);
  assert.deepEqual(pixel(out, 135, 140), [255, 255, 0, 255]);
});

test('渲染：64×32 老皮肤的左臂 / 左腿按镜像补齐', () => {
  const img = blank(64, 32);
  // 右腿 front 左半红、右半蓝，镜像后左腿应该左蓝右红
  fill(img, 4, 20, 2, 12, [255, 0, 0, 255]);
  fill(img, 6, 20, 2, 12, [0, 0, 255, 255]);
  const out = decodePng(renderSkin(encodePng(img), 'classic', 10));
  // 身体在 x=4..12（单位），腿在 4..8 和 8..12
  assert.deepEqual(pixel(out, 45, 260), [255, 0, 0, 255]);
  assert.deepEqual(pixel(out, 75, 260), [0, 0, 255, 255]);
  assert.deepEqual(pixel(out, 85, 260), [0, 0, 255, 255]);
  assert.deepEqual(pixel(out, 115, 260), [255, 0, 0, 255]);
});

test('渲染：帽子 / 外套等外层按 alpha 盖在基础层上', () => {
  const img = blank();
  fill(img, 8, 8, 8, 8, [255, 0, 0, 255]);
  // 帽子层左半边不透明蓝，右半边透明
  fill(img, 40, 8, 4, 8, [0, 0, 255, 255]);
  const out = decodePng(renderSkin(encodePng(img), 'classic', 10));
  assert.deepEqual(pixel(out, 45, 40), [0, 0, 255, 255]); // 被帽子盖住
  assert.deepEqual(pixel(out, 110, 40), [255, 0, 0, 255]); // 透明处露出脸
});

test('解析 textures 属性：拿到皮肤地址与 slim 模型', () => {
  const value = Buffer.from(JSON.stringify({
    textures: { SKIN: { url: 'https://littleskin.cn/textures/abc', metadata: { model: 'slim' } } },
  })).toString('base64');
  assert.deepEqual(parseSkinProperty([{ name: 'textures', value }]), {
    url: 'https://littleskin.cn/textures/abc',
    model: 'slim',
  });
  assert.equal(parseSkinProperty([]), null);
  assert.equal(parseSkinProperty([{ name: 'textures', value: '不是base64' }]), null);
  assert.equal(parseSkinProperty([{ name: 'textures', value: Buffer.from('{"textures":{}}').toString('base64') }]), null);
});

test('查皮肤：基岩版虚拟 UUID 直接跳过，不发网络请求', async () => {
  let calls = 0;
  const fakeFetch = (async () => {
    calls++;
    throw new Error('不该请求');
  }) as unknown as typeof fetch;
  assert.equal(await fetchSkinTexture('00000000-0000-0000-0009-01f068214d30', { fetchImpl: fakeFetch, cache: false }), null);
  assert.equal(await skinPngFor('00000000-0000-0000-0009-01f068214d30', { fetchImpl: fakeFetch, cache: false }), null);
  assert.equal(calls, 0);
});

test('查皮肤：LittleSkin 命中后下载纹理并渲染成 PNG', async () => {
  const texture = markerSkin();
  const value = Buffer.from(JSON.stringify({
    textures: { SKIN: { url: 'https://littleskin.cn/textures/abc' } },
  })).toString('base64');
  const calls: string[] = [];
  const fakeFetch = (async (input: any) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('/session/minecraft/profile/')) {
      return { ok: true, text: async () => JSON.stringify({ properties: [{ name: 'textures', value }] }) };
    }
    if (url.includes('/textures/')) {
      return {
        ok: true,
        arrayBuffer: async () => texture.buffer.slice(texture.byteOffset, texture.byteOffset + texture.byteLength),
      };
    }
    return { ok: false, text: async () => '' };
  }) as unknown as typeof fetch;

  const found = await fetchSkinTexture('0725B5D3-D484-4BDD-A2CB-652E373556DC', {
    fetchImpl: fakeFetch,
    cache: false,
  });
  assert.ok(found);
  assert.equal(found.model, 'classic');
  assert.equal(found.source, 'little');
  assert.ok(calls[0]!.includes('0725b5d3d4844bdda2cb652e373556dc'), 'UUID 要去掉横线小写');

  const png = await skinPngFor('0725b5d3-d484-4bdd-a2cb-652e373556dc', { fetchImpl: fakeFetch, cache: false });
  assert.ok(png);
  assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG');
});

test('查皮肤：皮肤站没有纹理时回退 Mojang，最终没查到返回 null', async () => {
  const calls: string[] = [];
  const fakeFetch = (async (input: any) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('/session/minecraft/profile/')) {
      return { ok: true, text: async () => JSON.stringify({ properties: [] }) };
    }
    return { ok: false, text: async () => '' };
  }) as unknown as typeof fetch;
  assert.equal(await fetchSkinTexture('8be7e266848e48b898af97517fe7c3f1', { fetchImpl: fakeFetch, cache: false }), null);
  assert.equal(calls.filter((url) => url.includes('mojang')).length, 1);
});

// ---------------------------------------------------------------- 缓存策略

function texProfile(url: string, model = 'classic'): string {
  const value = Buffer.from(JSON.stringify({ textures: { SKIN: { url, metadata: { model } } } })).toString('base64');
  return JSON.stringify({ properties: [{ name: 'textures', value }] });
}

function solidSkin(rgba: [number, number, number, number]): Buffer {
  const img = blank();
  fill(img, 0, 0, 64, 64, rgba);
  return encodePng(img);
}

test('缓存：皮肤没变时只校验，不重拉纹理、不重渲染', async () => {
  const texture = markerSkin();
  let profileCalls = 0;
  let textureCalls = 0;
  const fakeFetch = (async (input: any) => {
    const url = String(input);
    if (url.includes('/session/minecraft/profile/')) {
      profileCalls++;
      return { status: 200, text: async () => texProfile('https://littleskin.cn/textures/same') };
    }
    textureCalls++;
    return { status: 200, arrayBuffer: async () => texture.buffer.slice(texture.byteOffset, texture.byteOffset + texture.byteLength) };
  }) as unknown as typeof fetch;

  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  const first = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  const second = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });

  assert.ok(first && second);
  assert.equal(profileCalls, 2, '每次过期只校验 profile');
  assert.equal(textureCalls, 1, '材质地址没变就不该重新下载');
  assert.deepEqual(first, second, '渲染结果直接复用，字节完全一致');
});

test('缓存：profile 返回 304 时连响应体都不读，直接复用', async () => {
  const texture = markerSkin();
  let profileCalls = 0;
  let textureCalls = 0;
  let lastInm: string | undefined;
  const fakeFetch = (async (input: any, init: any) => {
    const url = String(input);
    if (url.includes('/session/minecraft/profile/')) {
      profileCalls++;
      const inm = init?.headers?.['if-none-match'];
      if (inm) {
        lastInm = inm;
        return { status: 304, headers: { get: () => 'W/"skin-v1"' } };
      }
      return {
        status: 200,
        headers: { get: () => 'W/"skin-v1"' },
        text: async () => texProfile('https://littleskin.cn/textures/etag'),
      };
    }
    textureCalls++;
    return { status: 200, arrayBuffer: async () => texture.buffer.slice(texture.byteOffset, texture.byteOffset + texture.byteLength) };
  }) as unknown as typeof fetch;

  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  const first = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  const second = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });

  assert.equal(profileCalls, 2);
  assert.equal(lastInm, 'W/"skin-v1"', '第二次要带 If-None-Match');
  assert.equal(textureCalls, 1);
  assert.deepEqual(first, second);
});

test('缓存：皮肤地址变了才重新下载、重新渲染', async () => {
  const red = solidSkin([255, 0, 0, 255]);
  const green = solidSkin([0, 200, 0, 255]);
  let profileCalls = 0;
  let textureCalls = 0;
  let currentUrl = 'https://littleskin.cn/textures/old';

  const fakeFetch = (async (input: any) => {
    const url = String(input);
    if (url.includes('/session/minecraft/profile/')) {
      profileCalls++;
      return { status: 200, text: async () => texProfile(currentUrl) };
    }
    textureCalls++;
    const body = url.includes('/textures/new') ? green : red;
    return { status: 200, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) };
  }) as unknown as typeof fetch;

  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  const first = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  assert.deepEqual(pixel(decodePng(first!), 80, 40), [255, 0, 0, 255]);

  currentUrl = 'https://littleskin.cn/textures/new';
  const second = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  assert.equal(profileCalls, 2);
  assert.equal(textureCalls, 2, '地址变了必须重拉');
  assert.deepEqual(pixel(decodePng(second!), 80, 40), [0, 200, 0, 255], '渲染结果也要跟着变');
});

test('缓存：所有源都网络失败时保留上次的皮肤，不写负缓存', async () => {
  const texture = markerSkin();
  let broken = false;
  const fakeFetch = (async (input: any) => {
    if (broken) throw new Error('网络炸了');
    const url = String(input);
    if (url.includes('/session/minecraft/profile/')) {
      return { status: 200, text: async () => texProfile('https://littleskin.cn/textures/keep') };
    }
    return { status: 200, arrayBuffer: async () => texture.buffer.slice(texture.byteOffset, texture.byteOffset + texture.byteLength) };
  }) as unknown as typeof fetch;

  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
  const first = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  assert.ok(first);
  broken = true;
  const second = await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  assert.deepEqual(second, first, '网络抖动不该把已缓存的皮肤清掉');
});

test('缓存：forgetSkin 后强制重新校验', async () => {
  const texture = markerSkin();
  let profileCalls = 0;
  const fakeFetch = (async (input: any) => {
    const url = String(input);
    if (url.includes('/session/minecraft/profile/')) {
      profileCalls++;
      return { status: 200, text: async () => texProfile('https://littleskin.cn/textures/forget') };
    }
    return { status: 200, arrayBuffer: async () => texture.buffer.slice(texture.byteOffset, texture.byteOffset + texture.byteLength) };
  }) as unknown as typeof fetch;

  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5';
  await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10 });
  await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10 });
  assert.equal(profileCalls, 1, '30 分钟内直接命中缓存');

  forgetSkin(id);
  await skinPngFor(id, { fetchImpl: fakeFetch, scale: 10, ttlMs: 0 });
  assert.equal(profileCalls, 2);
});
