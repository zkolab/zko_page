import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { syncMacPages, syncPages, validateRelease, verifyRelease, verifyRoute } from '../scripts/one-release.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const release = JSON.parse(read('releases/one-windows.json'));
const macManifestPath = 'releases/one-macos.json';
const macRelease = existsSync(new URL('../' + macManifestPath, import.meta.url)) ? JSON.parse(read(macManifestPath)) : undefined;
const index = read('index.html');
const guide = read('one-guide.html');
const githubRoute = ({ tag, filename }) => ({
  id: 'github', url: `https://github.com/zkolab/zko_page/releases/download/${tag}/${filename}`,
});
const officialRoute = ({ tag, filename }) => ({
  id: 'official', url: `https://zkolab.com/downloads/${tag}/${filename}`,
});
const checksumsFor = ({ url }) => new URL('SHA256SUMS.txt', url).href;

function nextRelease({ bytes, sha256 } = release) {
  const version = release.version.replace(/\d+$/, number => String(Number(number) + 1));
  const metadata = {
    version, tag: 'one-v' + version, filename: `ZKOLAB-One-${version}-Windows-x64-Setup-unsigned.exe`, bytes, sha256,
  };
  return { ...metadata, routes: [githubRoute(metadata), officialRoute(metadata)] };
}

test('One release manifest produces the committed public download and verification markup', () => {
  assert.deepEqual(syncPages(release, index, guide), { 'index.html': index, 'one-guide.html': guide });
  assert.deepEqual(syncMacPages(macRelease, index, guide), { 'index.html': index, 'one-guide.html': guide });
  assert.throws(() => validateRelease({ ...release, tag: 'preview' }), /Invalid Windows release metadata/);
  assert.throws(() => validateRelease({
    ...release,
    routes: [{ id: 'official', url: `https://unverified.example/${release.filename}` }],
  }), /Invalid download route/);
});

test('part lengths, digests and combined size come from the audited release', () => {
  const candidate = nextRelease({ bytes: 96, sha256: 'a'.repeat(64) });
  const first = { bytes: 64, sha256: 'b'.repeat(64) };
  const last = { bytes: 32, sha256: 'c'.repeat(64) };
  validateRelease({ ...candidate, parts: [first, last] });
  for (const parts of [[], [first], [null], [first, { ...last, bytes: -1 }],
    [first, { ...last, sha256: 'x'.repeat(64) }], [first, { ...last, url: 'https://example.org' }],
    Array(12).fill({ ...first, bytes: 8 })]) {
    assert.throws(() => validateRelease({ ...candidate, parts }), /Invalid release parts/);
  }
});

test('the official installer never follows redirects to unexpected hosts, repositories or filenames', async () => {
  const url = officialRoute(release).url;
  const base = 'https://release-assets.githubusercontent.com/github-production-release-asset/';
  for (const location of ['https://example.org/' + release.filename,
    base + '100/asset?rscd=' + release.filename, base + '1299526911/asset?rscd=other.exe',
    githubRoute(release).url + '?untrusted']) {
    let calls = 0;
    await assert.rejects(verifyRoute(release, url, async (address, options) => {
      calls++;
      assert.equal(address, url);
      assert.equal(options.redirect, 'manual');
      return new Response(null, { status: 302, headers: { location } });
    }), /Unexpected release redirect/);
    assert.equal(calls, 1);
  }
});

