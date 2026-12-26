import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const asset = readFileSync(new URL('../assets/zko-v3.glb', import.meta.url));
const viewer = readFileSync(new URL('../v3-preview.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site.css', import.meta.url), 'utf8');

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
    fallback = { hidden: false },
    fallbackMessage = {},
    screen = { hidden: true },
    status = {};
  const tools = { hidden: true, querySelectorAll: () => [], querySelector: () => ({querySelectorAll: () => []}) };
  const figure = { querySelector: (s) => ({ '.v3-tools': tools, '[data-v3-fallback]': fallback, '[data-v3-fallback-message]': fallbackMessage })[s] };
  const root = {
    closest: () => figure,
    querySelector: (s) => ({ img: poster, canvas, '[data-v3-screen]': screen, '[role="status"]': status })[s] ?? {},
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
  assert.deepEqual(requested, ['https://example.invalid/sub/assets/zko-v3.glb?v=20261225-lab-cover']);
  assert.equal(poster.hidden, false);
  assert.equal(fallback.hidden, false);
  assert.equal(canvas.hidden, true);
  assert.equal(screen.hidden, true);
  assert.equal(tools.hidden, true);
  assert.equal(fallbackMessage.textContent, '3D 预览暂不可用');
  assert.match(status.textContent, /查看文字键位/);
  assert.match(html, /data-v3-viewer/);
  assert.match(html, /href="assets\/zko-v3\.glb\?v=20261225-lab-cover" as="fetch"/);
  assert.match(html, /<img src="assets\/images\/zko-v3\.png\?v=20261225-lab-cover"/);
  assert.match(html, /<canvas hidden tabindex="0"/);
  assert.match(html, /href="one-guide.html"/);
  assert.match(html, /data-v3-fallback[\s\S]*?href="one-guide\.html#voice">查看文字键位/);
  assert.match(html, /data-one-installer/);
});

