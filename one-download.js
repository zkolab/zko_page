// Progressive enhancement. The original links always point to the complete
// installers. Only a release's static HTML supplies part lengths and hashes.
(() => {
  'use strict';
  const root = document.getElementById('one-download');
  const menu = root?.querySelector('[data-one-download-menu]');
  const summary = menu?.querySelector('summary');
  if (!summary || !window.isSecureContext || !window.crypto?.subtle?.digest ||
      !window.fetch || !window.AbortController || !window.ReadableStream?.prototype.getReader ||
      !window.Blob || !window.URL?.createObjectURL || !window.URL.revokeObjectURL ||
      !('download' in document.createElement('a'))) return;

  // Keep a native save link on Safari and mobile browsers so the actual
  // download can start in a fresh user gesture, even after a long transfer.
  const ua = navigator.userAgent;
  const manualSave = navigator.userAgentData?.mobile || /iPhone|iPad|iPod|Android|Mobile/i.test(ua) ||
      (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1) ||
      (/AppleWebKit/i.test(ua) && !/Chrom(?:e|ium)\//i.test(ua));
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return;

  const MiB = 1024 * 1024;
  const maxLinks = 64 * 1024;
  const timeout = 15000;
  let current, hideTimer, previous, previousTime;

  function release(link) {
    const url = new URL(link.href);
    const path = /^\/downloads\/(one-(mac-)?v(\d+\.\d+\.\d+-preview\.\d+))\/([^/]+)$/.exec(url.pathname);
    if (!path || !['https://zkolab.com', 'https://www.zkolab.com'].includes(url.origin) ||
        url.username || url.password || url.search || url.hash) return;
    const [, tag, mac, version, filename] = path;
    const suffix = mac ? 'macOS-arm64-adhoc.dmg' : 'Windows-x64-Setup-unsigned.exe';
    if (filename !== 'ZKOLAB-One-' + version + '-' + suffix || filename !== link.download ||
        !link.matches(mac ? '[data-one-mac-installer]' : '[data-one-installer]')) return;
    const parts = JSON.parse(link.dataset.oneParts);
    if (!Array.isArray(parts) || !parts.length || parts.length > 8) return;
    let bytes = 0;
    for (const part of parts) {
      if (!Number.isSafeInteger(part?.bytes) || part.bytes <= 0 || part.bytes > 90 * MiB ||
          typeof part.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(part.sha256)) return;
      bytes += part.bytes;
    }
    if (bytes > 512 * MiB) return;
    return { tag, filename, href: url.href, parts, bytes, platform: mac ? 'macOS' : 'Windows' };
  }

  const panel = document.createElement('div');
  panel.dataset.oneTransfer = '';
  panel.hidden = true;
  Object.assign(panel.style, { marginTop: '.7rem', maxWidth: '26rem', fontSize: '.88rem', color: 'var(--muted)' });
  const line = document.createElement('div');
  Object.assign(line.style, { display: 'flex', alignItems: 'center', gap: '.65rem' });
  const detail = document.createElement('div');
  Object.assign(detail.style, { display: 'flex', flexWrap: 'wrap', gap: '.1rem .65rem', minWidth: '0' });
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const amount = document.createElement('span');
  Object.assign(amount.style, { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' });
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'text-button';
  cancel.textContent = '取消';
  Object.assign(cancel.style, { marginInlineStart: 'auto', minHeight: '40px', flexShrink: '0' });
  const progress = document.createElement('progress');
  Object.assign(progress.style, { display: 'block', width: '100%', height: '10px', accentColor: 'var(--mint)' });
  const save = document.createElement('a');
  save.hidden = true;
  save.className = 'button';
  save.referrerPolicy = 'no-referrer';
  save.style.flexShrink = '0';
  save.dataset.oneSave = '';
  detail.append(status, amount);
  line.append(detail, cancel, save);
  panel.append(line, progress);
  root.append(panel);

  function expire() {
    clearTimeout(hideTimer);
    if (save.protocol === 'blob:') URL.revokeObjectURL(save.href);
    save.removeAttribute('href');
    save.hidden = true;
    panel.hidden = true;
  }

  function trigger(href, filename) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.target = '_self';
    a.referrerPolicy = 'no-referrer';
    a.hidden = true;
    document.body.append(a);
    try { a.click(); } finally { a.remove(); }
  }

  function finish(job, result, href) {
    if (current !== job) return;
    current = null;
    clearTimeout(job.timer);
    job.controller.abort();
    summary.removeAttribute('aria-disabled');
    const restore = document.activeElement === cancel;
    amount.hidden = cancel.hidden = progress.hidden = true;
    if (result === 'ready') {
      status.textContent = '文件已就绪，3 分钟内可保存';
      save.download = job.filename;
      save.href = href;
      save.textContent = '保存 ' + job.platform + ' 版';
      save.hidden = false;
      if (restore) save.focus({ preventScroll: true });
      hideTimer = setTimeout(expire, 180000);
      return;
    }
    if (restore) summary.focus({ preventScroll: true });
    if (result === 'leave') {
      panel.hidden = true;
      return;
    }
    if (result === 'cancel') {
      status.textContent = '已取消下载';
    } else {
      previous = job.filename;
      previousTime = Date.now();
      status.textContent = result === 'save'
        ? job.platform + ' 版已交给浏览器保存'
        : '正在通过官网直接下载 ' + job.platform + ' 版';
      if (result === 'fallback') {
        trigger(job.href, job.filename);
        if (manualSave) {
          save.download = job.filename;
          save.href = job.href;
          save.textContent = '未开始？点此保存';
          save.hidden = false;
          hideTimer = setTimeout(expire, 30000);
          return;
        }
      }
    }
    hideTimer = setTimeout(() => { panel.hidden = true; }, 6000);
  }

  function watch(job) {
    if (current !== job) throw Error();
    clearTimeout(job.timer);
    // An unresolved fetch, stalled stream or stuck digest must not hold the UI
    // forever. The identity check also discards late results after cancellation.
    job.timer = setTimeout(() => finish(job, 'fallback'), timeout);
  }

  function renderProgress(job) {
    const percent = Math.min(99, Math.floor(100 * job.received / job.bytes));
    if (job.percent === percent) return;
    job.percent = percent;
    progress.value = percent;
    amount.textContent = percent + '% · ' + Math.round(job.received / MiB) + ' / ' + Math.round(job.bytes / MiB) + ' MB';
  }

  async function read(job, url, part) {
    watch(job);
    const response = await fetch(url, {
      signal: job.controller.signal, mode: part ? 'cors' : 'same-origin', credentials: 'omit',
      cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
    });
    if (current !== job || response.status !== 200 || !response.body || response.redirected ||
        (response.url && response.url !== url)) throw Error();
    const limit = part ? part.bytes : maxLinks;
    const length = response.headers.get('content-length');
    if (part && length !== null && length !== String(limit)) throw Error();
    const data = new Uint8Array(limit);
    const reader = response.body.getReader();
    let position = 0, checkpoint = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (current !== job) throw Error();
        if (done) break;
        if (position + value.byteLength > limit) throw Error();
        data.set(value, position);
        position += value.byteLength;
        if (part) {
          job.received += value.byteLength;
          renderProgress(job);
          if (position - checkpoint >= 8192) {
            checkpoint = position;
            watch(job);
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
    if (part && position !== limit) throw Error();
    return data.subarray(0, position);
  }

  async function links(job) {
    const endpoint = new URL('/one-release/links/' + job.tag, location.origin);
    const payload = await read(job, endpoint.href);
    const { parts } = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payload));
    if (!Array.isArray(parts) || parts.length !== job.parts.length) throw Error();
    return parts.map(part => {
      const href = part?.url;
      if (typeof href !== 'string' || !href.startsWith('https://foruda.gitee.com/') ||
          /[\s\\#]/.test(href)) throw Error();
      const url = new URL(href);
      if (url.origin !== 'https://foruda.gitee.com' || url.username || url.password) throw Error();
      return url.href;
    });
  }

  async function download(job) {
    const urls = await links(job);
    const blobs = [];
    for (const [i, part] of job.parts.entries()) {
      const bytes = await read(job, urls[i], part);
      watch(job);
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      if (current !== job || Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('') !== part.sha256)
        throw Error();
      // Copy one verified part into Blob storage before reading the next one.
      blobs.push(new Blob([bytes]));
    }
    const file = new Blob(blobs, { type: 'application/octet-stream' });
    if (current !== job || file.size !== job.bytes) throw Error();
    const href = URL.createObjectURL(file);
    if (manualSave) return finish(job, 'ready', href);
    try { trigger(href, job.filename); }
    finally { setTimeout(() => URL.revokeObjectURL(href), 60000); }
    finish(job, 'save');
  }

  cancel.addEventListener('click', () => { if (current) finish(current, 'cancel'); });
  window.addEventListener('pagehide', () => {
    if (current) finish(current, 'leave');
    expire();
  });
  summary.addEventListener('click', event => {
    if (!current) return;
    event.preventDefault();
    cancel.focus({ preventScroll: true });
  });
  menu.addEventListener('click', event => {
    const link = event.target.closest('a.one-installer[data-one-parts]');
    if (!link || event.defaultPrevented || !event.isTrusted || event.button !== 0 || event.altKey ||
        event.shiftKey || event.ctrlKey || event.metaKey || link.target && link.target !== '_self') return;
    if (current || (previous === link.download && Date.now() - previousTime < 1500)) {
      event.preventDefault();
      return;
    }
    if (navigator.connection?.saveData || /^(slow-)?2g$/.test(navigator.connection?.effectiveType)) return;
    let info;
    try { info = release(link); } catch { return; }
    if (!info) return;
    const job = { ...info, controller: new AbortController(), received: 0 };
    event.preventDefault();
    current = job;
    expire();
    menu.open = false;
    summary.setAttribute('aria-disabled', 'true');
    status.textContent = '正在下载 ' + job.platform + ' 版';
    cancel.setAttribute('aria-label', '取消下载 ' + job.platform + ' 版');
    progress.setAttribute('aria-label', job.platform + ' 版下载进度');
    progress.max = 100;
    renderProgress(job);
    panel.hidden = amount.hidden = cancel.hidden = progress.hidden = false;
    if (event.detail === 0) cancel.focus({ preventScroll: true });
    download(job).catch(() => finish(job, 'fallback'));
  });
})();
