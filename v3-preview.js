// Small, self-contained viewer for the normalized V3 display mesh.
// Controls are GLB primitives, so picking, shading and labels use one pose.
(() => {
  'use strict';
  const root = document.querySelector('[data-v3-viewer]');
  if (!root) return;
  const figure = root.closest('figure');
  const poster = root.querySelector('img');
  const toolbar = figure.querySelector('.v3-tools');
  const profiles = [...toolbar.querySelectorAll('[data-v3-profile]')];
  const more = toolbar.querySelector('[data-v3-more]');
  const extraGroup = toolbar.querySelector('.v3-more-profiles');
  const extraProfiles = [...extraGroup.querySelectorAll('[data-v3-profile]')];
  const voiceProfiles = profiles.filter(button => !extraProfiles.includes(button));
  let selectedProfile = 'wechat';
  let lastVoiceProfile = 'wechat';
  const screen = root.querySelector('[data-v3-screen]');
  const labels = root.querySelector('.v3-labels');
  const status = root.querySelector('[role="status"]');
  const defaultYaw = -0.566,
    roll = 0.466;
  const c = Math.cos(roll),
    s = Math.sin(roll);
  const url = new URL('assets/zko-v3.glb?v=20261225-lab-cover', document.baseURI);
  // Top-left corner and size of the front LCD in normalized mesh coordinates.
  const lcd = { x: -0.108, y: 0.582, z: 0.148, width: 0.246, height: 0.133 };

  function unpack(buffer) {
    const view = new DataView(buffer);
    const read = (offset) => view.getUint32(offset, true);
    if (read(0) !== 0x46546c67 || read(4) !== 2 || read(8) !== buffer.byteLength)
      throw new Error('Invalid V3 model');
    const size = read(12);
    const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, size)));
    const [vb, ib] = doc.bufferViews;
    const n = doc.accessors[0].count;
    const start = size + 28;
    const vertices = new Uint8Array(buffer, start + vb.byteOffset, vb.byteLength);
    const indices = new Uint16Array(buffer, start + ib.byteOffset, ib.byteLength / 2);
    const groups = doc.meshes[0].primitives.map(({ extras, indices: id }) => {
      const a = doc.accessors[id];
      return { key: extras.key, start: a.byteOffset / 2, count: a.count };
    });
    if (
      vb.byteStride !== 16 ||
      n * 16 !== vb.byteLength ||
      groups.length !== 6 ||
      groups.some((g) => g.start + g.count > indices.length) ||
      indices.some((i) => i >= n)
    )
      throw new Error('Unexpected V3 vertex layout');
    return { vertices, indices, groups, n };
  }

  // Column-major rotation. Yaw turns the handle, pitch tips it toward the viewer.
  function orientation(yaw, pitch) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw),
      d = Math.cos(pitch),
      e = Math.sin(pitch);
    return [
      c * a - s * b * e,
      -s * a - c * b * e,
      b * d,
      s * d,
      c * d,
      e,
      -c * b - s * a * e,
      s * b - c * a * e,
      a * d,
    ];
  }

  function webgl(gl, mesh) {
    const program = gl.createProgram();
    function attach(kind, source) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('V3 shader unavailable');
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(
      gl.VERTEX_SHADER,
      `
      attribute vec3 position, normal;
      attribute vec4 paint;
      varying vec4 tint;
      varying vec3 axis;
      varying vec2 point;
      uniform mat3 turn;
      uniform vec2 scale;
      uniform float offsetX;
      void main() {
        vec3 p = turn * position;
        axis = turn * normal;
        point = vec2(p.x, position.y);
        tint = paint;
        gl_Position = vec4(p.xy * scale + vec2(offsetX, 0.), -p.z * .75, 1.);
      }`,
    );
    attach(
      gl.FRAGMENT_SHADER,
      `
      precision mediump float;
      varying vec4 tint;
      varying vec3 axis;
      varying vec2 point;
      uniform float active;
      float boxLight(float x) { return exp(-x*x); }
      void main() {
        vec3 N = normalize(axis);
        if (N.z < 0.) N = -N;
        float key = max(0., dot(N, vec3(-.486,.608,.637)));
        float fill = max(0., dot(N, vec3(.48,.602,.637)));
        float rim = (1.-N.z)*(1.-N.z);
        float light = .44+.535*key+.158*fill+.058*point.y+.055*boxLight((point.y-.47)/.25);
        if (point.y < -.85) light *= .72;
        vec2 R = 2.*N.z*N.xy;
        float overhead = boxLight((R.y+point.y*.42-.42)/.4)*boxLight((R.x+point.x*.22+.36)/1.02);
        float edge = boxLight((R.x+point.x*.12-.785)/.12);
        float front = boxLight((R.y+point.y*.45+.14)/.48)*boxLight((R.x+point.x*.15-.77)/.52);
        float sheen = overhead*.24 + edge*.18 + front*.067 + rim*.27;
        if (tint.g < .25) sheen *= .19;
        bool lamp = tint.g > .97;
        if (lamp || tint.r > .97) sheen *= .56;
        vec3 rgb = lamp ? vec3(.07,1.,.714) : tint.rgb * light;
        if (tint.r > .97) rgb.r += .095;
        rgb += sheen * vec3(1.,1.05,1.1) + rim * vec3(.03,.1,.09);
        rgb *= lamp ? .65+.35*tint.a : tint.a;
        gl_FragColor = vec4(mix(rgb, vec3(.98,1.,.77),.65*active),1.);
      }`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('V3 linker unavailable');
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    for (const [kind, data] of [
      [gl.ARRAY_BUFFER, mesh.vertices],
      [gl.ELEMENT_ARRAY_BUFFER, mesh.indices],
    ]) {
      gl.bindBuffer(kind, gl.createBuffer());
      gl.bufferData(kind, data, gl.STATIC_DRAW);
    }
    for (const [name, type, count, offset] of [
      ['position', gl.SHORT, 3, 0],
      ['normal', gl.BYTE, 3, 8],
      ['paint', gl.UNSIGNED_BYTE, 4, 12],
    ]) {
      const loc = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, count, type, true, 16, offset);
    }
    const uniform = (name) => gl.getUniformLocation(program, name);
    const turn = uniform('turn'),
      scale = uniform('scale'),
      offsetX = uniform('offsetX'),
      active = uniform('active');
    return (width, height, matrix, ratio, key, center) => {
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(turn, false, matrix);
      gl.uniform2f(scale, (ratio * height) / width, ratio);
      gl.uniform1f(offsetX, 2 * center - 1);
      for (const group of mesh.groups) {
        gl.uniform1f(active, group.key === key ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, group.count, gl.UNSIGNED_SHORT, group.start * 2);
      }
    };
  }

  // Browsers without WebGL still get the same indexed triangles and depth buffer.
  function software(context, { vertices, n, indices, groups }) {
    const data = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
    const projected = new Float32Array(n * 6);
    let image, depth;
    return (w, h, m, ratio, key, center) => {
      if (!image || image.width !== w || image.height !== h) {
        image = context.createImageData(w, h);
        depth = new Float32Array(w * h);
      }
      const frame = image.data,
        size = h * ratio * 0.5,
        v = projected;
      frame.fill(0);
      depth.fill(-Infinity);
      for (let i = 0, j = 0; i < n * 16; i += 16, j += 6) {
        const x = data.getInt16(i, true) / 32767,
          y = data.getInt16(i + 2, true) / 32767,
          z = data.getInt16(i + 4, true) / 32767;
        v[j] = w * center + (x * m[0] + y * m[3] + z * m[6]) * size;
        v[j + 1] = h / 2 - (x * m[1] + y * m[4] + z * m[7]) * size;
        v[j + 2] = x * m[2] + y * m[5] + z * m[8];
        const a = data.getInt8(i + 8),
          b = data.getInt8(i + 9),
          c = data.getInt8(i + 10);
        const nz = (a * m[2] + b * m[5] + c * m[8]) / 127;
        const sign = nz < 0 ? -1 / 127 : 1 / 127;
        const nx = (a * m[0] + b * m[3] + c * m[6]) * sign,
          ny = (a * m[1] + b * m[4] + c * m[7]) * sign;
        const rim = (1 - Math.abs(nz)) ** 2;
        const light =
          0.48 +
          0.54 * Math.max(0, -0.486 * nx + 0.608 * ny + 0.637 * Math.abs(nz)) +
          0.16 * Math.max(0, 0.48 * nx + 0.602 * ny + 0.637 * Math.abs(nz)) +
          0.06 * y;
        const bloom = 61 * Math.exp(-(((2 * nz * nz - 1 - 0.6) / 0.54) ** 2 + ((ny - 0.25) / 0.45) ** 2));
        const gleam = (bloom + 65 * rim) * (vertices[i + 13] < 64 ? 0.2 : 1);
        const shade = vertices[i + 15] / 255;
        if (vertices[i + 13] > 248) {
          v[j + 3] = 38;
          v[j + 4] = 255;
          v[j + 5] = 192;
        } else {
          for (let k = 0; k < 3; k++) v[j + 3 + k] = (vertices[i + 12 + k] * light + gleam) * shade;
        }
      }
      for (const group of groups) {
        const hot = key === group.key;
        for (let t = group.start; t < group.start + group.count; t += 3) {
          const a = indices[t] * 6,
            b = indices[t + 1] * 6,
            c = indices[t + 2] * 6;
          const ax = v[a],
            ay = v[a + 1],
            az = v[a + 2],
            bx = v[b] - ax,
            by = v[b + 1] - ay,
            cx = v[c] - ax,
            cy = v[c + 1] - ay;
          const area = bx * cy - cx * by;
          if (Math.abs(area) < 1e-6) continue;
          const x0 = Math.max(0, Math.ceil(Math.min(ax, v[b], v[c]))),
            x1 = Math.min(w - 1, Math.floor(Math.max(ax, v[b], v[c])));
          const y0 = Math.max(0, Math.ceil(Math.min(ay, v[b + 1], v[c + 1]))),
            y1 = Math.min(h - 1, Math.floor(Math.max(ay, v[b + 1], v[c + 1])));
          for (let y = y0; y <= y1; y++) {
            let u = ((x0 - ax) * cy - (y - ay) * cx) / area,
              q = ((y - ay) * bx - (x0 - ax) * by) / area;
            for (let x = x0, p = y * w + x0; x <= x1; x++, p++, u += cy / area, q -= by / area) {
              if (u < 0 || q < 0 || u + q > 1) continue;
              const r = 1 - u - q,
                z = r * az + u * v[b + 2] + q * v[c + 2];
              if (depth[p] >= z) continue;
              depth[p] = z;
              for (let k = 0; k < 3; k++) {
                const shade = r * v[a + k + 3] + u * v[b + k + 3] + q * v[c + k + 3];
                frame[p * 4 + k] = hot ? shade * 0.35 + (k === 2 ? 127 : 163) : shade;
              }
              frame[p * 4 + 3] = 255;
            }
          }
        }
      }
      context.putImageData(image, 0, 0);
    };
  }

  const keyCenters = [
    [-0.18, 0.0096, -0.0075],
    [-0.18, -0.139, -0.0075],
    [-0.18, -0.2875, -0.0075],
    [-0.18, -0.4361, -0.0075],
    [0.174, 0.654, 0.011],
  ];
  // A rotation around the grip can move a side key by at most its radius
  // plus the horizontal contribution of the fixed tilt.
  const sideReach = Math.max(...keyCenters.slice(0, 4).map(([x, y, z]) => Math.hypot(x, z) + Math.abs(s * y)));
  const voiceBindings = {
    wechat: [
      ['① 微信语音，点按开始，再按停止', 'Ctrl + Win + Shift', '微信语音输入'],
      ['② 回车确认', 'Enter', '回车确认'],
      ['③ 微信截图', 'Alt + A', '截图'],
      ['④ 粘贴', 'Ctrl + V', '粘贴'],
    ],
    typeless: [
      ['① Typeless 听写，点按开始，再按停止', '右 Alt', '口述'],
      ['② 回车确认', 'Enter', '回车确认'],
      ['③ Typeless 翻译', '右 Alt + 右 Shift', '翻译'],
      ['④ Typeless 问任何问题', '右 Alt + 空格', '问任何问题'],
    ],
  };
  const otherBindings = {
    gpt: [
      ['① 发送右 Alt', '右 Alt', '发送右 Alt'],
      ['② 回车确认', 'Enter', '回车确认'],
      ['③ 粘贴', 'Ctrl + V', '粘贴'],
      ['④ 组合快捷键', 'Ctrl + 左 Alt + 0', '组合快捷键'],
    ],
    circle: [
      ['① 未绑定', '未绑定'],
      ['② 上方向键', '↑', '上方向键'],
      ['③ 下方向键', '↓', '下方向键'],
      ['④ 未绑定', '未绑定'],
    ],
  };

  function bindings() {
    const keyProfile = selectedProfile === 'zko' ? lastVoiceProfile : selectedProfile;
    return [
      ...(voiceBindings[keyProfile] ?? otherBindings[keyProfile]),
      ['滚轮 · 上下拨动', '切换配置'],
      ['中键 · 双击', '进入设置'],
    ];
  }

  function announceBinding([name, shortcut]) {
    return name + '，' + shortcut;
  }

  // Reserve space for the labels even before hovering. Keep the same origin
  // while rotating so the grip and its hit targets never jump under a finger.
  function layout(w, h) {
    const compact = w < 440;
    const pad = compact ? 0 : 7;
    const box = compact ? Math.max(100, Math.min(108, Math.floor(w * 0.285))) : 134;
    const ratio = Math.min(0.96, (1.32 * w) / h);
    const r = (ratio * h) / 2;
    const centerX = Math.min(w * 0.65, Math.max(w / 2, pad + box + 20 + r * sideReach));
    return { compact, pad, box, ratio, r, centerX };
  }

  function connect(mesh) {
    let canvas = root.querySelector('canvas'),
      paint,
      gpu = false;
    function useSoftware() {
      const next = canvas.cloneNode(false);
      const ctx = next.getContext('2d');
      if (!ctx) throw Error('No graphics context');
      canvas.replaceWith(next);
      canvas = next;
      paint = software(ctx, mesh);
      gpu = false;
    }
    try {
      const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'low-power' });
      if (!gl) throw Error('No WebGL');
      paint = webgl(gl, mesh);
      gpu = true;
    } catch {
      useSoftware();
    }

    let yaw = defaultYaw,
      pitch = 0,
      drag = null,
      show = false,
      active = 0,
      pending = 0;
    function request() {
      if (!pending) pending = requestAnimationFrame(draw);
    }
    function project() {
      const w = root.clientWidth,
        h = root.clientHeight;
      const m = orientation(yaw, pitch);
      const frame = layout(w, h);
      const { r, centerX } = frame;
      const points = keyCenters.map(([x, y, z]) => [
        centerX + r * (m[0] * x + m[3] * y + m[6] * z),
        h / 2 - r * (m[1] * x + m[4] * y + m[7] * z),
      ]);
      return { ...frame, w, h, m, points, side: m[2] < 0.12, wheel: m[2] + m[5] > 0.14 };
    }

    function showScreenIcon(button) {
      const icon = button?.querySelector('svg, img');
      if (!icon) return;
      screen.replaceChildren(icon.cloneNode(true));
      screen.dataset.v3ScreenProfile = button.dataset.v3Profile;
    }

    function projectScreen({ centerX, h, m, r: scale }) {
      screen.hidden = !screen.dataset.v3ScreenProfile || m[8] <= 0.28;
      if (screen.hidden) return;
      const xScale = scale * lcd.width / 96;
      const yScale = scale * lcd.height / 56;
      const x = centerX + (m[0] * lcd.x + m[3] * lcd.y + m[6] * lcd.z) * scale;
      const y = h / 2 - (m[1] * lcd.x + m[4] * lcd.y + m[7] * lcd.z) * scale;
      // The same orthographic transform as the canvas keeps the icon on the LCD.
      const matrix = [m[0] * xScale, -m[1] * xScale, -m[3] * yScale, m[4] * yScale, x, y];
      screen.style.transform = `matrix(${matrix.join(',')})`;
    }

    function annotate({ w, h, centerX, points, compact, pad, box: sideBox, side, wheel }) {
      const keys = side ? [1, 2, 3, 4] : wheel ? [5, 6] : [];
      labels.hidden = !show || !keys.length || !!drag?.moved;
      if (labels.hidden) return;
      const rows = bindings();
      labels.toggleAttribute('data-compact', compact);
      const left = side ? centerX > w / 2 || points[1][0] < centerX : points[4][0] < centerX;
      const box = side ? sideBox : compact ? Math.max(84, Math.min(108, Math.floor(w * 0.285))) : 122;
      const x = left ? pad : w - box - pad;
      const end = left ? x + box : x;
      const step = compact ? 43 : 54;
      const top = side
        ? Math.min(h - step * 3 - step / 2, Math.max(step / 2, points[0][1] - step * 0.66))
        : compact
          ? h * 0.56
          : step * 0.65;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const elements = [];
      for (const [row, id] of keys.entries()) {
        const [px, py] = points[Math.min(id, 5) - 1];
        const [name, shortcut, detail] = rows[id - 1];
        const y = top + step * row;
        const item = document.createElement('span');
        const kbd = document.createElement('kbd');
        item.className = 'v3-label' + (active === id ? ' is-active' : '');
        item.style.left = x + 'px';
        item.style.top = y + 'px';
        item.style.width = box + 'px';
        if (id > 4) item.textContent = compact && id === 5 ? '拨动滚轮' : name;
        kbd.textContent = compact ? shortcut.replaceAll(' + ', '+') : shortcut;
        item.append(kbd);
        if (detail) {
          const caption = document.createElement('span');
          caption.className = 'v3-label__detail';
          caption.textContent = detail;
          item.append(caption);
        }
        elements.push(item);
        if (!side && compact && row === 1) continue;
        const path = document.createElementNS(svg.namespaceURI, 'path');
        const dot = document.createElementNS(svg.namespaceURI, 'circle');
        const mid = end + (px - end) * 0.35;
        path.setAttribute(
          'd',
          !side && compact
            ? 'M' + (x + box / 2) + ' ' + y + 'V' + (py + 18) + 'L' + px + ' ' + py
            : 'M' + end + ' ' + y + 'H' + mid + 'L' + px + ' ' + py,
        );
        dot.setAttribute('cx', px);
        dot.setAttribute('cy', py);
        dot.setAttribute('r', active === id ? '4.4' : '2.8');
        svg.append(path, dot);
      }
      labels.replaceChildren(svg, ...elements);
    }

    function draw() {
      pending = 0;
      const frame = project(),
        { w, h, m, ratio } = frame;
      if (!w || !h) return;
      const dpr = gpu ? Math.min(devicePixelRatio || 1, 2) : drag?.moved ? 0.9 : 1.7;
      const width = Math.round(w * dpr),
        height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      canvas.dataset.renderer = gpu ? 'webgl' : 'software';
      if (active) canvas.dataset.key = String(active);
      else delete canvas.dataset.key;
      paint(width, height, m, ratio, active ? Math.min(active, 5) : -1, frame.centerX / w);
      projectScreen(frame);
      annotate(frame);
    }

    function choose(id, reveal = true) {
      if (id === active && show === reveal) return;
      active = id;
      show = reveal;
      status.textContent = !show
        ? ''
        : id
          ? announceBinding(bindings()[id - 1])
          : bindings()
              .slice(0, 4)
              .map(announceBinding)
              .join('。');
      request();
    }
    function pointAt(event) {
      const rect = canvas.getBoundingClientRect();
      const { points, side, wheel, h } = project();
      let nearest = 0,
        limit = Math.max(event.pointerType === 'touch' ? 19 : 13, h * 0.035);
      points.forEach(([x, y], i) => {
        if (i === 4 ? !wheel : !side) return;
        const distance = Math.hypot(event.clientX - rect.left - x, event.clientY - rect.top - y);
        if (distance < limit) {
          nearest = i + 1;
          limit = distance;
        }
      });
      choose(nearest);
    }
    function reset() {
      yaw = defaultYaw;
      pitch = 0;
      drag = null;
      choose(0, false);
      request();
    }
    function focusControl(id) {
      yaw = id > 4 ? 0.78 : defaultYaw;
      pitch = 0;
      choose(id);
      request();
    }
    function setMoreOpen(open) {
      extraGroup.hidden = !open;
      more.setAttribute('aria-expanded', String(open));
    }
    function selectProfile(button) {
      selectedProfile = button.dataset.v3Profile;
      const voice = voiceProfiles.includes(button);
      const mode = button.getAttribute('aria-label');
      if (voice) lastVoiceProfile = selectedProfile;
      for (const option of profiles) option.setAttribute('aria-pressed', String(option === button));
      more.toggleAttribute('data-selected', !voice);
      more.setAttribute('aria-label', voice ? '更多档位' : '更多档位，当前为 ' + mode.replace(' 按键示例', ''));
      if (!voice && !extraGroup.hidden) more.focus();
      setMoreOpen(false);
      showScreenIcon(button);
      active = 0;
      focusControl(1);
      if (!voice) {
        const following = selectedProfile === 'zko' ? '，跟随 ' + (lastVoiceProfile === 'wechat' ? '微信' : 'Typeless') : '';
        status.textContent = mode + following + '。' + status.textContent;
      }
    }
    function bindCanvas() {
      canvas.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch, moved: false };
        canvas.setPointerCapture(event.pointerId);
      });
      canvas.addEventListener('pointermove', (event) => {
        if (!drag) {
          if (event.pointerType !== 'touch') pointAt(event);
          return;
        }
        if (drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.x,
          dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        yaw = drag.yaw - (dx * 2 * Math.PI) / canvas.clientWidth;
        pitch = Math.max(-0.68, Math.min(0.68, drag.pitch + (dy * 2.2) / canvas.clientHeight));
        choose(0, false);
        request();
      });
      canvas.addEventListener('pointerup', (event) => {
        if (!drag || drag.id !== event.pointerId) return;
        const moved = drag.moved;
        drag = null;
        if (!moved) pointAt(event);
        request();
      });
      canvas.addEventListener('lostpointercapture', () => {
        if (!drag) return;
        drag = null;
        choose(0, false);
        request();
      });
      canvas.addEventListener('pointerleave', (event) => {
        if (!drag && event.pointerType !== 'touch') choose(0, false);
      });
      canvas.addEventListener('keydown', (event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (/^[1-6]$/.test(event.key)) focusControl(Number(event.key));
        else if (event.key === 'Home') reset();
        else if (event.key === 'Escape') choose(0, false);
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          yaw += event.key === 'ArrowRight' ? -0.24 : 0.24;
          choose(0, true);
          request();
        } else return;
        event.preventDefault();
      });
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        drag = null;
        useSoftware();
        bindCanvas();
        request();
      });
    }

    bindCanvas();
    more.addEventListener('click', () => setMoreOpen(extraGroup.hidden));
    toolbar.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || extraGroup.hidden) return;
      event.preventDefault();
      more.focus();
      setMoreOpen(false);
    });
    for (const button of profiles) {
      button.addEventListener('click', () => selectProfile(button));
      button.addEventListener('keydown', (event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const voice = voiceProfiles.includes(button);
        const group = voice ? voiceProfiles : extraProfiles;
        const step = event.key === 'ArrowLeft' ? -1 : 1;
        const index = Math.max(0, Math.min(group.length - 1, group.indexOf(button) + step));
        const next = group[index];
        event.preventDefault();
        next.focus();
        if (voice) selectProfile(next);
      });
    }
    toolbar.querySelector('[data-v3-reset]').addEventListener('click', reset);
    document.addEventListener('pointerdown', (e) => {
      if (!extraGroup.hidden && !more.contains(e.target) && !extraGroup.contains(e.target)) setMoreOpen(false);
      if (show && !figure.contains(e.target)) choose(0, false);
    });
    figure.addEventListener('focusout', (e) => {
      if (!drag && !figure.contains(e.relatedTarget)) choose(0, false);
    });
    new ResizeObserver(request).observe(root);
    showScreenIcon(profiles.find(button => button.dataset.v3Profile === selectedProfile));
    draw();
    poster.hidden = true;
    canvas.hidden = false;
    figure.querySelector('[data-v3-fallback]').hidden = true;
    toolbar.hidden = false;
  }

  fetch(url)
    .then((response) => {
      if (!response.ok) throw Error('V3 unavailable');
      return response.arrayBuffer();
    })
    .then(unpack)
    .then(connect)
    .catch(() => {
      // The static poster and setup guide stay usable when the model is unavailable.
      root.querySelector('canvas').hidden = true;
      screen.hidden = true;
      labels.hidden = true;
      toolbar.hidden = true;
      poster.hidden = false;
      figure.querySelector('[data-v3-fallback]').hidden = false;
      figure.querySelector('[data-v3-fallback-message]').textContent = '3D 预览暂不可用';
      status.textContent = '3D 预览暂不可用。可以查看文字键位。';
    });
})();
