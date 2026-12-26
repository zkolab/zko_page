import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const github = 'https://github.com/zkolab/zko_page/releases';
const routeLabels = { official: '官网直链', gitee: 'Gitee', github: 'GitHub' };
const rangeBytes = 32;

export function validateRelease(release) {
  const { version, tag, filename, bytes, sha256, routes } = release;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+-preview\.\d+$/.test(version) ||
      tag !== 'one-v' + version || filename !== `ZKOLAB-One-${version}-Windows-x64-Setup-unsigned.exe` ||
      !Number.isSafeInteger(bytes) || bytes < rangeBytes || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
    throw Error('Invalid Windows release metadata.');
  }
  if (!Array.isArray(routes) || !routes.length || new Set(routes.map(({ id }) => id)).size !== routes.length) {
    throw Error('Configure one entry per verified download route.');
  }
  for (const route of routes) {
    const url = new URL(route.url);
    const fixed = url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && !url.port &&
      url.pathname.endsWith('/' + filename) && /^[\w./:-]+$/.test(route.url);
    const knownDestination = route.id === 'official'
      ? ['zkolab.com', 'www.zkolab.com'].includes(url.hostname)
      : route.id === 'gitee'
        ? url.hostname === 'gitee.com' && url.pathname.includes('/releases/download/' + tag + '/')
        : route.id === 'github' && route.url === `${github}/download/${tag}/${filename}`;
    if (!fixed || !knownDestination) throw Error('Invalid download route: ' + route.id);
  }
  if (routes.some(({ id }) => id === 'github') && routes.at(-1).id !== 'github') {
    throw Error('Put GitHub last when it is listed as a route.');
  }
  return release;
}

function replaceBlock(html, name, lines) {
  const start = new RegExp(`^([ \\t]*)<!-- one-release:${name} -->\\r?$\\n`, 'm').exec(html);
  const close = `<!-- /one-release:${name} -->`;
  const end = start && html.indexOf(start[1] + close, start.index + start[0].length);
  if (!start || end < 0) throw Error('Missing release marker: ' + name);
  const newline = start[0].endsWith('\r\n') ? '\r\n' : '\n';
  return html.slice(0, start.index + start[0].length) +
    lines.map(line => start[1] + line + newline).join('') + html.slice(end);
}

export function syncPages(release, index, guide) {
  const { version, tag, filename, bytes, sha256, routes } = validateRelease(release);
  const [primary, ...backups] = routes;
  const blocks = {
    installer: [
      `<a class="button primary" data-one-installer href="${primary.url}" download="${filename}" rel="noopener noreferrer">下载 Windows 预览版 <span aria-hidden="true">↓</span></a>`,
    ],
    meta: [`<p class="release-meta"><span>Windows x64 · ${version}</span> <span>约 ${Math.round(bytes / 1024 ** 2)} MB · 未签名</span></p>`],
    routes: backups.length
      ? [`<p>当前线路为 ${routeLabels[primary.id]}。下载较慢或中断时，可手动选择以下备用线路。</p>`,
         '<ul aria-label="备用下载线路">',
         ...backups.map(({ id, url }) => `  <li><a data-one-installer-fallback href="${url}" download="${filename}" rel="noopener noreferrer">${routeLabels[id]}备用下载</a></li>`),
         '</ul>']
      : [primary.id === 'github'
          ? '<p>当前线路为 GitHub。下载失败时，可从 GitHub 发布页的 Assets 重试同名安装包。</p>'
          : `<p>当前线路为 ${routeLabels[primary.id]}。下载中断时，可重试当前线路。</p>`],
    integrity: [
      `<p>安装包大小为 ${bytes.toLocaleString('en-US')} 字节。安装前请核对下列 SHA-256，校验不一致时请重新从发布页下载。</p>`,
      `<p><code class="checksum" id="one-sha256">${sha256}</code></p>`,
    ],
    'release-links': [
      `<a href="${github}/download/${tag}/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">SHA256SUMS.txt <span aria-hidden="true">↗</span></a>`,
      `<a href="${github}/tag/${tag}" target="_blank" rel="noopener noreferrer">GitHub 发布页 <span aria-hidden="true">↗</span></a>`,
    ],
  };
  for (const [name, lines] of Object.entries(blocks)) index = replaceBlock(index, name, lines);
  guide = replaceBlock(guide, 'verify-command', [
    `<pre><code>Get-FileHash -Algorithm SHA256 -LiteralPath '.\\${filename}'</code></pre>`,
  ]);
  return { 'index.html': index, 'one-guide.html': guide };
}

