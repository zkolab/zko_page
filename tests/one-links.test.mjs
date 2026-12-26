import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {serve} from '../scripts/one-links.mjs';

const releases = ['windows','macos'].map(system =>
  JSON.parse(readFileSync(new URL('../releases/one-' + system + '.json', import.meta.url), 'utf8')));
const config = mirrored => ({ RELEASES: JSON.stringify(Object.fromEntries(releases.map(r =>
  [r.tag, {filename:r.filename, parts:r.parts.length, sha256:r.sha256, mirrored}]))) });
const get = (path, method='GET') => new Request('https://zkolab.com' + path, {method, headers:{Cookie:'private',Authorization:'test'}});
const route = r => '/one-release/links/' + r.tag;
const asset = r => '/downloads/' + r.tag + '/' + r.filename;
const github = r => 'https://github.com/zkolab/zko_page/releases/download/' + r.tag + '/' + r.filename;
const unexpected = () => { throw Error('unexpected fetch'); };
const pins = ids => {
  const rows = JSON.parse(config(true).RELEASES);
  rows[releases[0].tag].attachmentIds = ids;
  return {RELEASES:JSON.stringify(rows)};
};
test('verified attachment numbers skip the release-tag redirect without caching CDN URLs', async () => {
  const r = releases[0], ids = r.parts.map((_,i) => 101 + i);
  const seen = [];
  const res = await serve(get(route(r)), pins(ids), async (address, opts) => {
    seen.push(address);
    assert.equal(opts.method,'HEAD');
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.redirect,'manual');
    assert.equal(new Headers(opts.headers).has('Authorization'),false);
    return Response.redirect('https://foruda.gitee.com/attach_file/object?attname='+address.split('/').at(-1),302);
  });
  assert.equal(res.status,200);
  assert.match(res.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual(seen, ids.map((id,i) => 'https://gitee.com/shan-yujun/zkolab-one-releases/attach_files/' +
    id + '/download/' + r.filename + '.' + String(i+1).padStart(3,'0')));
  assert.deepEqual((await res.json()).parts.map(p => new URL(p.url).searchParams.get('attname')),
    seen.map(x => x.split('/').at(-1)));
});
test('invalid attachment lists fail closed without network traffic', async () => {
  const r = releases[0], ids = r.parts.map((_,i) => 101 + i);
  let calls=0;
  for (const bad of [null,{},[],[...ids,918], ...[0,-1,1.5,'10/../',Number.MAX_SAFE_INTEGER+1,ids[1]].map(x => [x,...ids.slice(1)])]) {
    const res = await serve(get(route(r)),pins(bad),()=>{calls++;unexpected();});
    assert.equal(res.status,404);
  }
  assert.equal(calls,0);
});
test('pinned releases reject changed destinations or partial results, keeping the full installer available', async () => {
  const r = releases[0], ids = r.parts.map((_,i) => 101 + i), env = pins(ids);
  const host='https://foruda.gitee.com/attach_file/object?attname=';
  for (const dst of ['https://gitee.com/shan-yujun/zkolab-one-releases/attach_files/456/download/',
      'https://evil.example/attach_file/object?attname=',host+'wrong-',host+'other&attname=',null]) {
    let calls=0;
    const res = await serve(get(route(r)),env, async address => {
      calls++;
      if (address.endsWith('.001') && !dst) throw Error('timeout');
      return Response.redirect((address.endsWith('.001') ? dst : host)+address.split('/').at(-1),302);
    });
    assert.equal(res.status,503);
    assert.equal(calls,ids.length);
    assert.equal(await res.text(),'');
  }
  const whole=await serve(get(asset(r)),env,unexpected);
  assert.equal(whole.headers.get('location'),github(r));
});

