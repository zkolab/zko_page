import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const asset = readFileSync(new URL('../assets/zko-v3.glb', import.meta.url));
const viewer = readFileSync(new URL('../v3-preview.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the local GLB has one shell, a scroll wheel and four separate side buttons', () => {
  assert.equal(asset.toString('ascii', 0, 4), 'glTF');
  assert.equal(asset.readUInt32LE(4), 2);
  assert.equal(asset.readUInt32LE(8), asset.length);
  const end = 20 + asset.readUInt32LE(12);
  const gltf = JSON.parse(asset.toString('utf8', 20, end));
  assert.equal(gltf.buffers.length, 1);
  assert.equal(gltf.buffers[0].uri, undefined);
  assert.equal(end + 8 + gltf.buffers[0].byteLength, asset.length);
  assert.equal(gltf.bufferViews[0].byteStride, 16);
  const parts = gltf.meshes[0].primitives;
  assert.deepEqual(parts.map((p) => p.extras.key).sort(), [0, 1, 2, 3, 4, 5]);
  const [vertices, indices] = gltf.bufferViews;
  let total = 0;
  for (const part of parts) {
    const accessor = gltf.accessors[part.indices];
    assert.equal(accessor.componentType, 5123);
    assert.equal(accessor.byteOffset, total);
    assert.equal(accessor.count % 3, 0);
    const bounds = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < accessor.count; i++) {
      const index = asset.readUInt16LE(end + 8 + indices.byteOffset + total);
      assert.ok(index < gltf.accessors[0].count);
      const offset = end + 8 + vertices.byteOffset + index * vertices.byteStride;
      const x = asset.readInt16LE(offset) / 32767,
        y = asset.readInt16LE(offset + 2) / 32767;
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.max(bounds[1], x);
      bounds[2] = Math.min(bounds[2], y);
      bounds[3] = Math.max(bounds[3], y);
      total += 2;
    }
    const key = part.extras.key;
    if (key === 5) assert.ok(bounds[0] > 0.07 && bounds[2] > 0.55);
    else if (key) {
      assert.ok(bounds[1] < -0.11);
      const center = (bounds[2] + bounds[3]) / 2;
      assert.ok(Math.abs(center - [0, 0.0096, -0.139, -0.2875, -0.4361][key]) < 0.002);
    }
  }
  assert.equal(total, indices.byteLength);
});

test('missing graphics data leaves a usable poster, download and guide', async () => {
  const poster = { hidden: false },
    canvas = { hidden: true },
    fallback = { hidden: false };
  const tools = { hidden: true, querySelector: () => ({}) };
  const figure = { querySelector: (s) => (s === '.v3-tools' ? tools : fallback) };
  const root = {
    closest: () => figure,
    querySelector: (s) => (s === 'img' ? poster : s === 'canvas' ? canvas : {}),
  };
  const requested = [];
  runInNewContext(viewer, {
    URL,
    document: { baseURI: 'https://example.invalid/sub/', querySelector: () => root },
    fetch: async (url) => {
      requested.push(url.href);
      return { ok: false };
    },
  });
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(requested, ['https://example.invalid/sub/assets/zko-v3.glb']);
  assert.equal(poster.hidden, false);
  assert.equal(fallback.hidden, false);
  assert.equal(canvas.hidden, true);
  assert.equal(tools.hidden, true);
  assert.match(html, /data-v3-viewer/);
  assert.match(html, /<img src="assets\/images\/zko-v3.png"/);
  assert.match(html, /<canvas hidden tabindex="0"/);
  assert.match(html, /href="one-guide.html"/);
  assert.match(html, /data-one-installer/);
});
