import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = new URL('../', import.meta.url);
const github = 'https://github.com/zkolab/zko_page/releases';
const officialHosts = new Set(['zkolab.com', 'www.zkolab.com']);
const routeLabels = { official: '官网直链', gitee: 'Gitee', github: 'GitHub' };
const rangeBytes = 32;
const previewVersion = /^\d+\.\d+\.\d+-preview\.\d+$/;

function checksumUrl(installerUrl) {
  return new URL('SHA256SUMS.txt', installerUrl).href;
}

export function validateRelease(release) {
  const { version, tag, filename, bytes, sha256, routes } = release;
  if (typeof version !== 'string' || !previewVersion.test(version) ||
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
      ? officialHosts.has(url.hostname) && url.pathname === `/downloads/${tag}/${filename}`
      : route.id === 'gitee'
        ? url.hostname === 'gitee.com' && url.pathname.includes('/releases/download/' + tag + '/')
        : route.id === 'github' && route.url === `${github}/download/${tag}/${filename}`;
    if (!fixed || !knownDestination) throw Error('Invalid download route: ' + route.id);
  }
  if (routes.length > 1 && routes.map(({ id }) => id).join(',') !== 'github,official') {
    throw Error('Use GitHub first and the official route second for a dual-source release.');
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
    meta: [`<p class="release-meta"><span>Windows x64 · ${version}</span> <span>约 ${Math.round(bytes / 1024 ** 2)} MB</span></p>`],
    routes: backups.length
      ? [`<p>当前线路为 ${routeLabels[primary.id]}。下载较慢或中断时，可手动选择以下备用线路。</p>`,
         '<ul aria-label="备用下载线路">',
         ...backups.map(({ id, url }) => `  <li><a data-one-installer-fallback href="${url}" download="${filename}" rel="noopener noreferrer">${routeLabels[id]}备用下载</a> · <a href="${checksumUrl(url)}" target="_blank" rel="noopener noreferrer">官网 SHA256SUMS.txt <span aria-hidden="true">↗</span></a></li>`),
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

export function syncMacPages(release, index, guide) {
  const blocks = {
    'mac-installer': [],
    'mac-meta': [],
    'platform-note': ['<span>请在 Windows 电脑上安装。</span>'],
    'mac-integrity': [],
  };
  const guideBlocks = { 'mac-guide-link': [], 'mac-guide': [] };
  if (release !== undefined) {
    const { version, tag, filename, arch, bytes, sha256 } = release ?? {};
    if (typeof version !== 'string' || !previewVersion.test(version) || arch !== 'arm64' || tag !== 'one-mac-v' + version ||
        filename !== `ZKOLAB-One-${version}-macOS-${arch}-adhoc.dmg` ||
        !Number.isSafeInteger(bytes) || bytes < rangeBytes || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
      throw Error('Invalid macOS release metadata.');
    }
    const installer = `${github}/download/${tag}/${filename}`;
    blocks['mac-installer'] = [
      `<a class="button" data-one-mac-installer href="${installer}" download="${filename}" rel="noopener noreferrer">下载 macOS 预览版 <span aria-hidden="true">↓</span></a>`,
    ];
    blocks['mac-meta'] = [
      `<p class="release-meta"><span>Apple 芯片 · macOS 14+</span> <span>${version}</span> <span>约 ${Math.round(bytes / 1024 ** 2)} MB</span></p>`,
    ];
    blocks['platform-note'] = ['<span>语音练习与手柄配置请用 Windows。</span>'];
    blocks['mac-integrity'] = [
      '<h3>macOS 安装包校验</h3>',
      `<p>DMG 大小为 ${bytes.toLocaleString('en-US')} 字节。</p>`,
      `<p><code class="checksum" id="one-mac-sha256">${sha256}</code></p>`,
      '<div class="inline-actions" data-copy-group>',
      '  <button class="text-button" type="button" data-copy-source="one-mac-sha256" data-copy-success="macOS 校验值已复制。" hidden>复制 macOS 校验值</button>',
      `  <a href="${checksumUrl(installer)}" target="_blank" rel="noopener noreferrer">macOS SHA256SUMS.txt <span aria-hidden="true">↗</span></a>`,
      '  <p class="download-copy-status" role="status" data-copy-feedback></p>',
      '</div>',
      '<p><a href="one-guide.html#macos">查看 macOS 安装与校验步骤</a></p>',
    ];
    guideBlocks['mac-guide-link'] = ['<a class="button" href="#macos">macOS 上手指南</a>'];
    guideBlocks['mac-guide'] = [
      '<section class="section" aria-label="macOS 上手指南">',
      '  <details class="disclosure" id="macos">',
      '    <summary>macOS 安装与使用</summary>',
      '    <div class="detail-content">',
      '      <p>此预览版适用于配备 Apple 芯片（Apple Silicon）、运行 macOS 14.0 或更新版本的 Mac，已在 macOS 14.5 上验证。Intel Mac 暂无对应预览包。请在「关于本机」核对后<a href="index.html#one-download">下载 macOS 预览包</a>。</p>',
      '      <p>在安装包所在文件夹打开终端，运行下方命令，并与<a href="index.html#one-mac-sha256">官网的 macOS 校验值</a>逐字核对。</p>',
      `      <pre><code>shasum -a 256 '${filename}'</code></pre>`,
      '      <p>核对后打开 DMG，将 ZKOLAB One 拖入「应用程序」。此预览版采用本地签名，尚未经过 Apple 公证。如果系统拒绝打开，请停止安装。<a href="https://support.apple.com/zh-cn/102445" target="_blank" rel="noopener noreferrer">Apple 安全说明</a></p>',
      '      <p>Mac 上可使用内置聊天，登录 ZKO 账户并有可用额度后可发送在线任务。通过低功耗蓝牙（BLE）连接 V3 后，可以只读查看电量、固件版本和当前档位。</p>',
      '      <p>USB 功能、写入手柄配置、时间同步、微信与 Typeless 语音练习以及工具安装仅在 Windows 提供。</p>',
      '    </div>',
      '  </details>',
      '</section>',
    ];
  }
  for (const [name, lines] of Object.entries(blocks)) index = replaceBlock(index, name, lines);
  for (const [name, lines] of Object.entries(guideBlocks)) guide = replaceBlock(guide, name, lines);
  return { 'index.html': index, 'one-guide.html': guide };
}

function download(url, headers = {}, fetcher = fetch) {
  return fetcher(url, {
    credentials: 'omit',
    redirect: officialHosts.has(new URL(url).hostname) ? 'error' : 'follow',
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

function requireResponse(response, status, url) {
  if (response.status !== status || !response.body || (response.url && new URL(response.url).protocol !== 'https:')) {
    if (response.body) void response.body.cancel().catch(() => {});
    throw Error(`Expected HTTPS HTTP ${status}, received ${response.status}.`);
  }
  if (response.url && officialHosts.has(new URL(url).hostname) && response.url !== url) {
    void response.body.cancel().catch(() => {});
    throw Error('Official download or checksum URL changed unexpectedly.');
  }
}

async function verifyChecksums(release, url, fetcher) {
  const response = await download(url, {}, fetcher);
  requireResponse(response, 200, url);
  const lines = (await readBounded(response, 16_384)).toString('utf8').split(/\r?\n/);
  const entries = lines.map(line => line.trim().split(/\s+/))
    .filter(([, file]) => file === release.filename || file === '*' + release.filename);
  if (entries.length !== 1 || entries[0].length !== 2 || entries[0][0].toLowerCase() !== release.sha256) {
    throw Error('SHA256SUMS.txt does not match this release.');
  }
}

async function verifyInstaller(release, body) {
  const hash = createHash('sha256');
  const prefix = Buffer.alloc(rangeBytes);
  let bytes = 0;
  for await (const chunk of body) {
    if (bytes < rangeBytes) prefix.set(chunk.subarray(0, rangeBytes - bytes), bytes);
    bytes += chunk.length;
    if (bytes > release.bytes) throw Error('Full download exceeds expected size.');
    hash.update(chunk);
  }
  if (bytes !== release.bytes || hash.digest('hex') !== release.sha256) {
    throw Error('Full download length or SHA-256 differs from the manifest.');
  }
  if (prefix.toString('ascii', 0, 2) !== 'MZ') throw Error('Missing Windows installer header.');
  return prefix;
}

export async function verifyRoute(release, url, fetcher = fetch) {
  const partial = await download(url, { Range: `bytes=0-${rangeBytes - 1}` }, fetcher);
  requireResponse(partial, 206, url);
  if (partial.headers.get('content-range') !== `bytes 0-${rangeBytes - 1}/${release.bytes}`) {
    void partial.body.cancel().catch(() => {});
    throw Error('Unexpected Content-Range.');
  }
  const prefix = await readBounded(partial, rangeBytes);
  if (prefix.length !== rangeBytes || prefix.toString('ascii', 0, 2) !== 'MZ') {
    throw Error('Range did not return the Windows installer header.');
  }
  const full = await download(url, {}, fetcher);
  requireResponse(full, 200, url);
  const length = full.headers.get('content-length');
  if (length !== null && length !== String(release.bytes)) {
    void full.body.cancel().catch(() => {});
    throw Error('Unexpected Content-Length.');
  }
  const fullPrefix = await verifyInstaller(release, full.body);
  if (!fullPrefix.equals(prefix)) throw Error('Range bytes do not match the full installer.');
}

export async function verifyRelease(release, { routeId, localInstaller, fetcher = fetch } = {}) {
  validateRelease(release);
  const routes = routeId ? release.routes.filter(({ id }) => id === routeId) : release.routes;
  if (!routes.length) throw Error('Unknown route: ' + routeId);
  if (routes.length > 1 && !localInstaller) throw Error('Use --local-installer to verify both download sources against the local installer.');
  if (localInstaller) {
    try {
      await verifyInstaller(release, createReadStream(localInstaller));
    } catch (error) {
      throw Error('Local installer: ' + error.message);
    }
  }
  if (!routeId && !routes.some(({ id }) => id === 'github')) {
    await verifyChecksums(release, `${github}/download/${release.tag}/SHA256SUMS.txt`, fetcher);
  }
  const failures = [];
  for (const { id, url } of routes) {
    try {
      if (id === 'github' || id === 'official') await verifyChecksums(release, checksumUrl(url), fetcher);
      await verifyRoute(release, url, fetcher);
    } catch (error) {
      failures.push(`${id}: ${error.message}`);
    }
  }
  if (failures.length) throw Error(failures.join('\n'));
  return routes.map(({ id }) => id);
}

async function main(args) {
  const { positionals, values } = parseArgs({
    args, allowPositionals: true, options: { 'local-installer': { type: 'string' } },
  });
  const [command, routeId] = positionals;
  const localInstaller = values['local-installer'];
  if (positionals.length > 2 || !['check', 'sync', 'verify'].includes(command) ||
      (command !== 'verify' && (routeId || localInstaller))) {
    throw Error('Usage: node scripts/one-release.mjs check|sync|verify [route-id] [--local-installer <path>]');
  }
  const release = validateRelease(JSON.parse(await readFile(new URL('releases/one-windows.json', root), 'utf8')));
  if (command === 'verify') {
    for (const id of await verifyRelease(release, { routeId, localInstaller })) {
      console.log(`${id}: anonymous GET, Range, ${release.bytes} bytes and SHA-256 verified`);
    }
    return;
  }
  const files = ['index.html', 'one-guide.html'];
  const existing = await Promise.all(files.map(file => readFile(new URL(file, root), 'utf8')));
  const windows = syncPages(release, ...existing);
  const macManifest = await readFile(new URL('releases/one-macos.json', root), 'utf8').then(JSON.parse, (error) => {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  });
  const updated = syncMacPages(macManifest, windows['index.html'], windows['one-guide.html']);
  for (const [i, file] of files.entries()) {
    if (existing[i] === updated[file]) continue;
    if (command === 'check') throw Error(file + ' differs from the manifest. Run sync.');
    await writeFile(new URL(file, root), updated[file]);
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