test('an Apple Silicon release can use a separate mirror and keeps the Windows download intact', () => {
  const version = '0.0.0-preview.999';
  const candidate = {
    version, tag: 'one-mac-v' + version, filename: 'ZKOLAB-One-' + version + '-macOS-arm64-adhoc.dmg',
    arch: 'arm64', bytes: 209715200, sha256: 'a'.repeat(64),
  };
  const current = syncMacPages(undefined, index, guide);
  const pages = syncMacPages(candidate, current['index.html'], current['one-guide.html']);
  const home = pages['index.html'];
  const instructions = pages['one-guide.html'];
  assert.ok(home.includes('data-one-mac-installer href="' + githubRoute(candidate).url + '"'));
  assert.match(home, /0\.0\.0 · 构建 999 · 约 200 MB/);
  assert.doesNotMatch(home, /Apple 公证|Apple 芯片|id="one-mac-sha256"/);
  const macGuide = instructions.match(/<details\b[^>]*id="macos"[^>]*>([\s\S]*?)<\/details>/)[1];
  assert.match(macGuide, /Apple 芯片.*macOS 14 或更新版本/);
  assert.match(macGuide, /采用本地签名，尚未经过 Apple 公证.*如果系统拒绝打开，请停止安装.*Apple 安全说明/);
  assert.match(macGuide, /id="mac-practice"[\s\S]*版本受支持的微信或 Typeless/);
  assert.match(macGuide, /Typeless 或 ZKO 档[\s\S]*导入选项/);
  assert.match(macGuide, /电脑键盘触发听写、输入文字或粘贴图片，再按 <kbd>Return<\/kbd> 发送到本地练习区.*无需配对手柄/);
  assert.match(macGuide, /Typeless.*默认使用 <kbd>Fn<\/kbd>.*手柄无法发送 <kbd>Fn<\/kbd>.*添加外接键盘快捷键/);
  assert.match(macGuide, /微信.*当前版本.*有点按选项时按一次开始，再按一次结束.*系统听写/);
  assert.match(macGuide, /id="mac-handle"[\s\S]*0\.3\.84 或 0\.3\.85.*HID 就绪.*完整读回设备配置.*编辑四键、切换档位、调整滚轮范围或同步时间/);
  assert.match(macGuide, /手动确认每次改动，等 One 读回结果.*键盘未连上或读回不一致.*旧固件在蓝牙键盘连接后仍可按现有键位使用/);
  assert.doesNotMatch(macGuide, /只读|语音练习.*仅在 Windows|已.*实机验证|SHA-256|shasum|spctl|xattr/);
  assert.deepEqual(syncPages(release, home, instructions), pages);
  assert.deepEqual(syncMacPages(undefined, home, instructions), current);
  assert.doesNotMatch(current['index.html'], /data-one-mac-installer/);
  assert.doesNotMatch(current['one-guide.html'], /id="macos"/);
  const [primary, backup] = [officialRoute(candidate), githubRoute(candidate)];
  const mirrored = syncMacPages({ ...candidate, routes: [primary, backup] }, home, instructions)['index.html'];
  assert.ok(mirrored.includes('data-one-mac-installer href="' + primary.url + '"'));
  assert.ok(mirrored.includes('data-one-installer-fallback href="' + backup.url + '"'));
  for (const invalid of [
    { ...candidate, arch: 'x64' }, { ...candidate, tag: 'one-v' + version },
    { ...candidate, filename: candidate.filename.replace('arm64', 'x64') },
    { ...candidate, sha256: 'bad' }, { ...candidate, bytes: 0 }, null,
  ]) {
    assert.throws(() => syncMacPages(invalid, index, guide), /Invalid macOS release metadata/);
  }
});