function download(url, headers = {}, fetcher = fetch) {
  return fetcher(url, {
    credentials: 'omit',
    headers: { 'Accept-Encoding': 'identity', ...headers },
    signal: AbortSignal.timeout(300_000),
  });
}

async function readBounded(response, limit) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > limit) throw Error('Response exceeds expected size.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
}

function requireResponse(response, status) {
  if (response.status !== status || !response.body || (response.url && new URL(response.url).protocol !== 'https:')) {
    if (response.body) void response.body.cancel().catch(() => {});
    throw Error(`Expected HTTPS HTTP ${status}, received ${response.status}.`);
  }
}

export async function verifyRoute(release, url, fetcher = fetch) {
  const partial = await download(url, { Range: `bytes=0-${rangeBytes - 1}` }, fetcher);
  requireResponse(partial, 206);
  if (partial.headers.get('content-range') !== `bytes 0-${rangeBytes - 1}/${release.bytes}`) {
    void partial.body.cancel().catch(() => {});
    throw Error('Unexpected Content-Range.');
  }
  const prefix = await readBounded(partial, rangeBytes);
  if (prefix.length !== rangeBytes || prefix.toString('ascii', 0, 2) !== 'MZ') {
    throw Error('Range did not return the Windows installer header.');
  }
  const full = await download(url, {}, fetcher);
  requireResponse(full, 200);
  const length = full.headers.get('content-length');
  if (length !== null && length !== String(release.bytes)) {
    void full.body.cancel().catch(() => {});
    throw Error('Unexpected Content-Length.');
  }
  const hash = createHash('sha256');
  const fullPrefix = Buffer.alloc(rangeBytes);
  let bytes = 0;
  for await (const chunk of full.body) {
    if (bytes < rangeBytes) fullPrefix.set(chunk.subarray(0, rangeBytes - bytes), bytes);
    bytes += chunk.length;
    if (bytes > release.bytes) throw Error('Full download exceeds expected size.');
    hash.update(chunk);
  }
  if (bytes !== release.bytes || hash.digest('hex') !== release.sha256) {
    throw Error('Full download length or SHA-256 differs from the manifest.');
  }
  if (!fullPrefix.equals(prefix)) throw Error('Range bytes do not match the full installer.');
}

async function main(command, routeId) {
  const release = validateRelease(JSON.parse(await readFile(new URL('releases/one-windows.json', root), 'utf8')));
  if (command === 'verify') {
    const routes = routeId ? release.routes.filter(({ id }) => id === routeId) : release.routes;
    if (!routes.length) throw Error('Unknown route: ' + routeId);
    if (!routeId) {
      const checksums = await download(`${github}/download/${release.tag}/SHA256SUMS.txt`);
      requireResponse(checksums, 200);
      const entries = (await readBounded(checksums, 16_384)).toString('utf8').split(/\r?\n/);
      if (!entries.some(line => {
        const [hash, file] = line.trim().split(/\s+/);
        return hash === release.sha256 && (file === release.filename || file === '*' + release.filename);
      })) throw Error('SHA256SUMS.txt does not match this release.');
    }
    const failures = [];
    for (const { id, url } of routes) {
      try {
        await verifyRoute(release, url);
        console.log(`${id}: anonymous GET, Range, ${release.bytes} bytes and SHA-256 verified`);
      } catch (error) {
        failures.push(`${id}: ${error.message}`);
      }
    }
    if (failures.length) throw Error(failures.join('\n'));
    return;
  }
  if (command !== 'check' && command !== 'sync') throw Error('Usage: node scripts/one-release.mjs check|sync|verify [route-id]');
  const files = ['index.html', 'one-guide.html'];
  const existing = await Promise.all(files.map(file => readFile(new URL(file, root), 'utf8')));
  const updated = syncPages(release, ...existing);
  for (const [i, file] of files.entries()) {
    if (existing[i] === updated[file]) continue;
    if (command === 'check') throw Error(file + ' differs from the manifest. Run sync.');
    await writeFile(new URL(file, root), updated[file]);
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv[2], process.argv[3]).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
