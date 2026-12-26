import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { syncPages, validateRelease, verifyRoute } from '../scripts/one-release.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const release = JSON.parse(read('releases/one-windows.json'));
const index = read('index.html');
const guide = read('one-guide.html');

test('One release manifest produces the committed public download and verification markup', () => {
  assert.deepEqual(syncPages(release, index, guide), { 'index.html': index, 'one-guide.html': guide });
  assert.throws(() => validateRelease({ ...release, tag: 'preview' }), /Invalid Windows release metadata/);
  assert.throws(() => validateRelease({
    ...release,
    routes: [{ id: 'official', url: `https://unverified.example/${release.filename}` }],
  }), /Invalid download route/);
});

test('an additional verified route can become primary and be removed for rollback', () => {
  const official = { id: 'official', url: `https://zkolab.com/downloads/${release.filename}` };
  const github = {
    id: 'github',
    url: `https://github.com/zkolab/zko_page/releases/download/${release.tag}/${release.filename}`,
  };
  const updated = syncPages({ ...release, routes: [official, github] }, index, guide);
  assert.ok(updated['index.html'].includes(`data-one-installer href="${official.url}"`));
  assert.ok(updated['index.html'].includes(`data-one-installer-fallback href="${github.url}"`));
  const officialOnly = syncPages({ ...release, routes: [official] }, index, guide);
  assert.match(officialOnly['index.html'], /当前线路为 官网直链/);
  assert.doesNotMatch(officialOnly['index.html'], /data-one-installer-fallback/);
  assert.deepEqual(syncPages(release, updated['index.html'], updated['one-guide.html']),
    { 'index.html': index, 'one-guide.html': guide });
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