test('each Windows route order is configurable and only the chosen links are rendered', () => {
  const candidate = nextRelease();
  const [github, official] = candidate.routes;
  const gitee = { id: 'gitee', url: 'https://gitee.com/a/b/releases/download/' + candidate.tag + '/' + candidate.filename };
  for (const routes of [[official, github], [gitee, github], [github, official]]) {
    const [primary, backup] = routes;
    const home = syncPages({ ...candidate, routes }, index, guide)['index.html'];
    assert.ok(home.includes('data-one-installer href="' + primary.url + '"'));
    assert.ok(home.includes('data-one-installer-fallback href="' + backup.url + '"'));
    assert.doesNotMatch(home, /SHA256SUMS\.txt/);
    assert.match(home, /aria-label="Windows 版备用下载">备用下载/);
  }
  assert.throws(() => validateRelease({ ...candidate, routes: [github, official, gitee] }), /at most one/);
  for (const url of [
    official.url.replace('zkolab.com', 'zkolab.com.example'),
    official.url.replace('https:', 'http:'),
    official.url.replace(candidate.tag, release.tag),
    official.url + '?version=' + candidate.version,
  ]) {
    assert.throws(() => validateRelease({ ...candidate, routes: [github, { ...official, url }] }), /Invalid download route/);
  }
  const officialOnly = syncPages({ ...candidate, routes: [official] }, index, guide)['index.html'];
  assert.ok(officialOnly.includes('data-one-installer href="' + official.url + '"'));
  assert.ok(!officialOnly.includes(github.url));
});

test('rolling back the Windows manifest keeps the guide and Mac release intact', () => {
  const previous = { ...release, routes: [githubRoute(release)] };
  const candidate = nextRelease({ bytes: release.bytes + 1, sha256: 'c'.repeat(64) });
  const updated = syncPages(candidate, index, guide);
  const rollback = syncPages(previous, updated['index.html'], updated['one-guide.html']);
  assert.deepEqual(rollback, syncPages(previous, index, guide));
  assert.ok(rollback['index.html'].includes(previous.routes[0].url));
  assert.ok(!rollback['index.html'].includes(candidate.filename));
  assert.equal(rollback['one-guide.html'], guide);
});

test('route validation requires anonymous Range, identical bytes and a matching full SHA-256', async () => {
  const installer = Buffer.alloc(64, 5);
  installer.write('MZ');
  const candidate = { bytes: installer.length, sha256: createHash('sha256').update(installer).digest('hex') };
  const url = 'https://downloads.example/installer.exe';
  const fetcher = (rangeBody, fullBody, contentRange = 'bytes 0-31/64') => async (address, options) => {
    assert.equal(address, url);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers.Authorization, undefined);
    if (options.headers.Range) {
      assert.equal(options.headers.Range, 'bytes=0-31');
      return new Response(rangeBody, { status: 206, headers: { 'Content-Range': contentRange } });
    }
    return new Response(fullBody, { status: 200 });
  };
  const prefix = installer.subarray(0, 32);
  await verifyRoute(candidate, url, fetcher(prefix, installer));
  await assert.rejects(verifyRoute(candidate, url, async () => new Response('<html>Sign in</html>')), /206/);
  await assert.rejects(verifyRoute(candidate, url, fetcher(prefix, installer, 'bytes 0-31/65')), /Content-Range/);
  await assert.rejects(verifyRoute(candidate, url, fetcher(prefix, installer.subarray(0, 63))), /length or SHA-256/);
  const corrupt = Buffer.from(installer);
  corrupt[5] = 10;
  await assert.rejects(verifyRoute(candidate, url, fetcher(prefix, corrupt)), /SHA-256/);
  await assert.rejects(verifyRoute(candidate, url, fetcher(corrupt.subarray(0, 32), installer)), /Range bytes/);
});

test('Mac verification uses its own DMG, checksum and GitHub route', async () => {
  const installer = Buffer.alloc(64, 5);
  const version = '0.0.0-preview.999';
  const candidate = {
    version, tag: `one-mac-v${version}`, filename: `ZKOLAB-One-${version}-macOS-arm64-adhoc.dmg`,
    arch: 'arm64', bytes: installer.length, sha256: createHash('sha256').update(installer).digest('hex'),
  };
  const route = githubRoute(candidate);
  const fetcher = async (url, options) => {
    assert.equal(options.credentials, 'omit');
    if (url === checksumsFor(route)) return new Response(`${candidate.sha256}  ${candidate.filename}\n`);
    assert.equal(url, route.url);
    if (!options.headers.Range) return new Response(installer);
    return new Response(installer.subarray(0, 32), { status: 206, headers: { 'Content-Range': 'bytes 0-31/64' } });
  };
  assert.deepEqual(await verifyRelease(candidate, { fetcher }), ['github']);
});

