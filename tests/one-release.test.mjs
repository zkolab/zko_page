import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { syncPages, validateRelease, verifyRelease, verifyRoute } from '../scripts/one-release.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const release = JSON.parse(read('releases/one-windows.json'));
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
  assert.throws(() => validateRelease({ ...release, tag: 'preview' }), /Invalid Windows release metadata/);
  assert.throws(() => validateRelease({
    ...release,
    routes: [{ id: 'official', url: `https://unverified.example/${release.filename}` }],
  }), /Invalid download route/);
});

test('GitHub stays primary and the official backup link includes its own checksum document', () => {
  const candidate = nextRelease();
  const [github, official] = candidate.routes;
  const updated = syncPages(candidate, index, guide);
  assert.ok(updated['index.html'].includes(`data-one-installer href="${github.url}"`));
  assert.ok(updated['index.html'].includes(`data-one-installer-fallback href="${official.url}"`));
  assert.ok(updated['index.html'].includes(`href="${checksumsFor(official)}"`));
  assert.ok(updated['index.html'].includes(`href="${checksumsFor(github)}"`));
  assert.throws(() => validateRelease({ ...candidate, routes: [official, github] }), /GitHub first/);
  assert.throws(() => validateRelease({
    ...candidate,
    routes: [github, official, { id: 'gitee', url: `https://gitee.com/a/b/releases/download/${candidate.tag}/${candidate.filename}` }],
  }), /GitHub first/);
  for (const url of [
    official.url.replace('zkolab.com', 'zkolab.com.example'),
    official.url.replace('https:', 'http:'),
    official.url.replace(candidate.tag, release.tag),
    official.url + '?version=' + candidate.version,
  ]) {
    assert.throws(() => validateRelease({ ...candidate, routes: [github, { ...official, url }] }), /Invalid download route/);
  }
  const officialOnly = syncPages({ ...candidate, routes: [official] }, index, guide);
  assert.match(officialOnly['index.html'], /当前线路为 官网直链/);
  assert.doesNotMatch(officialOnly['index.html'], /data-one-installer-fallback/);
});

test('rolling back to an older asset restores its installer and checksum links on both pages', () => {
  const previous = { ...release, routes: [githubRoute(release)] };
  const candidate = nextRelease({ bytes: release.bytes + 1, sha256: 'c'.repeat(64) });
  const updated = syncPages(candidate, index, guide);
  const rollback = syncPages(previous, updated['index.html'], updated['one-guide.html']);
  assert.deepEqual(rollback, syncPages(previous, index, guide));
  assert.ok(rollback['index.html'].includes(checksumsFor(previous.routes[0])));
  assert.ok(rollback['index.html'].includes(`id="one-sha256">${previous.sha256}</code>`));
  assert.ok(rollback['one-guide.html'].includes(previous.filename));
  assert.ok(!rollback['index.html'].includes(candidate.tag));
  assert.ok(!rollback['one-guide.html'].includes(candidate.filename));
  assert.doesNotMatch(rollback['index.html'], /data-one-installer-fallback/);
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
    assert.equal(options.redirect, url.startsWith('https://zkolab.com/') ? 'error' : 'follow');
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