for (const r of releases) {
  test('One update feed is local, specific to the system and bound to an available installer ('+ r.tag +')', async () => {
    const mac = r.tag.startsWith('one-mac-v');
    const system = mac ? 'darwin-arm64' : 'win32-x64';
    const url = '/one-release/links/one-updates-' + system;
    const rows = JSON.parse(config(false).RELEASES);
    const [platform, arch] = system.split('-');
    const {version, tag, filename, sha256, bytes, parts} = r;
    const meta = {schema:1, appId:'com.zkolab.one', platform, arch, version, tag, filename, sha256, bytes, parts};
    const envelope = {payload:btoa(JSON.stringify(meta)),signature:btoa('x'.repeat(64))};
    const request = (s=url,method='GET') => serve(get(s,method),{RELEASES:JSON.stringify(rows)},unexpected);
    assert.equal((await request()).status,404);
    rows[r.tag].update = {...envelope,other:'private'};
    const good=await request();
    assert.equal(good.status,200);
    assert.deepEqual(await good.json(),envelope);
    assert.match(good.headers.get('Cache-Control'), /no-store/);
    assert.equal((await request(url,'HEAD')).body,null);
    assert.equal((await request(url+'?url=bad')).status,404);
    assert.equal((await request(url,'PUT')).status,405);
    assert.equal((await request('/one-release/links/one-updates-linux-x64')).status,404);
    for(const changes of [{appId:'other'},{tag:'wrong'},{platform:'other'},{arch:'unknown'},{sha256:'0'.repeat(64)},{parts:[]}]){
      rows[r.tag].update.payload=btoa(JSON.stringify({...meta,...changes}));
      assert.equal((await request()).status,404);
    }
    rows[r.tag].update={...envelope,signature:'bad'};
    assert.equal((await request()).status,404);
    rows[r.tag].update=envelope;
    rows[r.tag+'0']={...rows[r.tag]};
    assert.equal((await request()).status,404);
  });
  test('no calls for unverified mirrors or local checksum (' + r.tag + ')', async () => {
    let calls=0;
    const none = () => {calls++;unexpected();};
    const result = await serve(get(route(r)), config(false), none);
    assert.deepEqual(await result.json(), {parts:[]});
    const hash = await serve(get('/downloads/' + r.tag + '/SHA256SUMS.txt'), config(false), none);
    assert.equal(await hash.text(), r.sha256 + '  ' + r.filename + '\n');
    assert.equal(calls,0);
  });
  test('the mirror returns only ordered release parts without cookies (' + r.tag + ')', async () => {
    const responses = [];
    const origin = 'https://gitee.com/shan-yujun/zkolab-one-releases/';
    const mock = async (address, options) => {
      responses.push({address,options});
      const name = address.split('/').at(-1);
      const dest = address.includes('/attach_files/')
        ? 'https://foruda.gitee.com/attach_file/object?attname=' + name
        : origin + 'attach_files/789/download/' + name;
      return Response.redirect(dest,302);
    };
    const response = await serve(get(route(r)),config(true),mock);
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'), /no-store/);
    const {parts} = await response.json();
    assert.equal(responses.length,r.parts.length * 2);
    assert.deepEqual(parts.map(p=>new URL(p.url).searchParams.get('attname')),r.parts.map((p,i)=>r.filename+'.00'+(i+1)));
    for(const {address,options} of responses) {
      assert.ok(address.startsWith(origin));
      assert.equal(options.method,'HEAD');
      assert.equal(options.redirect,'manual');
      assert.equal(options.credentials,'omit');
      assert.equal(new Headers(options.headers).has('Cookie'),false);
      assert.equal(new Headers(options.headers).has('Authorization'),false);
    }
  });
  test('installer 302 checks public repo and expiry (' + r.tag + ')',async()=>{
    const make = (ms,repo=1299526911) => {
      const url = new URL('https://release-assets.githubusercontent.com/github-production-release-asset/'+repo+'/asset');
      url.searchParams.set('se',new Date(Date.now()+ms).toISOString());
      url.searchParams.set('rscd','attachment; filename='+r.filename);
      return url.href;
    };
    const trusted = make(3600000);
    for (const url of [trusted,make(-6000),make(1e6,9999),'https://example.org']) {
      const response = await serve(get(asset(r)),config(false),async(addr, opts) => {
        assert.equal(opts.method,'HEAD');
        assert.equal(addr,github(r));
        return Response.redirect(url,302);
      });
      assert.equal(response.status,302);
      assert.equal(response.headers.get('location'), url===trusted ? url : github(r));
      assert.equal(response.body,null);
    }
  });
}
test('unknown inputs cannot select a fetch destination',async()=>{
  const r = releases[0];
  let count=0;
  for (const req of [get(route(r)+'?to=https://example.org'),get(asset(r),'POST'),get('/downloads/'+r.tag+'/other.exe'),
    get('/one-release/links/one-v0.0.1-preview.1'),new Request('https://example.org'+asset(r))]) {
    const res=await serve(req,config(true),()=>{count++;unexpected();});
    assert.ok([404,405].includes(res.status));
  }
  assert.equal(count,0);
  for(const dst of ['https://example.org', 'https://foruda.gitee.com.evil.invalid/attach_file/not-an-asset',
    'https://gitee.com/other/attach_files/123/download/file','https://foruda.gitee.com/attach_file/wrong?attname=another']) {
    const res = await serve(get(route(r)),config(true),async()=>Response.redirect(dst,302));
    assert.equal(res.status,503);
  }
});