test('voice mode selector has two named buttons and one reduced-motion-aware sliding indicator', () => {
  const tools = html.match(/<div class="v3-tools" hidden>([\s\S]*?)<\/figcaption>/)?.[1] ?? '';
  assert.match(tools, /role="group" aria-label="选择 V3 按键示例"/);
  assert.match(tools, /<button type="button" data-v3-profile="wechat" aria-label="微信按键示例" aria-pressed="true"/);
  assert.match(tools, /<button type="button" data-v3-profile="typeless" aria-label="Typeless 按键示例" aria-pressed="false"/);
  assert.equal((tools.match(/class="v3-profile-indicator"/g) ?? []).length, 1);
  assert.doesNotMatch(tools, /<select/);
  assert.match(tools, /data-v3-more aria-label="更多档位"[^>]*aria-expanded="false" aria-controls="v3-more-profiles"/);
  assert.match(tools, /data-v3-profile="circle" aria-label="Circle 按键示例"/);
  assert.doesNotMatch(tools, /halo/i);
  for (const [profile, extension] of [['zko', 'svg'], ['gpt', 'svg'], ['circle', 'svg']]) {
    assert.match(tools, new RegExp(`data-v3-profile="${profile}"[^>]*>[\\s\\S]*?src="assets/v3-profile-${profile}\\.${extension}"`));
    assert.ok(readFileSync(new URL(`../assets/v3-profile-${profile}.${extension}`, import.meta.url)).length);
  }
  assert.match(css, /\.v3-profile-indicator\s*\{[^}]*transition:\s*transform\s+320ms\s+cubic-bezier/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*?transition:\s*none/);
  assert.match(html, /site\.css\?v=20261224-v3-1-icons-quota-profiles-tap"/);
  assert.match(html, /v3-preview\.js\?v=20261226-circle-layout/);
  assert.match(html, /data-v3-screen aria-hidden="true" hidden/);
  assert.match(html, /href="one-guide\.html#controls">按键说明/);
});

test('the 3D canvas suppresses the browser tap overlay', () => {
  assert.match(css, /\.v3-view canvas\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent\s*;/);
});

test('profile buttons, disclosure and numeric keys keep the screen and shortcut preview in sync', async () => {
  let focused;
  const profileButton = (name, pressed) => Object.assign(new EventTarget(), {
    dataset: { v3Profile: name },
    pressed,
    focus() { focused = this; },
    setAttribute(key, value) { if (key === 'aria-pressed') this.pressed = value === 'true'; },
    getAttribute() { return name + ' 按键示例'; },
    querySelector() { return { cloneNode: () => name }; },
  });
  const wechat = profileButton('wechat', true);
  const typeless = profileButton('typeless', false);
  const zko = profileButton('zko', false);
  const gpt = profileButton('gpt', false);
  const circle = profileButton('circle', false);
  const extras = [zko, gpt, circle];
  const extraGroup = { hidden: true, querySelectorAll: () => extras };
  const more = Object.assign(new EventTarget(), {
    focus() { focused = this; },
    setAttribute(key, value) { if (key === 'aria-expanded') this.expanded = value === 'true'; },
    toggleAttribute() {},
  });
  const reset = new EventTarget();
  const status = { textContent: '' };
  const screen = { dataset: {}, replaceChildren(icon) { this.icon = icon; } };
  const canvas = Object.assign(new EventTarget(), {
    hidden: true,
    getContext: (name) => (name === '2d' ? {} : null),
    cloneNode() { return this; },
    replaceWith() {},
  });
  const tools = Object.assign(new EventTarget(), {
    hidden: true,
    querySelectorAll: () => [wechat, typeless, ...extras],
    querySelector: (selector) => ({
      '[data-v3-reset]': reset, '[data-v3-more]': more, '.v3-more-profiles': extraGroup,
    })[selector],
  });
  const figure = Object.assign(new EventTarget(), { querySelector: (selector) => selector === '.v3-tools' ? tools : {} });
  const doc = new EventTarget();
  const root = {
    clientWidth: 0, clientHeight: 0,
    closest: () => figure,
    querySelector: (selector) => ({ canvas, '[data-v3-screen]': screen, '[role="status"]': status })[selector] ?? {},
  };
  runInNewContext(viewer, {
    URL, TextDecoder,
    document: Object.assign(doc, { baseURI: 'https://example.invalid/', querySelector: () => root }),
    fetch: async () => ({ ok: true, arrayBuffer: async () => Uint8Array.from(asset).buffer }),
    ResizeObserver: class { observe() {} },
    requestAnimationFrame: () => 1,
  });
  await new Promise((done) => setImmediate(done));
  assert.equal(tools.hidden, false);
  assert.equal(screen.icon, 'wechat');

  const assertKeys = (bindings) => {
    canvas.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
    for (const [index, binding] of bindings.entries()) {
      const event = Object.assign(new Event('keydown', { cancelable: true }), { key: String(index + 1) });
      canvas.dispatchEvent(event);
      assert.equal(event.defaultPrevented, true);
      assert.equal(status.textContent, binding);
    }
  };

  typeless.dispatchEvent(new Event('click'));
  assert.deepEqual([wechat.pressed, typeless.pressed], [false, true]);
  assert.equal(screen.icon, 'typeless');
  assert.equal(status.textContent, '① Typeless 听写，点按开始，再按停止，右 Alt');
  assertKeys([
    '① Typeless 听写，点按开始，再按停止，右 Alt',
    '② 回车确认，Enter',
    '③ Typeless 翻译，右 Alt + 右 Shift',
    '④ Typeless 问任何问题，右 Alt + 空格',
    '滚轮 · 上下拨动，切换配置',
    '中键 · 双击，进入设置',
  ]);
  more.dispatchEvent(new Event('click'));
  assert.equal(extraGroup.hidden, false);
  assert.equal(more.expanded, true);
  zko.dispatchEvent(new Event('click'));
  assert.equal(extraGroup.hidden, true);
  assert.equal(focused, more);
  assert.equal(screen.icon, 'zko');
  assert.match(status.textContent, /跟随 Typeless.*右 Alt/);
  assertKeys([
    '① Typeless 听写，点按开始，再按停止，右 Alt',
    '② 回车确认，Enter',
    '③ Typeless 翻译，右 Alt + 右 Shift',
    '④ Typeless 问任何问题，右 Alt + 空格',
  ]);

  gpt.dispatchEvent(new Event('click'));
  assert.equal(screen.icon, 'gpt');
  assertKeys(['① 发送右 Alt，右 Alt', '② 回车确认，Enter', '③ 粘贴，Ctrl + V', '④ 组合快捷键，Ctrl + 左 Alt + 0']);
  circle.dispatchEvent(new Event('click'));
  assert.equal(screen.icon, 'circle');
  assertKeys(['① 未绑定，未绑定', '② 上方向键，↑', '③ 下方向键，↓', '④ 未绑定，未绑定']);

  more.dispatchEvent(new Event('click'));
  tools.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
  assert.equal(more.expanded, false);
  assert.equal(focused, more);

  const left = Object.assign(new Event('keydown', { cancelable: true }), { key: 'ArrowLeft' });
  typeless.dispatchEvent(left);
  assert.equal(left.defaultPrevented, true);
  assert.equal(focused, wechat);
  assert.deepEqual([wechat.pressed, typeless.pressed], [true, false]);
  assert.equal(screen.icon, 'wechat');
  assert.equal(status.textContent, '① 微信语音，点按开始，再按停止，Ctrl + Win + Shift');
  assertKeys([
    '① 微信语音，点按开始，再按停止，Ctrl + Win + Shift',
    '② 回车确认，Enter',
    '③ 微信截图，Alt + A',
    '④ 粘贴，Ctrl + V',
    '滚轮 · 上下拨动，切换配置',
    '中键 · 双击，进入设置',
  ]);
  zko.dispatchEvent(new Event('click'));
  assert.equal(screen.icon, 'zko');
  assert.match(status.textContent, /跟随 微信.*Ctrl \+ Win \+ Shift/);
  wechat.dispatchEvent(new Event('click'));

  reset.dispatchEvent(new Event('click'));
  assert.equal(status.textContent, '');
  assert.equal(wechat.pressed, true);
  wechat.dispatchEvent(new Event('click'));
  assert.equal(status.textContent, '① 微信语音，点按开始，再按停止，Ctrl + Win + Shift');
});

async function mountSoftwareViewer() {
  let frame;
  let drawNext;
  const context = {
    createImageData(width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(image) { frame = image; },
  };
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 320,
    clientHeight: 252,
    dataset: {},
    getContext: (name) => name === '2d' ? context : null,
    cloneNode() { return this; },
    replaceWith() {},
    setPointerCapture() {},
  });
  const labels = { toggleAttribute() {}, replaceChildren(svg, ...boxes) { this.svg = svg; this.boxes = boxes; } };
  const status = { textContent: '' };
  const screen = { dataset: {}, style: {}, hidden: true };
  const reset = new EventTarget();
  const extraGroup = { hidden: true, querySelectorAll: () => [] };
  const tools = Object.assign(new EventTarget(), {
    querySelectorAll: () => [],
    querySelector: (selector) => selector === '.v3-more-profiles' ? extraGroup : reset,
  });
  const figure = Object.assign(new EventTarget(), {
    querySelector: (selector) => selector === '.v3-tools' ? tools : {},
  });
  const root = {
    clientWidth: canvas.clientWidth,
    clientHeight: canvas.clientHeight,
    closest: () => figure,
    querySelector: (selector) => ({ canvas, '.v3-labels': labels, '[data-v3-screen]': screen, '[role="status"]': status })[selector] ?? {},
  };
  const createElement = (namespaceURI, tag) => ({
    namespaceURI, tag, style: {}, children: [],
    setAttribute(name, value) { this[name] = value; },
    append(...children) { this.children.push(...children); },
  });
  const document = Object.assign(new EventTarget(), {
    baseURI: 'https://example.invalid/',
    querySelector: () => root,
    createElement,
    createElementNS: createElement,
  });
  runInNewContext(viewer, {
    URL, TextDecoder, document,
    fetch: async () => ({ ok: true, arrayBuffer: async () => Uint8Array.from(asset).buffer }),
    ResizeObserver: class { observe() {} },
    requestAnimationFrame(callback) { drawNext = callback; return 1; },
  });
  await new Promise((done) => setImmediate(done));
  assert.equal(canvas.dataset.renderer, 'software');

  function frontCenter() {
    const { width, data } = frame;
    let x = 0;
    let y = 0;
    let count = 0;
    // The green pixels mark the illuminated display and ring on the front face.
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] >= 100 || data[i + 1] < 205 || data[i + 2] < 114 || data[i + 3] === 0) continue;
      const pixel = i / 4;
      x += pixel % width;
      y += Math.floor(pixel / width);
      count++;
    }
    assert.ok(count > 50, 'The illuminated front must be visible');
    return [x / count, y / count];
  }

  function press(key) {
    canvas.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key }));
    drawNext();
  }

  function drag(dx, dy) {
    const pointer = (type, x, y) => canvas.dispatchEvent(Object.assign(new Event(type), {
      isPrimary: true, button: 0, pointerId: 1, pointerType: 'mouse',
      clientX: x, clientY: y,
    }));
    pointer('pointerdown', 160, 126);
    pointer('pointermove', 160 + dx, 126 + dy);
    pointer('pointerup', 160 + dx, 126 + dy);
    drawNext();
  }

  return { root, canvas, labels, press, drag, frontCenter, frame: () => frame };
}

