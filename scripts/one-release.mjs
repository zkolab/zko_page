import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = new URL('../', import.meta.url);
const github = 'https://github.com/zkolab/zko_page/releases';
const officialHosts = new Set(['zkolab.com', 'www.zkolab.com']);
const rangeBytes = 32;
const previewVersion = /^\d+\.\d+\.\d+-preview\.\d+$/;

function checksumUrl(installerUrl) {
  return new URL('SHA256SUMS.txt', installerUrl).href;
}

export function validateRelease(release) {
  const { version, tag, filename, bytes, sha256 } = release;
  if (typeof version !== 'string' || !previewVersion.test(version) ||
      tag !== 'one-v' + version || filename !== `ZKOLAB-One-${version}-Windows-x64-Setup-unsigned.exe` ||
      !Number.isSafeInteger(bytes) || bytes < rangeBytes || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
    throw Error('Invalid Windows release metadata.');
  }
  validateRoutes(release);
  return release;
}

function validateMacRelease(release) {
  const { version, tag, filename, arch, bytes, sha256 } = release ?? {};
  if (typeof version !== 'string' || !previewVersion.test(version) || arch !== 'arm64' || tag !== 'one-mac-v' + version ||
      filename !== `ZKOLAB-One-${version}-macOS-${arch}-adhoc.dmg` ||
      !Number.isSafeInteger(bytes) || bytes < rangeBytes || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
    throw Error('Invalid macOS release metadata.');
  }
  const routes = release.routes === undefined ? [{ id: 'github', url: `${github}/download/${tag}/${filename}` }] : release.routes;
  const candidate = { ...release, routes };
  validateRoutes(candidate);
  return candidate;
}