test('dual-source verification rejects local, release checksum and mirror failures independently', async (t) => {
  const installer = Buffer.alloc(64, 5);
  installer.write('MZ');
  const candidate = nextRelease({ bytes: installer.length, sha256: createHash('sha256').update(installer).digest('hex') });
  const [github, official] = candidate.routes;
  const directory = await mkdtemp(join(tmpdir(), 'one-release-'));
  const localInstaller = join(directory, candidate.filename);
  await writeFile(localInstaller, installer);
  t.after(async () => {
    await unlink(localInstaller);
    await rmdir(directory);
  });

  const checksumLine = `${candidate.sha256}  ${candidate.filename}\n`;
  const wrongHashLine = `${'0'.repeat(64)}  ${candidate.filename}\n`;
  const corrupt = Buffer.from(installer);
  corrupt[60] = 10;
  const requested = [];
  const fetcher = (override = () => undefined) => async (url, options) => {
    requested.push(url);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, url.startsWith('https://zkolab.com/') ? 'manual' : 'follow');
    assert.equal(options.headers.Authorization, undefined);
    const response = override(url, options);
    if (response) return response;
    if (url.endsWith('/SHA256SUMS.txt')) return new Response(checksumLine);
    if (options.headers.Range) {
      return new Response(installer.subarray(0, 32), { status: 206, headers: { 'Content-Range': 'bytes 0-31/64' } });
    }
    return new Response(installer);
  };

  await assert.rejects(verifyRelease(candidate, { fetcher: fetcher() }), /--local-installer/);
  assert.deepEqual(requested, []);
  assert.deepEqual(await verifyRelease(candidate, { localInstaller, fetcher: fetcher() }), ['github', 'official']);
  assert.deepEqual(requested, [checksumsFor(github), github.url, github.url, checksumsFor(official), official.url, official.url]);
  assert.deepEqual(await verifyRelease(candidate, { routeId: 'official', fetcher: fetcher() }), ['official']);

  await assert.rejects(verifyRelease(candidate, {
    localInstaller,
    fetcher: fetcher(url => url === checksumsFor(official) ? new Response(null, { status: 404 }) : undefined),
  }), /official: Expected HTTPS HTTP 200, received 404/);
  await assert.rejects(verifyRelease(candidate, {
    localInstaller,
    fetcher: fetcher(url => url === checksumsFor(official) ? new Response(wrongHashLine + checksumLine) : undefined),
  }), /official: SHA256SUMS.txt does not match/);
  await assert.rejects(verifyRelease(candidate, {
    localInstaller,
    fetcher: fetcher((url, options) => url === github.url && !options.headers.Range ? new Response(corrupt) : undefined),
  }), /github: Full download length or SHA-256 differs/);
  await assert.rejects(verifyRelease(candidate, {
    localInstaller,
    fetcher: fetcher((url, options) => url === official.url && !options.headers.Range ? new Response(corrupt) : undefined),
  }), /official: Full download length or SHA-256 differs/);
  await assert.rejects(verifyRelease(candidate, {
    localInstaller,
    fetcher: fetcher(url => {
      if (url !== checksumsFor(official)) return undefined;
      const response = new Response(checksumLine);
      Object.defineProperty(response, 'url', { value: 'https://mirror.example/SHA256SUMS.txt' });
      return response;
    }),
  }), /official: Official download or checksum URL changed unexpectedly/);

  await writeFile(localInstaller, corrupt);
  requested.length = 0;
  await assert.rejects(verifyRelease(candidate, { localInstaller, fetcher: fetcher() }), /Local installer:.*SHA-256 differs/);
  assert.deepEqual(requested, []);
});