test('the fourth key remains visible and correctly marked next to its label at small widths', async () => {
  const { root, canvas, labels, press, frame } = await mountSoftwareViewer();
  for (const [width, height] of [[270, 245], [295, 334], [340, 265], [439, 390], [440, 400], [550, 450]]) {
    root.clientWidth = canvas.clientWidth = width;
    root.clientHeight = canvas.clientHeight = height;
    press('4');
    const dots = labels.svg.children.filter(node => node.tag === 'circle');
    assert.equal(dots.length, 4);
    assert.equal(labels.boxes.length, 4);
    const edge = Math.max(...labels.boxes.map(({ style }) => parseFloat(style.left) + parseFloat(style.width)));
    for (const dot of dots) {
      assert.ok(dot.cx - dot.r > edge + 10, 'Key hidden by caption at ' + width);
      const { data, width: px } = frame();
      const offset = 4 * (Math.floor(dot.cy * px / width) * px + Math.floor(dot.cx * px / width));
      assert.equal(data[offset + 3], 255, 'Key label misses the model at ' + width);
    }
    assert.equal(labels.boxes[3].children[0].textContent.replaceAll(' ', ''), 'Ctrl+V');
    assert.equal(labels.boxes[3].children[1].textContent, '粘贴');
  }
});

test('drag and arrow keys move the illuminated front in the same screen direction', async () => {
  const { labels, press, drag, frontCenter } = await mountSoftwareViewer();
  const initial = frontCenter();
  for (const [action, turn, axis, direction] of [
    ['drag right', () => drag(18, 0), 0, 1],
    ['drag left', () => drag(-18, 0), 0, -1],
    ['right arrow', () => press('ArrowRight'), 0, 1],
    ['left arrow', () => press('ArrowLeft'), 0, -1],
    ['drag down', () => drag(0, 14), 1, 1],
    ['drag up', () => drag(0, -14), 1, -1],
  ]) {
    turn();
    const difference = frontCenter()[axis] - initial[axis];
    assert.ok(difference * direction > 1, `${action}: front moved ${difference.toFixed(2)} pixels`);
    press('Home');
    assert.deepEqual(frontCenter(), initial);
    assert.equal(labels.hidden, true);
  }
});