function validateRoutes({ tag, filename, routes, parts, bytes }) {
  if (!Array.isArray(routes) || !routes.length || routes.length > 2 || new Set(routes.map(({ id }) => id)).size !== routes.length) {
    throw Error('Configure a primary download route and at most one distinct backup.');
  }
  if (parts !== undefined && (!Array.isArray(parts) || !parts.length || parts.length > 8 ||
      parts.some(part => !Number.isSafeInteger(part?.bytes) || part.bytes <= 0 || part.bytes > 90 * 1024 ** 2 ||
        typeof part.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(part.sha256) || Object.keys(part).length !== 2) ||
      parts.reduce((size, part) => size + part.bytes, 0) !== bytes || bytes > 512 * 1024 ** 2)) {
    throw Error('Invalid release parts.');
  }
  for (const route of routes) {
    const url = new URL(route.url);
    const fixed = url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && !url.port &&
      url.pathname.endsWith('/' + filename) && /^[\w./:-]+$/.test(route.url);
    const knownDestination = route.id === 'official'
      ? officialHosts.has(url.hostname) && url.pathname === `/downloads/${tag}/${filename}`
      : route.id === 'gitee'
        ? url.hostname === 'gitee.com' && url.pathname.split('/').slice(3).join('/') === `releases/download/${tag}/${filename}`
        : route.id === 'github' && route.url === `${github}/download/${tag}/${filename}`;
    if (!fixed || !knownDestination) throw Error('Invalid download route: ' + route.id);
  }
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

function platformItem({ version, filename, bytes, routes, parts }, platform, label, attribute) {
  const [releaseVersion, build] = version.split('-preview.');
  const [primary, backup] = routes;
  const size = Math.round(bytes / 1024 ** 2);
  const chunks = parts && primary.id === 'official' ? ` data-one-parts='${JSON.stringify(parts)}'` : '';
  const item = [
    `<li data-one-platform="${platform}">`,
    `  <a class="one-installer" ${attribute} href="${primary.url}" download="${filename}" rel="noopener noreferrer"${chunks}>`,
    `    <strong>下载 ${label} 版</strong>`,
    `    <span class="release-meta">${releaseVersion} · 构建 ${build} · 约 ${size} MB</span>`,
    '  </a>',
  ];
  if (backup) {
    item.push(`  <a class="one-installer-backup" data-one-installer-fallback href="${backup.url}" download="${filename}" rel="noopener noreferrer" aria-label="${label} 版备用下载">备用下载</a>`);
  }
  return [...item, '</li>'];
}

export function syncPages(release, index, guide) {
  index = replaceBlock(index, 'installer', platformItem(validateRelease(release), 'windows', 'Windows', 'data-one-installer'));
  return { 'index.html': index, 'one-guide.html': guide };
}

export function syncMacPages(release, index, guide) {
  const candidate = release === undefined ? undefined : validateMacRelease(release);
  const item = candidate ? platformItem(candidate, 'macos', 'macOS', 'data-one-mac-installer') : [];
  index = replaceBlock(index, 'mac-installer', item);
  guide = replaceBlock(guide, 'mac-guide-link', candidate ? ['<a class="button" href="#macos">macOS 上手指南</a>'] : []);
  guide = replaceBlock(guide, 'mac-guide', candidate ? [
    '<section class="section" aria-label="macOS 上手指南">',
    '  <details class="disclosure" id="macos">',
    '    <summary>macOS 安装与使用</summary>',
    '    <div class="detail-content">',
    '      <p>支持配备 Apple 芯片、运行 macOS 14 或更新版本的 Mac。请在「关于本机」核对芯片与系统版本，再<a href="index.html#one-download">下载 macOS 版</a>。</p>',
    '      <p>打开 DMG，把 ZKOLAB One 拖入「应用程序」。安装包采用本地签名，尚未经过 Apple 公证。如果系统拒绝打开，请停止安装。<a href="https://support.apple.com/zh-cn/102445" target="_blank" rel="noopener noreferrer">Apple 安全说明</a></p>',
    '      <p>登录 ZKO 账户并有可用额度后，可在内置聊天中发送在线任务。</p>',
    '      <h3 id="mac-practice">语音练习</h3>',
    '      <p>在左侧栏打开「ZKOLAB」。练习页可打开已识别且版本受支持的微信或 Typeless。如果微信提示更新，先更新并确认能在微信设置里找到语音输入。把光标放进练习框，用电脑键盘触发听写、输入文字或粘贴图片，再按 <kbd>Return</kbd> 发送到本地练习区。此练习无需配对手柄，也不消耗模型额度。</p>',
    '      <p>Typeless 的 Mac 听写默认使用 <kbd>Fn</kbd>。手柄无法发送 <kbd>Fn</kbd>，请先在 Typeless 中添加外接键盘快捷键，再把相同组合写入手柄第一键。微信请以当前版本的语音输入设置为准，有点按选项时按一次开始，再按一次结束。暂时找不到合适的快捷键时，可用「系统听写」。</p>',
    '      <h3 id="mac-handle">配置手柄</h3>',
    '      <p>在 Mac 蓝牙设置里配对 V3，核对设备编号。连接后可查看电量、固件版本和当前档位。只有固件为 0.3.84 或 0.3.85、One 显示「手柄键盘已连接」（HID 就绪）并完整读回设备配置时，才可在支持的档位编辑四键、切换档位、调整滚轮范围或同步时间。</p>',
    '      <p>核对设备和档位后，手动确认每次改动，等 One 读回结果再继续。键盘未连上或读回不一致时，先重新连接或点「重新读取」。旧固件在蓝牙键盘连接后仍可按现有键位使用。</p>',
    '      <p>选中 Typeless 或 ZKO 档，打开「自定义四键」。如果 One 能识别并写入 Typeless 的口述、翻译和问答三组快捷键，就会显示导入选项。导入后先核对，再确认写入。</p>',
    '    </div>',
    '  </details>',
    '</section>',
  ] : []);
  return { 'index.html': index, 'one-guide.html': guide };
}

function signedReleaseAsset(url, original) {
  return url.origin === 'https://release-assets.githubusercontent.com' && !url.username && !url.password &&
    !url.hash && url.pathname.startsWith('/github-production-release-asset/1299526911/') &&
    url.searchParams.get('rscd')?.endsWith(original.pathname.split('/').at(-1));
}

async function download(url, headers = {}, fetcher = fetch) {
  const origin = new URL(url);
  const official = officialHosts.has(origin.hostname);
  const options = {
    credentials: 'omit',
    redirect: official ? 'manual' : 'follow',
    headers: { 'Accept-Encoding': 'identity', ...headers },
    signal: AbortSignal.timeout(300_000),
  };
  const response = await fetcher(url, options);
  if (!official || response.status !== 302) return response;
  await response.body?.cancel();
  const target = new URL(response.headers.get('location') || '/', origin);
  const stable = github + '/download/' + origin.pathname.slice('/downloads/'.length);
  if (target.href !== stable && !signedReleaseAsset(target, origin)) throw Error('Unexpected release redirect.');
  return fetcher(target.href, { ...options, redirect: target.href === stable ? 'follow' : 'error' });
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
  if (response.url && officialHosts.has(new URL(url).hostname) && response.url !== url &&
      !signedReleaseAsset(new URL(response.url), new URL(url))) {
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
  if (release.arch !== 'arm64' && prefix.toString('ascii', 0, 2) !== 'MZ') throw Error('Missing Windows installer header.');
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
  if (prefix.length !== rangeBytes) throw Error('Range returned a partial prefix.');
  if (release.arch !== 'arm64' && prefix.toString('ascii', 0, 2) !== 'MZ') throw Error('Range did not return the Windows installer header.');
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

export async function verifyRelease(metadata, { routeId, localInstaller, fetcher = fetch } = {}) {
  const release = metadata.arch === 'arm64' ? validateMacRelease(metadata) : validateRelease(metadata);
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
    args, allowPositionals: true, options: { 'local-installer': { type: 'string' }, platform: { type: 'string' } },
  });
  const [command, routeId] = positionals;
  const localInstaller = values['local-installer'];
  const platform = values.platform ?? 'windows';
  if (positionals.length > 2 || !['check', 'sync', 'verify'].includes(command) ||
      !['windows', 'macos'].includes(platform) || (command !== 'verify' && (routeId || localInstaller || values.platform))) {
    throw Error('Usage: node scripts/one-release.mjs check|sync|verify [route-id] [--platform windows|macos] [--local-installer <path>]');
  }
  if (command === 'verify') {
    const release = JSON.parse(await readFile(new URL(`releases/one-${platform}.json`, root), 'utf8'));
    for (const id of await verifyRelease(release, { routeId, localInstaller })) {
      console.log(`${id}: anonymous GET, Range, ${release.bytes} bytes and SHA-256 verified`);
    }
    return;
  }
  const release = JSON.parse(await readFile(new URL('releases/one-windows.json', root), 'utf8'));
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
