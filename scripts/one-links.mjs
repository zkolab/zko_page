// A read-only Worker bound only to /one-release/links/* and the public One
// release paths. It resolves public redirect headers, never proxies binaries.
const site = new Set(['zkolab.com', 'www.zkolab.com']);
const git = 'https://github.com/zkolab/zko_page/releases/download/';
const mirror = 'https://gitee.com/shan-yujun/zkolab-one-releases/';
const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

function checkedRelease(tag, env) {
  const match = /^one-(mac-)?v(\d+\.\d+\.\d+-preview\.\d+)$/.exec(tag);
  if (!match) return;
  const name = 'ZKOLAB-One-' + match[2] + (match[1] ? '-macOS-arm64-adhoc.dmg' : '-Windows-x64-Setup-unsigned.exe');
  let row;
  try { row = JSON.parse(env.RELEASES)[tag]; } catch { return; }
  if (!row || row.filename !== name || !/^[a-f0-9]{64}$/.test(row.sha256) ||
      !Number.isSafeInteger(row.parts) || row.parts <= 0 || row.parts > 8) return;
  // Pin public attachment numbers per release, never expiring CDN URLs.
  const ids = row.attachmentIds;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length !== row.parts ||
      ids.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size !== ids.length)) return;
  return { name, tag, count: row.parts, hash: row.sha256, mirrored: row.mirrored === true, ids };
}

// The publisher signs one small envelope per architecture offline. Publish it
// only when the matching release is available here, never a key or arbitrary URL.
function updateFeed(key, env) {
  const mac = key === 'one-updates-darwin-arm64';
  if (!mac && key !== 'one-updates-win32-x64') return;
  try {
    const rows = Object.entries(JSON.parse(env.RELEASES)).filter(([tag,row]) =>
      row?.update && tag.startsWith(mac ? 'one-mac-v' : 'one-v'));
    if (rows.length !== 1) return;
    const [tag, row] = rows[0];
    const file = checkedRelease(tag,env);
    const {payload,signature} = row.update;
    if (!file || typeof payload !== 'string' || payload.length > 8192 || typeof signature !== 'string' ||
        signature.length !== 88 || atob(signature).length !== 64) return;
    const meta = JSON.parse(atob(payload));
    if (meta.schema !== 1 || meta.appId !== 'com.zkolab.one' || meta.tag !== tag ||
        meta.platform !== (mac ? 'darwin' : 'win32') || meta.arch !== (mac ? 'arm64' : 'x64') ||
        meta.filename !== file.name || meta.sha256 !== file.hash || meta.parts?.length !== file.count) return;
    return {payload,signature};
  } catch { return; }
}

async function redirectOf(url, requestFor, signal) {
  const res = await requestFor(url, {
    method: 'HEAD', headers: { 'Accept': '*/*', 'User-Agent': 'ZKOLAB-One-Releases/1.0' },
    signal, redirect: 'manual', credentials: 'omit',
  });
  const location = res.headers.get('Location');
  if (![301, 302, 303, 307, 308].includes(res.status) || !location) throw Error('Missing asset');
  const dest = new URL(location, url);
  if (dest.protocol !== 'https:' || dest.username || dest.password || dest.hash || dest.port) throw Error('Bad URL');
  return dest;
}

async function attachment(file, index, requestFor, signal) {
  const name = file.name + '.' + String(index + 1).padStart(3, '0');
  const prefix = mirror + 'attach_files/';
  const initial = file.ids
    ? prefix + file.ids[index] + '/download/' + name
    : mirror + 'releases/download/' + file.tag + '/' + name;
  let url = await redirectOf(initial, requestFor, signal);
  if (!file.ids && url.origin === 'https://gitee.com') {
    const suffix = '/download/' + name;
    if (!url.href.startsWith(prefix) || !url.href.endsWith(suffix) ||
        !/^\d+$/.test(url.href.slice(prefix.length, -suffix.length))) throw Error('Unexpected mirror path');
    url = await redirectOf(url.href, requestFor, signal);
  }
  if (url.origin !== 'https://foruda.gitee.com' || !url.pathname.startsWith('/attach_file/') ||
      url.searchParams.getAll('attname').length !== 1 || url.searchParams.get('attname') !== name)
    throw Error('Unexpected file host');
  return { url: url.href };
}

async function direct(file, requestFor) {
  const stable = git + file.tag + '/' + file.name;
  try {
    const url = await redirectOf(stable, requestFor, AbortSignal.timeout(3500));
    const expiry = Date.parse(url.searchParams.get('se') || '');
    if (url.origin === 'https://release-assets.githubusercontent.com' &&
        url.pathname.startsWith('/github-production-release-asset/1299526911/') &&
        expiry > Date.now() + 180000 && url.searchParams.get('rscd')?.endsWith(file.name)) return url.href;
  } catch {}
  return stable;
}

export async function serve(req, env, requestFor = fetch) {
  const url = new URL(req.url);
  const fail = code => new Response(null, { status:code, headers });
  if (!site.has(url.hostname) || url.protocol !== 'https:' || url.port || url.search || url.hash) return fail(404);
  if (!['HEAD', 'GET'].includes(req.method)) return fail(405);
  const path = url.pathname.split('/');
  if (path.length !== 4) return fail(404);
  if (path[1] === 'one-release' && path[2] === 'links') {
    if (path[3].startsWith('one-updates-')) {
      const body = updateFeed(path[3],env);
      if (!body) return fail(404);
      return new Response(req.method === 'HEAD' ? null : JSON.stringify(body), {
        headers:{ ...headers, 'Content-Type':'application/json; charset=utf-8' },
      });
    }
    const release = checkedRelease(path[3], env);
    if (!release) return fail(404);
    if (req.method === 'HEAD') return fail(200);
    if (!release.mirrored) return Response.json({ parts:[] }, { headers });
    try {
      // Leave room for the site's 15 s deadline and its existing whole-file fallback.
      const signal = AbortSignal.timeout(9000);
      const parts = await Promise.all(Array.from({ length:release.count },
        (_, i) => attachment(release, i, requestFor, signal)));
      return Response.json({ parts }, { headers });
    } catch {
      return fail(503);
    }
  }
  if (path[1] !== 'downloads') return fail(404);
  const release = checkedRelease(path[2], env);
  if (!release) return fail(404);
  if (path[3] === 'SHA256SUMS.txt') {
    const line = release.hash + '  ' + release.name + '\n';
    return new Response(req.method === 'GET' ? line : null, {
      headers:{ ...headers, 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  if (path[3] !== release.name) return fail(404);
  const location = await direct(release, requestFor);
  return new Response(null, { status:302, headers: { ...headers, Location:location } });
}

export default { fetch(request, env) { return serve(request, env); } };
