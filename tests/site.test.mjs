import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const downloadUrl = 'https://github.com/Lijinzh/Communist-Manifesto-Releases';
const giteeReleaseUrl = 'https://gitee.com/shan-yujun/Communist-Manifesto-Releases';
const autoClipboardWindowsVersion = '0.3.90';
const autoClipboardWindowsReleaseTag = 'v0.3.90';
const windowsFilename = `AutoClipboardSetup-${autoClipboardWindowsVersion}.exe`;
const giteeWindowsDownloadUrl = `https://gitee.com/shan-yujun/Communist-Manifesto-Releases/releases/download/${autoClipboardWindowsReleaseTag}/AutoClipboardSetup-${autoClipboardWindowsVersion}.exe`;
const githubWindowsDownloadUrl = `https://github.com/Lijinzh/Communist-Manifesto-Releases/releases/download/${autoClipboardWindowsReleaseTag}/AutoClipboardSetup-${autoClipboardWindowsVersion}.exe`;
const autoClipboardLinuxVersion = '0.3.90';
const autoClipboardLinuxReleaseTag = 'v0.3.90';
const linuxFilename = `auto-clipboard_${autoClipboardLinuxVersion}_amd64.deb`;
const giteeLinuxDownloadUrl = `https://gitee.com/shan-yujun/Communist-Manifesto-Releases/releases/download/${autoClipboardLinuxReleaseTag}/auto-clipboard_${autoClipboardLinuxVersion}_amd64.deb`;
const githubLinuxDownloadUrl = `https://github.com/Lijinzh/Communist-Manifesto-Releases/releases/download/${autoClipboardLinuxReleaseTag}/auto-clipboard_${autoClipboardLinuxVersion}_amd64.deb`;
const autoClipboardMacosVersion = '0.3.90';
const autoClipboardMacosReleaseTag = 'v0.3.90';
const macosFilename = `AutoClipboard-${autoClipboardMacosVersion}-macOS-unnotarized-preview.dmg`;
const giteeMacosDownloadUrl = `https://gitee.com/shan-yujun/Communist-Manifesto-Releases/releases/download/${autoClipboardMacosReleaseTag}/${macosFilename}`;
const githubMacosDownloadUrl = `https://github.com/Lijinzh/Communist-Manifesto-Releases/releases/download/${autoClipboardMacosReleaseTag}/${macosFilename}`;
const officialDriverUrl = 'https://www.wch.cn/downloads/CH343SER_EXE.html';
const oneAccountUrl = 'https://account.zkolab.com/assets/one/index.html';
const oneQuotaPages = ['index.html', 'one-guide.html', 'one-firmware-guide.html', 'docs.html', 'pricing.html'];
const oneManifest = JSON.parse(readFileSync(new URL('../releases/one-windows.json', import.meta.url), 'utf8'));
const { version: oneVersion, tag: oneReleaseTag, filename: oneInstaller, sha256: oneSha256 } = oneManifest;
const oneRelease = 'https://github.com/zkolab/zko_page/releases';
const oneMacManifestUrl = new URL('../releases/one-macos.json', import.meta.url);
const oneMacManifest = existsSync(oneMacManifestUrl) ? JSON.parse(readFileSync(oneMacManifestUrl, 'utf8')) : undefined;
const pageFiles = ['index.html', 'guide.html', 'skill.html'];
const redesignedPages = [...pageFiles, 'one-guide.html', 'one-firmware-guide.html', 'voice.html', 'voice-free.html', 'voice-premium.html', 'docs.html', 'old-page.html', 'pricing.html'];
const allPublicPageFiles = [...redesignedPages, 'account.html'];
const buyerKitDir = 'buyer-kit-7q4m9x2k6p8n3r5v';
const buyerPageFiles = [
  `${buyerKitDir}/index.html`,
  `${buyerKitDir}/ai-guide.html`,
  `${buyerKitDir}/coding-workflow.html`,
  `${buyerKitDir}/openless-typeless.html`,
];
const buyerAssetFiles = [
  `${buyerKitDir}/buyer-guide.css`,
  `${buyerKitDir}/buyer-guide.js`,
];
const requiredProductImages = [
  'assets/images/product-hero.webp',
  'assets/images/product-macros.webp',
  'assets/images/product-status.webp',
  'assets/images/product-workflow.webp',
  'assets/images/product-ports.webp',
  'assets/images/software-main.webp',
  'assets/images/software-settings.webp',
  'assets/images/guide-hardware.jpg',
  'assets/images/macros.webp',
];
const replacementImages = new Map([
  ['assets/images/software-main.webp', { width: '1180', height: '620', bytes: 58_292 }],
  ['assets/images/software-settings.webp', { width: '1442', height: '852', bytes: 106_860 }],
]);

function fileUrl(path) {
  return new URL(`../${path}`, import.meta.url);
}

function read(path) {
  return readFileSync(fileUrl(path), 'utf8');
}

function requireFile(path) {
  assert.ok(existsSync(fileUrl(path)), `${path} should exist`);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function attributeValue(tag, name) {
  const match = tag.match(
    new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'),
  );
  return match
    ? (match[1] ?? match[2] ?? match[3])
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
    : undefined;
}

function hasAttribute(tag, name) {
  return new RegExp(`(?:^|\\s)${name}(?:\\s*=|(?=\\s|/?>))`, 'i').test(tag);
}

function stripHtmlComments(html) {
  return html.replace(/<!--[^]*?-->/g, '');
}

function openingTags(html, tagName) {
  return html.match(new RegExp(`<${tagName}\\b[^>]*>`, 'gi')) ?? [];
}

test('required public files exist', () => {
  for (const path of [
    ...allPublicPageFiles,
    'styles.css',
    'site.css',
    'site.js',
    'assets/circuit.svg',
    'assets/images/zko-v3.png',
    'script.js',
    'account.js',
    'admin.html',
    'admin.js',
    'account-bridge.html',
    'account-bridge.js',
    'account-config.js',
    'pixel-preview.html',
    'pixel-preview.css',
    'pixel-preview.js',
    'voice.css',
    'voice.js',
    'README.md',
    'assets/favicon.ico',
    'assets/favicon.svg',
    'assets/favicon-pixel.png',
    'assets/apple-touch-icon.png',
    'assets/autoclipboard-icon.png',
    'assets/images/pixel-hero.webp',
    'assets/vendor/cloudbase-3.7.1.min.js',
    'assets/vendor/cloudbase-3.7.1.min.js.LEGAL.txt',
    'assets/vendor/cloudbase-3.7.1.LICENSE.txt',
    'docs/account-desktop-auth-contract.md',
  ]) requireFile(path);
});

test('voice home lets readers choose between separate free and premium pages', () => {
  const html = stripHtmlComments(read('voice.html'));
  assert.match(html, /AutoClipboard 语音输入/);
  assert.match(html, /免费版 · 系统听写/);
  assert.match(html, /高级版 · 识别与整理/);
  assert.match(html, /href="voice-free\.html"/);
  assert.match(html, /href="voice-premium\.html(?:#how-it-works)?"/);
  assert.match(html, /href="index\.html#release-downloads"/);
  assert.doesNotMatch(html, /data-voice-mode=/);
});

test('free voice page describes system dictation, account and platform boundaries', () => {
  const html = stripHtmlComments(read('voice-free.html'));
  for (const phrase of ['免登录', 'Windows', 'macOS', 'Ubuntu 暂无', '不读取或保存系统听写正文']) {
    assert.ok(html.includes(phrase), phrase);
  }
  assert.match(html, /href="voice\.html"/);
  assert.match(html, /href="voice-premium\.html"/);
  assert.match(html, /href="index\.html#release-downloads"/);
  assert.doesNotMatch(html, /data-voice-mode=/);
});

test('premium voice explains the real service and exposes a microphone-free mode demo', () => {
  const html = stripHtmlComments(read('voice-premium.html'));
  for (const phrase of ['实时识别', 'DeepSeek', '剪贴板', '热词', '权益有效', '不会开启麦克风', '客户端不会接收', '不记录转写']) {
    assert.ok(html.includes(phrase), phrase);
  }
  assert.match(html, /href="index\.html#release-downloads"/);
  assert.match(html, /href="account\.html#plans"/);
  assert.match(html, /href="voice-free\.html"/);
  assert.match(html, /https:\/\/cloud\.tencent\.com\/product\/asr/);
  assert.equal(openingTags(html, 'button').filter((tag) => hasAttribute(tag, 'data-voice-mode')).length, 9);
  assert.match(html, /id="voice-output" role="tabpanel"/);
});

test('voice mode preview exposes all nine modes and updates the output', () => {
  const modeIds = ['tech', 'standard', 'chat', 'email', 'document', 'ai', 'notes', 'translateZh', 'translateEn'];
  const listeners = new Map();
  const buttons = modeIds.map((id) => ({
    dataset: { voiceMode: id },
    classList: { toggle() {} },
    setAttribute() {},
    addEventListener(type, callback) { listeners.set(`${id}:${type}`, callback); },
  }));
  const fields = {
    '[data-voice-mode-label]': { textContent: 'TECH_CLEAN' },
    '[data-voice-preview-kicker]': { textContent: '技术清洗' },
    '[data-voice-preview-title]': { textContent: '' },
    '[data-voice-preview-body]': { textContent: '' },
  };
  const document = {
    querySelectorAll(selector) { return selector === '[data-voice-mode]' ? buttons : []; },
    querySelector(selector) { return fields[selector] ?? null; },
  };
  runInNewContext(read('voice.js'), { document });
  listeners.get('translateZh:click')();

  assert.equal(fields['[data-voice-mode-label]'].textContent, 'TRANSLATE_ZH');
  assert.equal(fields['[data-voice-preview-kicker]'].textContent, '中文译文');
  assert.match(fields['[data-voice-preview-title]'].textContent, /工作流/);
  assert.match(fields['[data-voice-preview-body]'].textContent, /AutoClipboard/);
});

test('all pages expose the shared ZKO favicon', () => {
  for (const page of allPublicPageFiles) {
    const html = read(page);
    assert.match(html, /<link\s+rel="icon"\s+href="assets\/favicon\.ico(?:\?[^" ]+)?">/i);
    assert.match(html, /<link\s+rel="icon"\s+href="assets\/favicon\.svg(?:\?[^" ]+)?"\s+type="image\/svg\+xml">/i);
    assert.match(html, /<link\s+rel="apple-touch-icon"\s+href="assets\/apple-touch-icon\.png(?:\?[^" ]+)?">/i);
  }

  for (const page of buyerPageFiles) {
    const html = read(page);
    assert.match(html, /<link\s+rel="icon"\s+href="\.\.\/assets\/favicon\.ico(?:\?[^" ]+)?">/i);
    assert.match(html, /<link\s+rel="icon"\s+href="\.\.\/assets\/favicon\.svg(?:\?[^" ]+)?"\s+type="image\/svg\+xml">/i);
    assert.match(html, /<link\s+rel="apple-touch-icon"\s+href="\.\.\/assets\/apple-touch-icon\.png(?:\?[^" ]+)?">/i);
  }

  const favicon = read('assets/favicon.svg');
  assert.match(favicon, /shape-rendering="crispEdges"/);
  for (const color of ['#292756', '#fff8e8', '#ed7a3a', '#73cfc0']) assert.match(favicon, new RegExp(color, 'i'));
});

test('all public pages credit ZKO Lab and reserve site rights', () => {
  for (const page of allPublicPageFiles) {
    const html = read(page);
    assert.match(html, /ZKO Lab/i, `${page} should credit ZKO Lab`);
    assert.match(html, /All Rights Reserved/i, `${page} should reserve site rights`);
  }
});

test('homepage shows the supplied V3 art on a stationary mint circuit stage', () => {
  const html = read('index.html');
  const css = read('site.css');
  assert.match(html, /src="assets\/images\/zko-v3\.png\?v=20261225-lab-cover" width="900" height="1100"/);
  assert.match(css, /\.home-hero[\s\S]*grid-template-columns:\s*minmax/);
  assert.match(css, /url\("assets\/circuit\.svg"\)/);
  assert.match(css, /\.hero-stage img\s*\{[^}]*object-fit:\s*contain;/);
  assert.doesNotMatch(css, /\.hero-stage img\s*\{[^}]*rotate/);
  assert.doesNotMatch(html, /pixel-preview\.js/);
});

test('the collapsed legacy downloads still display the AutoClipboard icon when opened', () => {
  const html = read('index.html');
  const footer = html.split('<footer ')[1];
  assert.match(footer, /<details class="legacy-downloads" id="release-downloads">\s*<summary>旧版下载<\/summary>/);
  assert.match(footer, /class="download-identity"><img src="assets\/autoclipboard-icon\.png\?v=20260812-rgb8"/i);
  assert.ok(statSync(fileUrl('assets/autoclipboard-icon.png')).size > 5_000);
});

test('all pages expose the shared navigation destinations', () => {
  for (const page of allPublicPageFiles) {
    const html = stripHtmlComments(read(page));
    const anchors = openingTags(html, 'a');
    const sharedHrefs = page === 'account.html'
      ? ['index.html', 'guide.html', 'docs.html', 'skill.html', 'account.html']
      : ['index.html', 'one-guide.html', 'docs.html', 'pricing.html', oneAccountUrl];

    for (const href of sharedHrefs) {
      assert.ok(
        anchors.some((tag) => attributeValue(tag, 'href') === href),
        `${page} should link to ${href}`,
      );
    }

    assert.doesNotMatch(html, /goofish\.com|闲鱼|商城|shop\.html|data-purchase-link|前往购买|进入装备商店/i, page);
  }
});

test('redesigned pages use One download, guide, docs, plans and the One account', () => {
  const expected = ['index.html#one-download', 'one-guide.html', 'docs.html', 'pricing.html'];
  for (const page of redesignedPages) {
    const html = stripHtmlComments(read(page));
    const header = html.match(/<header\b[^>]*class="site-header"[^>]*>([\s\S]*?)<\/header>/i)?.[1];
    assert.ok(header, page);
    const nav = header.match(/<nav\b[^>]*data-global-nav[^>]*>([\s\S]*?)<\/nav>/i)?.[1];
    assert.ok(nav, page);
    const expectedHrefs = page === 'index.html' ? ['#one-download', ...expected.slice(1)] : expected;
    assert.deepEqual(openingTags(nav, 'a').map((a) => attributeValue(a, 'href')), expectedHrefs, page);
    const account = openingTags(header, 'a').filter((a) => hasAttribute(a, 'data-header-account'));
    assert.equal(account.length, 1, page);
    assert.equal(attributeValue(account[0], 'href'), oneAccountUrl, page);
    const menu = openingTags(header, 'button').find((a) => hasAttribute(a, 'data-menu-toggle'));
    assert.match(header, new RegExp('id="' + attributeValue(menu, 'aria-controls') + '"'), page);
  }
});

test('One pages keep one quota link with a login and registration hint for guests', () => {
  assert.match(read('site.css'), /\.site-account\[data-signed-in\] \.site-account__guest\s*\{\s*display:\s*none;/);
  for (const page of oneQuotaPages) {
    const html = stripHtmlComments(read(page));
    const links = openingTags(html, 'a').filter((tag) => attributeValue(tag, 'href') === oneAccountUrl);
    assert.equal(links.length, 1, page);
    assert.ok(hasAttribute(links[0], 'data-header-account'), page);

    const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
    const link = header.match(/<a\b[^>]*\bdata-header-account(?=[\s>])[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? '';
    assert.match(link, /<span>我的额度<\/span>/, page);
    assert.match(link, /<small class="site-account__guest">登录 \/ 注册<\/small>/, page);
    assert.doesNotMatch(link, /data-header-account-name/, page);
  }
});

test('mobile menu supports keyboard entry, Escape and leaving the header', () => {
  let expanded = 'false', focused, toggle;
  const listeners = {};
  const button = {
    getAttribute: () => expanded,
    setAttribute(name, value) { if (name === 'aria-expanded') expanded = value; },
    addEventListener(type, handler) { if (type === 'click') toggle = handler; },
    contains: target => target === button,
    focus() { focused = button; },
  };
  const link = { focus() { focused = link; } };
  const nav = { querySelector: () => link, contains: target => target === link };
  const document = {
    querySelector: selector => ({ '[data-global-nav]': nav, '[data-menu-toggle]': button })[selector],
    querySelectorAll: () => [],
    addEventListener(name, handler) { listeners[name] = handler; },
  };
  runInNewContext(read('script.js'), {document});
  toggle({detail: 0});
  assert.equal(expanded, 'true');
  assert.equal(focused, link);
  listeners.keydown({key: 'Escape'});
  assert.equal(expanded, 'false');
  assert.equal(focused, button);
  toggle({detail: 1});
  listeners.click({target: link});
  assert.equal(expanded, 'true');
  listeners.focusin({target: {}});
  assert.equal(expanded, 'false');
});

test('public pages load the versioned account routing config', () => {
  for (const page of allPublicPageFiles) {
    assert.match(
      read(page),
      /<script\b[^>]*src="account-config\.js\?v=20261224-homelab-account-v1"[^>]*>/i,
      `${page} should bypass stale account routing config`,
    );
  }
});

test('quick downloads prefer Gitee and keep the published GitHub fallback', () => {
  const home = stripHtmlComments(read('index.html'));
  const guide = stripHtmlComments(read('guide.html'));
  const skill = stripHtmlComments(read('skill.html'));
  const windowsLinks = openingTags(home, 'a').filter((tag) => attributeValue(tag, 'data-platform-download') === 'windows');
  const [primary, fallback] = windowsLinks;
  assert.equal(attributeValue(primary, 'href'), giteeWindowsDownloadUrl);
  assert.equal(attributeValue(fallback, 'href'), githubWindowsDownloadUrl);
  assert.ok(guide.includes(giteeWindowsDownloadUrl));
  assert.ok(guide.includes(githubWindowsDownloadUrl));
  assert.ok(skill.includes(giteeWindowsDownloadUrl));
  assert.match(skill, /href="index\.html#release-downloads"/);
});

test('both homepages expose automatic recommendations plus every desktop platform', () => {
  const expectedDownloads = new Map([
    ['windows:gitee', { url: giteeWindowsDownloadUrl, filename: windowsFilename }],
    ['windows:github', { url: githubWindowsDownloadUrl, filename: windowsFilename }],
    ['macos:gitee', { url: giteeMacosDownloadUrl, filename: macosFilename }],
    ['macos:github', { url: githubMacosDownloadUrl, filename: macosFilename }],
    ['linux:gitee', { url: giteeLinuxDownloadUrl, filename: linuxFilename }],
    ['linux:github', { url: githubLinuxDownloadUrl, filename: linuxFilename }],
  ]);

  for (const page of ['index.html', 'old-page.html']) {
    const html = stripHtmlComments(read(page));
    const anchors = openingTags(html, 'a');
    assert.match(html, /data-platform-recommendation/);
    assert.match(html, /data-platform-recommendation-primary/);
    assert.match(html, /data-platform-recommendation-fallback/);
    assert.match(html, /data-platform-recommendation hidden/);
    assert.match(html, /data-copy-download-link="https:\/\/zkolab\.com\/#release-downloads"/);
    assert.match(html, /未公证[^<]{0,40}(?:DMG|预览版)|DMG[^<]{0,40}未公证/);

    for (const [key, download] of expectedDownloads) {
      const [platform, source] = key.split(':');
      const matching = anchors.filter((tag) =>
        attributeValue(tag, 'data-platform-download') === platform
        && attributeValue(tag, 'data-download-source') === source,
      );
      assert.ok(matching.length >= 1, `${page} should expose ${platform} ${source}`);
      for (const anchor of matching) {
        assert.equal(attributeValue(anchor, 'href'), download.url);
        assert.equal(attributeValue(anchor, 'download'), download.filename);
        assert.equal(attributeValue(anchor, 'target'), undefined);
      }
    }

    for (const selector of ['data-platform-recommendation-primary', 'data-platform-recommendation-fallback']) {
      const recommendation = anchors.find((tag) => hasAttribute(tag, selector));
      assert.ok(recommendation, `${page} should expose ${selector}`);
      assert.equal(attributeValue(recommendation, 'href'), undefined);
      assert.equal(attributeValue(recommendation, 'target'), undefined);
    }

    const archive = anchors.find((tag) => hasAttribute(tag, 'data-gitee-release-link'));
    assert.ok(archive, `${page} should retain a release archive link`);
    assert.equal(attributeValue(archive, 'target'), '_blank');
    assert.equal(attributeValue(archive, 'download'), undefined);
  }

  const legacyPreview = read('pixel-preview.html');
  assert.match(legacyPreview, /location\.replace\(`index\.html\$\{location\.search\}\$\{location\.hash\}`\)/);
  assert.match(legacyPreview, /rel="canonical" href="https:\/\/zkolab\.com\/"/);
});

test('download recommendation removes desktop duplicates and leaves all choices on mobile and unknown systems', () => {
  const script = read('script.js');
  const cases = [
    { platform: 'Win32', expectedKey: 'windows', expectedName: 'Windows', expectedUrl: giteeWindowsDownloadUrl },
    { platform: 'MacIntel', expectedKey: 'macos', expectedName: 'macOS', expectedUrl: giteeMacosDownloadUrl },
    { platform: 'Linux x86_64', expectedKey: 'linux', expectedName: 'Ubuntu / Linux', expectedUrl: giteeLinuxDownloadUrl },
    { platform: 'Linux armv8l', userAgent: 'Android Mobile', expectedKey: 'other' },
    { platform: 'iPhone', userAgent: 'iPhone OS', expectedKey: 'other' },
    { platform: 'MacIntel', userAgent: 'Macintosh; Intel Mac OS X', maxTouchPoints: 5, expectedKey: 'other' },
    { platform: 'Linux x86_64', userAgentData: { platform: 'Linux', mobile: true }, expectedKey: 'other' },
    { platform: 'Linux x86_64', userAgent: 'X11; CrOS x86_64', expectedKey: 'other' },
    { platform: 'Unknown', expectedKey: 'other' },
  ];

  for (const testCase of cases) {
    const panel = {};
    const handoff = {};
    const cards = ['windows', 'macos', 'linux'].map((downloadCard) => ({ dataset: { downloadCard } }));
    const eyebrow = { textContent: '' };
    const title = { textContent: '' };
    const detail = { textContent: '' };
    const createDownloadLink = () => ({
      href: '',
      textContent: '',
      target: '_blank',
      removeAttribute(name) { delete this[name]; },
    });
    const primary = createDownloadLink();
    const fallback = createDownloadLink();
    const selectors = new Map([
      ['[data-platform-recommendation]', [panel]],
      ['[data-download-handoff]', [handoff]],
      ['[data-download-card]', cards],
      ['[data-platform-recommendation-eyebrow]', [eyebrow]],
      ['[data-platform-recommendation-title]', [title]],
      ['[data-platform-recommendation-detail]', [detail]],
      ['[data-platform-recommendation-primary]', [primary]],
      ['[data-platform-recommendation-fallback]', [fallback]],
    ]);
    const classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    const document = {
      documentElement: { classList },
      querySelectorAll(selector) { return selectors.get(selector) ?? []; },
      querySelector() { return null; },
      addEventListener() {},
    };
    const context = {
      document,
      navigator: {
        platform: testCase.platform,
        userAgent: testCase.userAgent ?? testCase.platform,
        maxTouchPoints: testCase.maxTouchPoints,
        userAgentData: testCase.userAgentData,
      },
      matchMedia() { return { matches: true }; },
      addEventListener() {},
      requestAnimationFrame(callback) { callback(); return 1; },
      IntersectionObserver: undefined,
      console,
    };
    context.window = context;
    context.globalThis = context;
    runInNewContext(`${script}\n;globalThis.__detectedPlatform = detectDownloadPlatform();`, context);

    assert.equal(context.__detectedPlatform, testCase.expectedKey);
    const desktop = testCase.expectedKey !== 'other';
    assert.equal(panel.hidden, !desktop);
    assert.equal(handoff.hidden, desktop);
    for (const card of cards) assert.equal(card.hidden, card.dataset.downloadCard === testCase.expectedKey);
    if (!desktop) {
      assert.equal(primary.href, '');
      assert.equal(fallback.href, '');
      continue;
    }
    assert.match(eyebrow.textContent, new RegExp(escapeRegExp(testCase.expectedName)));
    assert.match(title.textContent, new RegExp(escapeRegExp(testCase.expectedName)));
    assert.equal(primary.href, testCase.expectedUrl);
    assert.ok(primary.download);
    assert.equal(primary.target, undefined);
    assert.match(primary.textContent, /Gitee/);
    assert.match(fallback.href, /^https:\/\/github\.com\//);
    assert.equal(fallback.download, primary.download);
    assert.equal(fallback.target, undefined);
  }
});

test('download handoff copies the public installer page with its section anchor', async () => {
  const url = 'https://zkolab.com/#release-downloads';
  let click;
  let clipboard;
  const button = { hidden: true, dataset: { copyDownloadLink: url }, addEventListener(name, listener) { if (name === 'click') click = listener; } };
  const status = {};
  const selectors = new Map([['[data-copy-download-link]', [button]], ['[data-download-copy-status]', [status]]]);
  runInNewContext(read('script.js'), {
    document: { querySelectorAll: (selector) => selectors.get(selector) ?? [] },
    navigator: { clipboard: { async writeText(value) { clipboard = value; } } },
  });

  assert.equal(button.hidden, false);
  await click();
  assert.equal(clipboard, url);
  assert.match(status.textContent, /链接已复制/);
});

test('external links use safe new-window attributes', () => {
  for (const page of allPublicPageFiles) {
    const html = stripHtmlComments(read(page));
    const externalAnchors = openingTags(html, 'a').filter((tag) =>
      /^https:\/\//.test(attributeValue(tag, 'href') ?? ''),
    );
    if (pageFiles.includes(page)) assert.ok(externalAnchors.length > 0, `${page} should expose external links`);

    for (const anchor of externalAnchors) {
      const isDirectInstaller = [
        'data-windows-download-link',
        'data-windows-download-fallback',
        'data-platform-download',
        'data-platform-recommendation-primary',
        'data-platform-recommendation-fallback',
        'data-one-installer',
        'data-one-mac-installer',
        'data-one-installer-fallback',
      ].some((attribute) => hasAttribute(anchor, attribute));

      if (isDirectInstaller) {
        assert.equal(attributeValue(anchor, 'target'), undefined);
        assert.ok(attributeValue(anchor, 'download'), `${page} direct installers should name the downloaded file`);
        continue;
      }

      assert.equal(attributeValue(anchor, 'target'), '_blank');
      assert.match(attributeValue(anchor, 'rel') ?? '', /(?:^|\s)noopener(?:\s|$)/);
      assert.match(attributeValue(anchor, 'rel') ?? '', /(?:^|\s)noreferrer(?:\s|$)/);
    }
  }
});

test('pages have unique titles, main landmarks, and skip links', () => {
  const titles = [];
  for (const page of allPublicPageFiles) {
    const html = stripHtmlComments(read(page));
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    assert.ok(title, `${page} should have a title`);
    titles.push(title);
    assert.match(html, /<main\b[^>]*id="main-content"/i);
    assert.match(html, /<a\b[^>]*class="skip-link"[^>]*href="#main-content"/i);
    assert.match(html, /<footer\b[^>]*class="(?:site-footer|pixel-footer)(?: [^"]*)?"/i);
  }
  assert.equal(new Set(titles).size, allPublicPageFiles.length, 'page titles should be unique');
});

test('production account redirect runs before the existing local account resources', () => {
  const html = read('account.html');
  const early = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
  assert.ok(early);
  assert.ok(html.indexOf(early) < html.indexOf('assets/vendor/cloudbase'));
  assert.ok(html.indexOf(early) < html.indexOf('pixel-preview.css'));
  assert.ok(html.indexOf('account-config.js') < html.indexOf(early));

  const config = { hostedAccountUrl: 'https://account.zkolab.com/account.html', hostedAccountVersion: 'new' };
  for (const hostname of ['zkolab.com', 'www.zkolab.com', 'account.zkolab.com', 'localhost']) {
    const destinations = [];
    const location = {
      hostname, search: '?desktop=1&state=a%2Bb&v=original&next=%2Fguide&next=%2Fdocs',
      hash: '#plans', replace(dest) { destinations.push(dest); },
    };
    runInNewContext(early, { URL, location, ZKO_ACCOUNT_CONFIG: config });
    assert.deepEqual(destinations, ['zkolab.com', 'www.zkolab.com'].includes(hostname)
      ? [config.hostedAccountUrl + location.search + location.hash] : []);
  }
});

test('documentation center surfaces One tasks and keeps legacy references in a closed disclosure', () => {
  const html = stripHtmlComments(read('docs.html'));
  const archiveStart = '<details class="disclosure" id="docs-map">';
  assert.ok(html.includes(archiveStart));
  const [one, archiveAndFooter] = html.split(archiveStart);
  const [archive, footer] = archiveAndFooter.split('</main>');
  assert.match(one, /<h1[^>]*>ZKOLAB&nbsp;One 文档中心<\/h1>/);
  for (const href of ['index.html#one-download', 'one-guide.html#verify', 'one-guide.html#connect',
    'one-guide.html#controls', 'one-guide.html#voice', 'one-guide.html#sign-in']) {
    assert.ok(one.includes(`href="${href}"`), href);
  }
  assert.doesNotMatch(one + footer, /AutoClipboard|href="(?:guide\.html|skill\.html|old-page\.html|account\.html|index\.html#release-downloads)/);
  for (const slug of ['getting-started', 'using', 'features', 'guides-and-tutorials', 'developer-guide', 'reference']) {
    assert.ok(archive.includes('/docs/zh-CN/' + slug + '/index.md'), slug);
  }
  assert.ok(archive.includes(giteeReleaseUrl + '/blob/main/docs/zh-CN/index.md'));
  assert.ok(archive.includes(downloadUrl + '/blob/main/docs/zh-CN/index.md'));
  assert.ok(archive.includes(downloadUrl + '/blob/main/docs/en/index.md'));
  for (const href of ['guide.html#quick-start', 'guide.html#multi-host', 'guide.html#troubleshooting',
    'voice.html', 'skill.html', 'index.html#release-downloads', 'old-page.html', 'account.html']) {
    assert.ok(archive.includes(`href="${href}"`), href);
  }
  for (const id of ['route-title', 'library-title', 'sources-title']) assert.ok(archive.includes(`id="${id}"`), id);
});

test('account page exposes password login by email, username or phone plus OTP fallback and registration', () => {
  const html = stripHtmlComments(read('account.html'));
  const source = `${html}\n${read('account.js')}`;
  for (const phrase of [
    '公开内容无需登录',
    '登录 / 注册',
    '注册账号',
    '设置密码',
    '发送注册验证码',
    '密码登录',
    '邮箱 / 用户名 / 手机号',
    '使用密码登录',
    '验证码登录',
    '获取登录验证码',
    '验证并登录',
    '个人资料',
    '选择头像',
    '安全与登录',
    '登录 AutoClipboard',
    '当前余额',
    '当前没有桌面端登录请求',
    '允许并返回 AutoClipboard',
    '一次性授权码',
    '高级版',
  ]) {
    assert.match(source, new RegExp(escapeRegExp(phrase)), `account page should mention ${phrase}`);
  }
  assert.match(html, /data-auth-form/);
  assert.match(html, /data-auth-form="password"/);
  assert.match(html, /data-login-identifier/);
  assert.match(html, /data-password-login/);
  assert.match(html, /data-profile-form/);
  assert.match(html, /data-avatar-input/);
  assert.ok((html.match(/minlength="5" maxlength="24"/g) || []).length >= 2, 'registration and profile username fields must match CloudBase Auth limits');
  assert.match(html, /用户名用于登录，也会显示在网页和 AutoClipboard 中/);
  assert.doesNotMatch(html, /data-profile-display-name|data-profile-full-name|data-register-display-name/);
  assert.doesNotMatch(html, />显示名称（选填）<|>姓名</);
  assert.match(html, /data-transaction-list/);
  assert.match(html, /data-authorize-desktop/);
  assert.match(html, /data-premium-state/);
  assert.match(html, /assets\/vendor\/cloudbase-3\.7\.1\.min\.js/);
  assert.ok((html.match(/type=["']password["']/gi) || []).length >= 3, 'login and registration should collect CloudBase-managed passwords');
});

test('admin page manages manual orders, entitlements, and write-only provider secrets', () => {
  const html = stripHtmlComments(read('admin.html'));
  const script = read('admin.js');
  for (const phrase of ['闲鱼订单人工发放', '客户与权益', '腾讯云实时语音识别', 'DeepSeek 文本润色', '页面永不回显']) {
    assert.match(html, new RegExp(escapeRegExp(phrase)));
  }
  for (const action of ['adminOverview', 'adminGrantManualOrder', 'adminAdjustEntitlement', 'adminListProviderModels', 'adminSetProviderConfig']) {
    assert.match(script, new RegExp(`action:\\s*['"]${action}['"]`));
  }
  assert.ok((html.match(/type="password"/g) || []).length >= 3);
  assert.match(script, /input\[type="password"\]/);
  assert.match(html, /使用已保存密钥拉取模型/);
  assert.match(html, /刷新可用识别引擎/);
  assert.match(html, /https:\/\/console\.cloud\.tencent\.com\/asr/);
  assert.match(html, /16k_zh_en_2\.0/);
  assert.match(script, /16k_zh_en_2\.0/);
  assert.match(script, /replaceModelOptions/);
  const css = read('styles.css');
  assert.match(css, /\.account-input option[\s\S]*color:\s*#111827[\s\S]*background:\s*#fff/);
  assert.doesNotMatch(script, /console\.(?:log|debug).*secret/i);
  assert.doesNotMatch(html, /value="(?:sk-|AKID)[^"]+"/i);
});

test('account configuration is public-only and pins the HomeLab integration contract', () => {
  const config = read('account-config.js');
  assert.match(config, /envId:\s*['"]zkolab-dev-d8gzrr41k9b933d9e['"]/);
  assert.match(config, /region:\s*['"]ap-shanghai['"]/);
  assert.match(config, /accountApi:\s*['"]zko-account-api['"]/);
  assert.match(config, /desktopAuthUrl:\s*['"]https:\/\/account\.zkolab\.com\/desktop-auth['"]/);
  assert.match(config, /hostedAccountUrl:\s*['"]https:\/\/account\.zkolab\.com\/account\.html['"]/);
  assert.match(config, /hostedAccountVersion:\s*['"]20261224-homelab-account-v1['"]/);
  assert.match(config, /hostedBridgeUrl:\s*['"]https:\/\/account\.zkolab\.com\/account-bridge\.html['"]/);
  assert.match(config, /websiteUrl:\s*['"]https:\/\/zkolab\.com\/['"]/);
  assert.match(config, /protocol:\s*['"]autoclipboard:['"]/);
  assert.match(config, /hostname:\s*['"]auth['"]/);
  assert.match(config, /pathname:\s*['"]\/callback['"]/);
  assert.doesNotMatch(config, /api[_-]?key|secret|private[_-]?key|refresh[_-]?token/i);
});

test('account script keeps tokens out of desktop callbacks', () => {
  const script = read('account.js');
  assert.match(script, /auth\.signInWithOtp\(/);
  assert.match(script, /auth\.signInWithPassword\(/);
  assert.match(script, /return \{ email: value\.toLowerCase\(\), password \}/);
  assert.match(script, /return \{ phone, password \}/);
  assert.match(script, /return \{ username: value\.toLowerCase\(\), password \}/);
  assert.match(script, /auth\.getVerification\(/);
  assert.match(script, /auth\.verify\(/);
  assert.match(script, /auth\.signUp\(\{/);
  assert.match(script, /username:\s*registered\.username/);
  assert.match(script, /password:\s*registered\.password/);
  assert.doesNotMatch(script, /target:\s*['"]NOT_USER['"]/);
  assert.match(script, /resendDelaySeconds\s*=\s*60/);
  assert.match(script, /validitySeconds\s*=\s*600/);
  assert.match(script, /还需要等待 \$\{resendRemaining\} 秒/);
  assert.match(script, /resetPasswordForEmail/);
  assert.match(script, /response\?\.data\?\.updateUser/);
  assert.match(script, /passwordRecovery\(\{[\s\S]*nonce:[\s\S]*password:/);
  assert.doesNotMatch(script, /resetPasswordForEmail\([^\n]*redirectTo/);
  assert.doesNotMatch(script, /updateAuthUsername|auth\.updateUser\(\{ username \}\)|currentUser\?\.updateUsername/);
  assert.match(script, /action:\s*['"]updateProfile['"]/);
  assert.match(script, /auth_username_update_failed/);
  assert.doesNotMatch(script, /action:\s*['"]checkUsername['"][\s\S]{0,300}action:\s*['"]updateProfile['"]/);
  assert.doesNotMatch(script, /data-profile-display-name|data-profile-full-name|data-register-display-name/);
  assert.match(script, /name:\s*registered\.username/);
  assert.match(script, /verifyOtp/);
  assert.match(script, /config\.functions\.accountApi/);
  assert.match(script, /action:\s*['"]authorizeDesktop['"]/);
  assert.match(script, /new URL\(['"]autoclipboard:\/\/auth\/callback['"]\)/);
  assert.match(script, /callback\.searchParams\.set\(['"]code['"]/);
  assert.match(script, /callback\.searchParams\.set\(['"]state['"]/);
  assert.match(script, /codeChallenge/);
  assert.match(script, /deviceInstanceHash/);
  assert.doesNotMatch(script, /searchParams\.set\([^\n]*(?:access|refresh)[_-]?token/i);
});

test('account page explains verification resend delay and validity', () => {
  const html = stripHtmlComments(read('account.html'));
  assert.ok((html.match(/有效期 600 秒/g) || []).length >= 2);
  assert.ok((html.match(/等待 60 秒/g) || []).length >= 2);
  assert.match(html, /data-email-code-timer/);
  assert.match(html, /data-register-code-timer/);
});

test('account password reset completes the CloudBase email-code flow in page', () => {
  const html = stripHtmlComments(read('account.html'));
  const script = read('account.js');
  for (const marker of [
    'data-password-reset-form',
    'data-password-reset-code',
    'data-password-reset-new',
    'data-password-reset-confirm',
    'data-password-reset-resend',
    '验证并修改密码',
  ]) assert.match(html, new RegExp(escapeRegExp(marker)));
  assert.match(script, /auth\.resetPasswordForEmail\(email\)/);
  assert.match(script, /passwordRecovery\s*=\s*response\.data\.updateUser/);
  assert.match(script, /nonce:\s*passwordResetCode\.value\.trim\(\)/);
  assert.match(script, /password:\s*passwordResetNew\.value/);
  assert.match(script, /startVerificationCountdown\(passwordResetResend, passwordResetTimer\)/);
  assert.doesNotMatch(`${html}\n${script}`, /安全链接|设置密码的邮件已发送/);
});

test('account avatar picker exposes a resizable crop frame and independent instant save', () => {
  const html = stripHtmlComments(read('account.html'));
  const script = read('account.js');
  const styles = `${read('styles.css')}\n${read('pixel-preview.css')}`;
  for (const marker of [
    'data-avatar-cropper',
    'data-avatar-crop-canvas',
    'data-avatar-crop-frame',
    'data-avatar-crop-handle',
    'data-avatar-crop-reset',
    'data-avatar-crop-apply',
    '调整头像范围',
    '拖动裁剪框选择头像区域',
  ]) assert.match(html, new RegExp(escapeRegExp(marker)));
  assert.match(script, /avatarCropFrame\.addEventListener\(['"]pointerdown['"]/);
  assert.match(script, /avatarCropFrame\.addEventListener\(['"]pointermove['"]/);
  assert.match(script, /avatarCropFrame\.setPointerCapture/);
  assert.match(script, /function croppedAvatarCanvas/);
  assert.match(script, /showModal[\s\S]*requestAnimationFrame\(\(\) => \{\s*resetAvatarCrop\(\)/);
  assert.match(script, /action:\s*['"]updateAvatar['"]/);
  assert.match(script, /renderProfile\(currentProfile\)/);
  assert.doesNotMatch(script, /pendingAvatarDataUrl/);
  assert.match(styles, /\.avatar-cropper__frame/);
  assert.match(styles, /touch-action:\s*none/);
  assert.match(styles, /\.pixel-subpage \.avatar-cropper/);
});

test('account exposes professional user-plan comparison and persistent login explanation', () => {
  const html = stripHtmlComments(read('account.html'));
  const script = read('account.js');
  for (const phrase of ['用户计划', '基础版', '高级版', '功能', '高级语音控制', '保持登录']) {
    assert.match(html, new RegExp(escapeRegExp(phrase)));
  }
  assert.match(html, /class="plan-comparison"/);
  assert.match(html, /class="plan-feature-table"/);
  assert.match(script, /app\.auth\(\{ persistence: ['"]local['"] \}\)/);
});

test('every public page exposes the upper-right account avatar area', () => {
  for (const page of allPublicPageFiles) {
    const html = stripHtmlComments(read(page));
    assert.match(html, /data-header-account/);
    assert.match(html, /data-header-account-image/);
    if (!oneQuotaPages.includes(page)) assert.match(html, /data-header-account-name/);
  }
  const shared = read('script.js');
  assert.match(shared, /ZKO_ACCOUNT_HEADER/);
  assert.match(shared, /_zko_profile/);
  assert.match(shared, /hostedBridgeUrl/);
});

test('account bridge returns sanitized profile state without tokens', () => {
  const bridge = read('account-bridge.js');
  assert.match(bridge, /zko:account-profile/);
  assert.match(bridge, /zkolab\.com/);
  assert.doesNotMatch(bridge, /access[_-]?token|refresh[_-]?token/i);
});

test('vendored CloudBase SDK is local, pinned, and carries license notices', () => {
  assert.ok(statSync(fileUrl('assets/vendor/cloudbase-3.7.1.min.js')).size > 500_000);
  assert.ok(statSync(fileUrl('assets/vendor/cloudbase-3.7.1.LICENSE.txt')).size > 10_000);
  assert.ok(statSync(fileUrl('assets/vendor/cloudbase-3.7.1.min.js.LEGAL.txt')).size > 500);
  assert.match(read('assets/vendor/cloudbase-3.7.1.LICENSE.txt'), /Apache License/);
});

test('public headers use the supplied ZKO mark with an accessible home link', () => {
  for (const page of redesignedPages) {
    const html = read(page);
    assert.match(html, /class="site-brand" href="index\.html" aria-label="ZKOLAB ONE 首页"/, page);
    assert.match(html, /src="assets\/favicon-pixel\.png[^"]*"/, page);
  }
  assert.match(read('account.html'), /src="ZKO_logo_vector\.svg"/);
});

test('header logo is converted to a high-contrast light mark', () => {
  const css = read('pixel-preview.css');
  const logoRule = css.match(/\.pixel-brand__logo\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(logoRule, /filter:\s*brightness\(0\)\s+invert\(1\)/);
});

test('homepage leads with the exact One Windows installer and keeps AutoClipboard in the footer', () => {
  const html = stripHtmlComments(read('index.html'));
  const ids = ['overview', 'quick-start', 'voice-feature', 'voice-feature-title', 'profile-controls',
    'profile-controls-title', 'manifesto-title', 'quests', 'gallery', 'gallery-title', 'release-downloads', 'one-download'];
  for (const id of ids) assert.ok(html.includes('id="' + id + '"'), id);
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const downloads = openingTags(main, 'a').filter((tag) => hasAttribute(tag, 'download'));
  const windows = downloads.filter((tag) => !hasAttribute(tag, 'data-one-mac-installer'));
  assert.deepEqual(windows.map(tag => attributeValue(tag, 'href')), oneManifest.routes.map(({ url }) => url));
  assert.ok(hasAttribute(downloads[0], 'data-one-installer'));
  assert.ok(windows.every(tag => attributeValue(tag, 'download') === oneInstaller));
  assert.match(main, /<h1\b[^>]*>ZKOLAB One<\/h1>/);
  assert.ok(main.includes(`<span>Windows x64 · ${oneVersion}</span> <span>约 ${Math.round(oneManifest.bytes / 1024 ** 2)} MB</span>`));
  assert.ok(main.includes(`安装包大小为 ${oneManifest.bytes.toLocaleString('en-US')} 字节`));
  assert.match(main, /连接字库手柄、语音输入和 AI 编程/);
  assert.match(main, /href="one-guide\.html"/);
  assert.match(main, /<code>PAIR<\/code>/);
  assert.match(main, /基础配对无需登录/);
  assert.match(main, /href="one-guide\.html#onboarding">首次启动与开箱引导/);
  assert.match(main, /打开 One[\s\S]*配对手柄[\s\S]*手柄顶部 Type-C 口接数据线[\s\S]*切换语音档并试说/);
  assert.doesNotMatch(main, /AutoClipboard|0\.3\.90|Linux|data-platform-download|release-downloads/);
  const mac = downloads.filter((tag) => hasAttribute(tag, 'data-one-mac-installer'));
  if (oneMacManifest) {
    assert.deepEqual(mac.map(tag => attributeValue(tag, 'href')), [`${oneRelease}/download/${oneMacManifest.tag}/${oneMacManifest.filename}`]);
    assert.equal(attributeValue(mac[0], 'download'), oneMacManifest.filename);
  } else {
    assert.equal(mac.length, 0);
    assert.doesNotMatch(main, /macOS|one-mac-sha256/);
  }
  assert.ok(main.includes(`${oneRelease}/download/${oneReleaseTag}/SHA256SUMS.txt`));
  assert.ok(main.includes(`${oneRelease}/tag/${oneReleaseTag}`));
  assert.match(main, new RegExp(`id="one-sha256">${oneSha256}<`));
  assert.match(main, /data-copy-source="one-sha256"/);
  assert.match(main, /data-copy-value="https:\/\/zkolab\.com\/#one-download"/);
  assert.match(read('docs.html'), /<a href="old-page.html">经典版存档<\/a>/);
});

test('public One pages describe the preview and checksums without signature claims', () => {
  for (const page of oneQuotaPages) {
    const html = stripHtmlComments(read(page)).replaceAll(oneInstaller, '');
    assert.doesNotMatch(html, /未签名|已签名|无签名|未经签名|没有签名|unsigned/i, page);
  }
});

test('One setup guide covers local pairing, voice, and separately authorized chat', () => {
  const guide = stripHtmlComments(read('one-guide.html'));
  for (const phrase of ['基础蓝牙配对无需登录', '核对网页和桌面的校验码一致', '登录并有可用额度后', '连接蓝牙', 'Get-FileHash -Algorithm SHA256', oneInstaller]) {
    assert.ok(guide.includes(phrase), phrase);
  }
  assert.match(guide, /ZKOHandle-XXXX[\s\S]*末四位与小屏一致[\s\S]*旧设备可能仍显示 <code>CommunistKB-XXXX/);
  const bluetoothHelp = guide.match(/<details\b[^>]*id="bluetooth-help"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? '';
  assert.match(bluetoothHelp, /旧版手柄的微信选项默认收起。需要时，展开「连接蓝牙」下方的「旧版手柄设置」/);
  assert.match(guide, /id="controls"[\s\S]*<kbd>5<\/kbd> 查看滚轮[\s\S]*<kbd>6<\/kbd> 查看中键[\s\S]*双击进入小屏设置/);
  const voice = guide.match(/<details\b[^>]*id="voice"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? '';
  assert.match(voice, /两档都点按第一键开始说话，再点按一次停止.*再单独按第二键 <kbd>Enter<\/kbd> 发送/);
  assert.match(voice, /要用 Typeless 时.*未安装时点「安装」/);
  assert.match(voice, /<kbd>Ctrl \+ Win \+ Shift<\/kbd><br>开始或停止.*<kbd>右 Alt<\/kbd><br>开始或停止/);
  assert.match(voice, /<th scope="row">2<\/th><td><kbd>Enter<\/kbd><br>发送或确认截图<\/td><td><kbd>Enter<\/kbd><br>发送/);
  assert.match(voice, /<kbd>Alt \+ A<\/kbd><br>截图.*<kbd>右 Alt \+ 右 Shift<\/kbd><br>翻译/);
  assert.match(voice, /<kbd>Ctrl \+ V<\/kbd><br>粘贴.*<kbd>右 Alt \+ 空格<\/kbd><br>问任何问题/);
  const screenshot = voice.match(/id="wechat-screenshot"[\s\S]*?<ol>([\s\S]*?)<\/ol>/)?.[1] ?? '';
  const steps = [...screenshot.matchAll(/<li>(.*?)<\/li>/g)].map(([, step]) => step);
  assert.equal(steps.length, 4);
  assert.match(steps[0], /第三键 <kbd>Alt \+ A<\/kbd>.*鼠标框选/);
  assert.match(steps[1], /第二键 <kbd>Enter<\/kbd> 确认并复制/);
  assert.match(steps[2], /第四键 <kbd>Ctrl \+ V<\/kbd> 粘贴/);
  assert.match(steps[3], /第二键 <kbd>Enter<\/kbd> 发送/);
  assert.match(voice, /使用 0\.3\.83 等旧固件时，按设备读到的键位操作/);
  assert.match(voice, /微信发语音消息和 Typeless 听写如果都用了 <kbd>右 Alt<\/kbd>，请给其中一个换用其他快捷键/);
  assert.match(voice, /以 One 从手柄读取的配置和软件里的快捷键设置为准.*安装 One 不会更改手柄固件/);
  assert.doesNotMatch(voice, /光圈|Ctrl \+ Alt \+ W|按住|长按|松开|<kbd>Ctrl \+ Win<\/kbd>/);
  assert.match(guide, /直接蓝牙，或接数据线辅助[\s\S]*手柄顶部的 Type-C 口，接线后仍需完成蓝牙配对/);
  assert.match(bluetoothHelp, /数据线辅助配对.*Type-C 口.*在 Windows 完成蓝牙配对.*「USB 核对四键」.*保持蓝牙连接/);
  assert.match(guide, /id="first-task"[\s\S]*检查草稿，确认后自己点发送/);
  assert.match(guide, /href="index\.html#one-download"/);
  assert.doesNotMatch(guide, /#release-downloads|AutoClipboard|关闭.*(?:安全|防护)/);
});

test('WeChat setup leads to the tap option and gives older clients an update path', () => {
  const guide = stripHtmlComments(read('one-guide.html'));
  const setup = guide.match(/id="wechat-setup"[\s\S]*?(?=<h3 id="wechat-screenshot")/)?.[0] ?? '';
  assert.match(guide, /id="practice"[\s\S]*?href="#wechat-setup"/);
  assert.match(read('docs.html'), /href="one-guide\.html#wechat-setup"/);
  assert.match(setup, /低于 4\.1\.8，或找不到「语音输入文字」或「按下开始，再按结束」.*https:\/\/pc\.weixin\.qq\.com\/.*更新最新版，再重新打开微信/);
  assert.match(setup, /设置 → 快捷键 → 语音输入文字.*按下开始，再按结束.*设为 <kbd>Ctrl \+ Win \+ Shift<\/kbd>/);
  assert.match(setup, /「发语音消息」和字母 <kbd>W<\/kbd> 的快捷键各自在对应项目中设置/);
});

test('the firmware guide covers Circle, older firmware compatibility and unchanged controls', () => {
  const firmware = stripHtmlComments(read('one-firmware-guide.html'));
  const guide = stripHtmlComments(read('one-guide.html'));
  const docs = stripHtmlComments(read('docs.html'));
  assert.match(guide, /href="one-firmware-guide\.html">查看固件 0\.3\.85 与旧版兼容说明/);
  assert.match(docs, /href="one-firmware-guide\.html">固件 0\.3\.85 与兼容性/);
  for (const phrase of ['第 7 档由 Halo 更名为 Circle', '两道圆环和一颗亮点', 'GPT 改用白色标题', '自定义图标和档名仍优先显示',
    '0.3.84 和更早的固件可继续', '实物小屏显示新图标需要 0.3.85', '安装 One 不会更改手柄固件', '固件下载暂未开放',
    '全部可用配置', '语音双档循环', '常用五档', '微信、Typeless、ZKO、GPT 和 Circle', '打开当前档位绑定的软件',
    'ZKO 档可以跟随设置', '同步电脑时间', '连接手柄时也会同步', 'Windows 版可识别 0.3.84 和 0.3.85',
    'Mac 版可通过蓝牙只读查看设备状态']) {
    assert.ok(firmware.includes(phrase), phrase);
  }
  assert.match(firmware, /<strong>Circle<\/strong>.*第一、第四键未绑定，第二键是 <kbd>↑<\/kbd>，第三键是 <kbd>↓<\/kbd>/);
  assert.doesNotMatch(firmware, /preview\.9|刷机|下载固件|data-one-installer/);
  assert.match(docs, /href="one-guide\.html#wechat-screenshot"/);
});

test('One guide shows the verified onboarding and extension views for this preview', () => {
  const guide = stripHtmlComments(read('one-guide.html'));
  const main = guide.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const images = openingTags(main, 'img');
  const screenshots = [
    ['assets/images/zko-one-chat-guide.png', /开箱引导.*拨动手柄顶部开关.*蓝牙.*Type-C 数据线辅助配对/],
    ['assets/images/zko-one-desktop.png', /蓝牙尚未连接.*Typeless 演示.*微信输入法和 Typeless 均在运行/],
  ];
  assert.equal(images.length, screenshots.length);
  for (const [file, alt] of screenshots) {
    const image = images.find((tag) => attributeValue(tag, 'src') === `${file}?v=10`);
    assert.ok(image, file);
    const png = readFileSync(fileUrl(file));
    assert.equal(png.toString('ascii', 12, 16), 'IHDR');
    assert.equal(Number(attributeValue(image, 'width')), png.readUInt32BE(16));
    assert.equal(Number(attributeValue(image, 'height')), png.readUInt32BE(20));
    assert.match(attributeValue(image, 'alt'), alt);
  }
  assert.match(main, /<figcaption>preview\.10 开箱引导的第一步：开机配对<\/figcaption>/);
  assert.match(main, /<figcaption>preview\.10 的手柄连接与语音试说<\/figcaption>/);
});

test('One guide locates daily quota and the optional relay console on the same account', () => {
  const guide = stripHtmlComments(read('one-guide.html'));
  const quota = guide.match(/<details\b[^>]*id="quota"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? '';
  for (const phrase of ['只需注册一次并验证邮箱', '聊天右上角和 ZKOLAB 扩展', '同一份中转模型额度',
    '官网头像', '高级模式', '中转站原生控制台', '使用 ZKOLAB One 继续', '无需注册第二个账户',
    '官网已验证的邮箱会同步到已关联的中转站账户', '通知邮箱留空时会自动补上', '已手动填写的通知邮箱会保留']) {
    assert.ok(quota.includes(phrase), phrase);
  }
  assert.doesNotMatch(quota, /<(?:a|form)\b/);
});

test('One documents the local welcome and how to reopen the guide', () => {
  const guide = stripHtmlComments(read('one-guide.html'));
  const onboarding = guide.match(/<details\b[^>]*id="onboarding"[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? '';
  assert.match(onboarding, /从 preview\.10 起，One 首次启动.*本地聊天「你好 · ZKOLAB One」.*打开开箱引导.*预置的「你好」不会调用模型/);
  assert.match(onboarding, /开机配对 → 拨轮切档 → 四键练习 → 首个任务/);
  assert.match(onboarding, /已安装 Typeless 时，自动选择会优先推荐 Typeless，也可以选微信/);
  assert.match(onboarding, /要重看引导.*「开箱引导」或顶栏的「\?」.*「帮助 → 使用引导」/);
  assert.match(onboarding, /以后打开 One 时，默认恢复上次使用的页面/);
  assert.match(onboarding, /外观设置.*默认的绿色 ZKOLAB One 主题切换为暖色 OpenChamber 主题/);
  assert.doesNotMatch(onboarding, /「重看引导」/);
  assert.match(guide, /One 内置 AI 聊天，Codex 桌面应用是可选工具/);
  assert.match(guide, /从左侧栏打开「ZKOLAB」扩展。首次引导或再次打开引导时，也可以点聊天页的「手柄和工具」/);
});

test('One guide distinguishes optional Windows tools from built-in chat and local setup', () => {
  const guide = stripHtmlComments(read('one-guide.html'));
  assert.match(guide, /安装 One 和直接蓝牙配对不消耗模型额度/);
  const tools = guide.match(/<details class="disclosure" id="desktop-tools">([\s\S]*?)<\/details>/)?.[1] ?? '';
  for (const phrase of ['微信和 Typeless 的入口并排显示', '带图标的 CC Switch 和 Codex 桌面应用',
    '已安装 Codex 时可直接打开，未安装时会打开微软商店', 'Typeless 和 CC Switch',
    '未安装时显示「安装」，已安装时显示「检查更新」', '在你点击后才查询官方稳定版',
    '提示先退出正在运行的应用', '核对官方 SHA-256 和 MSI 信息',
    '确认后，按 Windows 安装向导的提示继续', '不消耗模型额度']) {
    assert.ok(tools.includes(phrase), phrase);
  }
  assert.doesNotMatch(tools, /<a\b/);
});

test('One download link and checksum copy independently with scoped feedback', async () => {
  const link = 'https://zkolab.com/#one-download';
  const macSha256 = 'a'.repeat(64);
  const copied = [];
  const copyControl = (dataset) => {
    const status = {};
    const button = { dataset, hidden: true, addEventListener(type, callback) { if (type === 'click') this.click = callback; } };
    return { status, button, group: { querySelector: () => status, querySelectorAll: () => [button] } };
  };
  const linkCopy = copyControl({ copyValue: link, copySuccess: '链接已复制' });
  const checksumCopy = copyControl({ copySource: 'one-sha256', copySuccess: 'SHA-256 已复制' });
  const macCopy = copyControl({ copySource: 'one-mac-sha256', copySuccess: 'macOS 校验值已复制' });
  const checksums = new Map([['one-sha256', oneSha256], ['one-mac-sha256', macSha256]]);
  let blocked = false;
  runInNewContext(read('script.js'), {
    document: {
      getElementById: (id) => checksums.has(id) ? { textContent: checksums.get(id) } : null,
      querySelectorAll: (selector) => selector === '[data-copy-group]' ? [linkCopy.group, checksumCopy.group, macCopy.group] : [],
    },
    navigator: { clipboard: { async writeText(text) { if (blocked) throw new Error('Clipboard unavailable'); copied.push(text); } } },
  });
  assert.equal(linkCopy.button.hidden, false);
  assert.equal(checksumCopy.button.hidden, false);
  assert.equal(macCopy.button.hidden, false);
  await linkCopy.button.click();
  assert.equal(linkCopy.status.textContent, '链接已复制');
  assert.equal(checksumCopy.status.textContent, undefined);
  await checksumCopy.button.click();
  assert.equal(checksumCopy.status.textContent, 'SHA-256 已复制');
  assert.equal(macCopy.status.textContent, undefined);
  await macCopy.button.click();
  assert.equal(macCopy.status.textContent, 'macOS 校验值已复制');
  assert.deepEqual(copied, [link, oneSha256, macSha256]);
  blocked = true;
  await checksumCopy.button.click();
  assert.match(checksumCopy.status.textContent, new RegExp(oneSha256));
  assert.equal(linkCopy.status.textContent, '链接已复制');
});

test('the control guide retains shipped Profile mappings and drift guard details', () => {
  const menu = read('index.html');
  const guide = stripHtmlComments(read('guide.html'));
  assert.match(menu, /href="guide\.html#controls"/);
  for (const phrase of [
    'Gauss、Compute 与 Einstein 的专用控制', '接受审批', '拒绝审批', '按住移动鼠标',
    '系统相对鼠标', '不是演讲光圈', '启动/停止双阈值', '松开后立即停止', '没有审批请求时会安全地不执行任何操作',
  ]) assert.ok(guide.includes(phrase), phrase);
});

test('current public surfaces use the ZKO 字库 brand name', () => {
  const currentFiles = [
    ...allPublicPageFiles,
    ...buyerPageFiles,
    'pixel-preview.html',
    'script.js',
    'assets/favicon.svg',
  ];
  const combined = currentFiles.map((file) => read(file)).join('\n');
  assert.match(combined, /ZKO 字库/);
  assert.match(read('index.html'), /字库 V3 手柄/);
  assert.match(read('script.js'), /ZKO 字库一键配置/);
  assert.doesNotMatch(combined, /苍虬|苍穹/);
});

test('shared account header uses the pixel favicon when no custom avatar exists', () => {
  const script = read('script.js');
  assert.match(script, /assets\/favicon-pixel\.png\?v=20260811-pixel/);
  assert.match(script, /image\.dataset\.defaultAvatar/);
  assert.match(script, /image\.src = value\.avatarUrl \|\| defaultAvatarUrl/);
});

test('classic homepage remains available as a separate archived page', () => {
  const html = stripHtmlComments(read('old-page.html'));
  assert.match(html, /<title>字库 ZKO · 经典版主页<\/title>/);
  assert.match(html, /href=["']index\.html["'][^>]*>返回首页<\/a>/);
  for (const id of ['overview', 'macros', 'status', 'software', 'compatibility', 'support']) {
    assert.match(html, new RegExp(`id=["']${id}["']`), `classic homepage should preserve #${id}`);
  }
  assert.match(html, /product-hero\.webp/);
  assert.match(html, /software-main\.webp/);
});

test('legacy store URL goes straight to the guide without a storefront', () => {
  const html = read('shop.html');
  assert.match(html, /http-equiv="refresh" content="0;url=\/guide\.html"/i);
  assert.match(html, /<a href="\/guide\.html">/);
  assert.doesNotMatch(html, /<script|<form|goofish|闲鱼|预订|商品|商城/i);
  assert.ok(existsSync(fileUrl('guide.html')));
});

test('shared scripts and the account page cannot reinsert sales links', () => {
  for (const file of ['account.html', 'account.js', 'script.js', 'pixel-preview.js', 'voice.js']) {
    assert.doesNotMatch(read(file), /goofish|purchaseUrl|purchase_url|createPurchaseBinding|data-create-binding|data-recharge-form|createRecharge|闲鱼|生成购买绑定码|立即充值/i, file);
  }
});

test('account workspace keeps helper text readable on dark pixel panels', () => {
  const pixelCss = read('pixel-preview.css');
  const accountHtml = read('account.html');
  assert.doesNotMatch(
    pixelCss,
    /\.pixel-subpage\.page--account\s*,\s*\.pixel-subpage\.page--account p\s*\{\s*color:\s*var\(--ink\)/,
    'account paragraphs must not be forced to the dark ink color',
  );
  assert.match(
    pixelCss,
    /\.pixel-subpage \.account-section p:not\(\.account-label\),\s*\.pixel-subpage \.account-section small\s*\{\s*color:\s*var\(--mint-light\);\s*\}/,
    'dark account panels should use the light helper-text color',
  );
  assert.match(accountHtml, /pixel-preview\.css\?v=20260813-docs-center-v1/);
});

test('pixel shop stylesheet defines responsive player-store layouts', () => {
  const css = read('shop-pixel.css');
  for (const selector of [
    '.shop-pixel-hero',
    '.shop-signal-strip',
    '.shop-gallery-grid',
    '.shop-color-console',
    '.shop-feedback-section',
    '.shop-mic-grid',
    '.shop-package-section',
  ]) assert.match(css, new RegExp(escapeRegExp(selector)));
  assert.match(css, /@media \(max-width:\s*1080px\)/);
  assert.match(css, /@media \(max-width:\s*700px\)/);
});

test('guide identifies the relevant package and first-use boundaries for every OS', () => {
  const html = stripHtmlComments(read('guide.html'));
  assert.match(html, /Windows 10 \/ 11[\s\S]*?x64 EXE/);
  assert.match(html, /Ubuntu \/ Debian[\s\S]*?amd64 DEB/);
  assert.match(html, /macOS Apple Silicon[\s\S]*?未公证预览 DMG/);
  assert.match(html, /首次使用只需桌面安装包/);
  assert.match(html, /日常蓝牙配对无需安装 CH343/);
  assert.ok(html.includes(officialDriverUrl));
  assert.match(html, /href="index\.html#release-downloads"/);
});

test('guide keeps connection success signals and symptom-first legacy anchors', () => {
  const html = stripHtmlComments(read('guide.html'));
  const section = html.match(/<section\b[^>]*id="quick-start"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  assert.match(section, /<code>PAIR<\/code>[\s\S]*ZKOHandle-XXXX[\s\S]*CommunistKB-XXXX[\s\S]*末四位与小屏一致[\s\S]*<code>LINK<\/code>[\s\S]*记事本/);
  for (const phrase of ['SAVED', 'EMPTY', 'WAIT', 'PAIR', 'LINK', 'CH343', 'COM 端口', 'Ubuntu 蓝牙列表只显示无名地址', '宏键能输入，但 AutoClipboard 显示未连接']) {
    assert.ok(html.includes(phrase), phrase);
  }
  for (const id of ['platforms', 'quick-start', 'hardware', 'bluetooth', 'multi-host', 'controls', 'software', 'troubleshooting']) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
});

test('guide maps the approved wheel and macro figures to their matching explanations', () => {
  const html = stripHtmlComments(read('guide.html'));
  const controls = html.match(/<details\b[^>]*id=["']controls["'][^>]*>([\s\S]*?)<\/details>/i)?.[1] ?? '';
  const profileCopy = '默认的 Vibe Coding Profile 将四枚按键设置为 Right Alt、Enter、Ctrl+V 和 Ctrl+Alt+0。这四个按键都可以在 AutoClipboard 中重新配置。';

  assert.match(controls, /波轮与小屏操作[\s\S]*data-source-figure=["']21\.png["'][\s\S]*assets\/images\/guide-hardware\.jpg/);
  assert.match(controls, new RegExp(escapeRegExp(profileCopy)));
  assert.match(controls, /data-source-figure=["']12\.png["'][\s\S]*assets\/images\/macros\.webp/);
  assert.doesNotMatch(controls, />[^<]*figures\/(?:21|12)\.png[^<]*</, 'source filenames should not appear in visitor-facing copy');
  assert.ok(
    controls.indexOf('guide-hardware.jpg') < controls.indexOf(profileCopy)
      && controls.indexOf(profileCopy) < controls.indexOf('macros.webp'),
    'each explanation should immediately lead into its matching approved figure',
  );
});

test('authorized product and guide images are local and web optimized', () => {
  for (const path of requiredProductImages) {
    requireFile(path);
    const bytes = statSync(fileUrl(path)).size;
    assert.ok(bytes > 1_000, `${path} should contain real image data`);
    assert.ok(bytes <= 900 * 1024, `${path} is ${bytes} bytes; expected at most 900 KiB`);
  }
});

test('software screenshot assets retain approved sizes and dimensions when displayed', () => {
  const pageHtml = [...pageFiles, 'old-page.html'].map((page) => stripHtmlComments(read(page))).join('\n');

  for (const [src, expected] of replacementImages) {
    assert.equal(statSync(fileUrl(src)).size, expected.bytes, `${src} should match the approved file`);
    const imageTags = openingTags(pageHtml, 'img').filter((tag) => attributeValue(tag, 'src') === src);
    if (src.endsWith("/software-main.webp")) assert.ok(imageTags.length >= 1, `${src} should be used on a public page`);
    for (const tag of imageTags) {
      assert.equal(attributeValue(tag, 'width'), expected.width);
      assert.equal(attributeValue(tag, 'height'), expected.height);
    }
  }
});

test('all images are local and dimensioned, with alt text on content images', () => {
  for (const page of redesignedPages) {
    const html = stripHtmlComments(read(page));
    for (const image of openingTags(html, 'img')) {
      const src = attributeValue(image, 'src');
      const alt = attributeValue(image, 'alt');
      assert.ok(src && !/^https?:\/\//i.test(src), page);
      assert.match(attributeValue(image, 'width') ?? '', /^\d+$/, src);
      assert.match(attributeValue(image, 'height') ?? '', /^\d+$/, src);
      assert.notEqual(alt, undefined, src);
      if (src.startsWith('assets/images/')) assert.ok(alt.trim(), src);
      requireFile(src);
    }
  }
});

test('pages do not copy DJI-hosted media or brand assets', () => {
  for (const page of pageFiles) {
    const html = stripHtmlComments(read(page));
    for (const image of openingTags(html, 'img')) {
      assert.doesNotMatch(attributeValue(image, 'src') ?? '', /dji\.com|djicdn\.com|dji-logo/i);
    }
  }
});

test('homepage hero depicts the ZKO hand controller without accessory imagery', () => {
  const html = stripHtmlComments(read('index.html'));
  const hero = html.match(/<figure class="hero-stage">([\s\S]*?)<\/figure>/)?.[1] ?? '';
  assert.match(hero, /assets\/images\/zko-v3\.png/);
  assert.match(hero, /alt="[^"]*字库 V3 手柄/);
  assert.doesNotMatch(hero, /麦克风|DJI|大疆|pixel-hero/);
});

test('styles define flagship layouts, responsive behavior, focus, and reduced motion', () => {
  const css = read('styles.css').replace(/\/\*[^]*?\*\//g, '');
  const pixelCss = read('pixel-preview.css').replace(/\/\*[^]*?\*\//g, '');
  for (const selector of ['.global-header', '.hero', '.skill-hero', '.story-panel', '.product-gallery', '.guide-layout', '.site-footer']) {
    assert.match(css, new RegExp(escapeRegExp(selector)));
  }
  assert.match(css, /@media\b[^{}]*\(\s*max-width\s*:/i);
  assert.match(css, /@media\b[^{}]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i);
  assert.match(css, /:focus-visible[^{}]*\{[^}]*\b(?:outline|box-shadow)\s*:/i);
  for (const selector of ['.pixel-header', '.pixel-quickstart', '.pixel-hero', '.pixel-manifesto', '.pixel-quest-grid', '.pixel-download', '.pixel-footer']) {
    assert.match(pixelCss, new RegExp(escapeRegExp(selector)));
  }
  assert.match(pixelCss, /@media\b[^{}]*\(\s*max-width\s*:/i);
  assert.match(pixelCss, /@media\b[^{}]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i);
});

test('script defines reviewed release destinations', () => {
  const script = read('script.js');
  assert.match(
    script,
    new RegExp(`\\bconst\\s+DOWNLOAD_URL\\s*=\\s*["']${escapeRegExp(downloadUrl)}["']`),
  );
  assert.match(
    script,
    new RegExp(`\\bconst\\s+GITEE_RELEASE_URL\\s*=\\s*["']${escapeRegExp(giteeReleaseUrl)}["']`),
  );
  assert.match(
    script,
    new RegExp(`\\bconst\\s+AUTOCLIPBOARD_WINDOWS_VERSION\\s*=\\s*["']${escapeRegExp(autoClipboardWindowsVersion)}["']`),
  );
  assert.match(
    script,
    new RegExp(`\\bconst\\s+AUTOCLIPBOARD_WINDOWS_RELEASE_TAG\\s*=\\s*["']${escapeRegExp(autoClipboardWindowsReleaseTag)}["']`),
  );

  const downloadLinks = [{ href: 'old://download' }];
  const giteeLinks = [{ href: 'old://gitee' }];
  const createDownloadLink = (href) => ({
    href,
    target: '_blank',
    removeAttribute(name) { delete this[name]; },
  });
  const giteeWindowsLinks = [createDownloadLink('old://windows-gitee')];
  const githubWindowsLinks = [createDownloadLink('old://windows-github')];
  const classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  const document = {
    documentElement: { classList },
    querySelectorAll(selector) {
      if (selector === '[data-download-link]') return downloadLinks;
      if (selector === '[data-gitee-release-link]') return giteeLinks;
      if (selector === '[data-windows-download-link]') return giteeWindowsLinks;
      if (selector === '[data-windows-download-fallback]') return githubWindowsLinks;
      return [];
    },
    querySelector() { return null; },
    addEventListener() {},
  };
  const context = {
    document,
    matchMedia() { return { matches: true }; },
    addEventListener() {},
    requestAnimationFrame(callback) { callback(); return 1; },
    IntersectionObserver: undefined,
    console,
  };
  context.window = context;
  context.globalThis = context;
  runInNewContext(`${script}\n;globalThis.__urls = { DOWNLOAD_URL, GITEE_RELEASE_URL, AUTOCLIPBOARD_WINDOWS_VERSION, AUTOCLIPBOARD_WINDOWS_RELEASE_TAG, GITEE_WINDOWS_DOWNLOAD_URL, GITHUB_WINDOWS_DOWNLOAD_URL };`, context);

  assert.equal(context.__urls.DOWNLOAD_URL, downloadUrl);
  assert.equal(context.__urls.GITEE_RELEASE_URL, giteeReleaseUrl);
  assert.equal(context.__urls.AUTOCLIPBOARD_WINDOWS_VERSION, autoClipboardWindowsVersion);
  assert.equal(context.__urls.AUTOCLIPBOARD_WINDOWS_RELEASE_TAG, autoClipboardWindowsReleaseTag);
  assert.equal(context.__urls.GITEE_WINDOWS_DOWNLOAD_URL, giteeWindowsDownloadUrl);
  assert.equal(context.__urls.GITHUB_WINDOWS_DOWNLOAD_URL, githubWindowsDownloadUrl);
  assert.deepEqual(downloadLinks.map((link) => link.href), [downloadUrl]);
  assert.deepEqual(giteeLinks.map((link) => link.href), [giteeReleaseUrl]);
  assert.deepEqual(giteeWindowsLinks.map((link) => link.href), [giteeWindowsDownloadUrl]);
  assert.deepEqual(githubWindowsLinks.map((link) => link.href), [githubWindowsDownloadUrl]);
  assert.deepEqual(giteeWindowsLinks.map((link) => link.download), [windowsFilename]);
  assert.deepEqual(githubWindowsLinks.map((link) => link.download), [windowsFilename]);
  assert.equal(giteeWindowsLinks[0].target, undefined);
  assert.equal(githubWindowsLinks[0].target, undefined);
});


test('homepage links the Agent setup page and installation requests remain copyable', async () => {
  const home = stripHtmlComments(read('index.html'));
  const skill = stripHtmlComments(read('skill.html'));
  assert.match(home, /href="skill\.html"/);
  assert.match(home, /<details class="legacy-downloads" id="release-downloads">/);
  assert.match(skill, /data-copy-install="agent-prompt"/);
  assert.match(skill, /data-copy-install="api-prompt"/);
  assert.match(skill, /data-copy-install="codex-gitee"/);
  assert.match(skill, /data-copy-install="codex-github"/);
  assert.match(skill, /data-copy-install="all-agents"/);
  assert.match(skill, /zko-ai-coding-handle@zko-lab/);
  assert.match(skill, /Gitee 国内源/);

  let clickHandler;
  let copiedText = '';
  const button = {
    dataset: { copyInstall: 'agent-prompt' },
    textContent: '复制给 Codex',
    addEventListener(type, callback) { if (type === 'click') clickHandler = callback; },
  };
  const status = { textContent: '' };
  const classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  const document = {
    documentElement: { classList },
    querySelectorAll(selector) {
      if (selector === '[data-copy-install]') return [button];
      if (selector === '[data-copy-status]') return [status];
      return [];
    },
    querySelector() { return null; },
    addEventListener() {},
  };
  const context = {
    document,
    navigator: { clipboard: { async writeText(text) { copiedText = text; } } },
    matchMedia() { return { matches: true }; },
    addEventListener() {},
    requestAnimationFrame(callback) { callback(); return 1; },
    IntersectionObserver: undefined,
    console,
  };
  context.window = context;
  context.globalThis = context;
  runInNewContext(read('script.js'), context);
  await clickHandler();

  assert.match(copiedText, /codex plugin marketplace add https:\/\/gitee\.com/);
  assert.match(copiedText, /npx skills add https:\/\/gitee\.com\/shan-yujun\/Communist-Manifesto-Releases\.git/);
  assert.match(copiedText, /Lijinzh\/Communist-Manifesto-Releases/);
  assert.equal(button.textContent, '已复制，粘贴给 Agent');
  assert.match(status.textContent, /安装内容已复制/);
  button.dataset.copyInstall = 'api-prompt';
  await clickHandler();
  assert.match(copiedText, /不要让我把真实 API Key 发到聊天里/);
});

test('script color selector updates pressed state and selected label', () => {
  const listeners = new Map();
  const gray = {
    dataset: { colorOption: '灰色' },
    setAttribute(name, value) { this[name] = value; },
    addEventListener(type, callback) { listeners.set(`gray:${type}`, callback); },
  };
  const red = {
    dataset: { colorOption: '红色' },
    setAttribute(name, value) { this[name] = value; },
    addEventListener(type, callback) { listeners.set(`red:${type}`, callback); },
  };
  const selectedColor = { textContent: '灰色' };
  const classList = { add() {}, remove() {}, contains() { return false; } };
  const document = {
    documentElement: { classList },
    querySelectorAll(selector) { return selector === '[data-color-option]' ? [gray, red] : []; },
    querySelector(selector) { return selector === '[data-selected-color]' ? selectedColor : null; },
    addEventListener() {},
  };
  const context = {
    document,
    matchMedia() { return { matches: true }; },
    addEventListener() {},
    requestAnimationFrame(callback) { callback(); return 1; },
    IntersectionObserver: undefined,
    console,
  };
  context.window = context;
  context.globalThis = context;
  runInNewContext(read('script.js'), context);
  listeners.get('red:click')();

  assert.equal(gray['aria-pressed'], 'false');
  assert.equal(red['aria-pressed'], 'true');
  assert.equal(selectedColor.textContent, '红色');
});

test('buyer guide files exist without being linked from public pages', () => {
  for (const path of [...buyerPageFiles, ...buyerAssetFiles]) requireFile(path);

  for (const page of pageFiles) {
    assert.doesNotMatch(read(page), new RegExp(escapeRegExp(buyerKitDir)));
  }

  if (existsSync(fileUrl('robots.txt'))) {
    assert.doesNotMatch(read('robots.txt'), new RegExp(escapeRegExp(buyerKitDir)));
  }
});

test('buyer pages are private-by-obscurity documents with shared navigation', () => {
  const titles = [];
  for (const page of buyerPageFiles) {
    const html = stripHtmlComments(read(page));
    titles.push(html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim());
    assert.match(html, /<meta\s+name="robots"\s+content="noindex, nofollow, noarchive"/i);
    assert.match(html, /<main\b[^>]*id="main-content"/i);
    assert.match(html, /class="buyer-header"/i);
    assert.match(html, /class="buyer-footer"/i);
    assert.match(html, /href="buyer-guide\.css"/i);
    assert.match(html, /src="buyer-guide\.js"/i);
    assert.match(html, /资料核对日期：2026-07-26/);
  }
  assert.equal(new Set(titles).size, buyerPageFiles.length);

  const overview = read(`${buyerKitDir}/index.html`);
  for (const href of ['ai-guide.html', 'coding-workflow.html', 'openless-typeless.html']) {
    assert.match(overview, new RegExp(`href=["']${escapeRegExp(href)}["']`));
  }
});

test('AI guide starts with CC-Switch and official provider setup', () => {
  const html = stripHtmlComments(read(`${buyerKitDir}/ai-guide.html`));
  const ccIndex = html.indexOf('先配置 CC-Switch');
  const toolsIndex = html.indexOf('选择 AI 工具');
  assert.ok(ccIndex >= 0 && toolsIndex > ccIndex);

  for (const phrase of [
    '备份现有配置',
    'YOUR_API_KEY_HERE',
    'Base URL',
    '成功标志',
    '国内直连',
    '可能需要科学上网',
    'DeepSeek',
    'OpenAI',
    'Anthropic Claude',
    'Google Gemini',
    'Kimi',
    '阿里云百炼',
    '火山方舟',
    'Marvis',
    'CodeBuddy',
    'TRAE',
    'Codex',
    'Claude Code',
    'Cursor',
    'Gemini CLI',
    'GitHub Copilot',
    'OpenClaw',
  ]) assert.match(html, new RegExp(escapeRegExp(phrase)));

  for (const url of [
    'https://ccswitch.io',
    'https://github.com/farion1231/cc-switch',
    'https://github.com/farion1231/cc-switch/releases/latest',
    'https://platform.deepseek.com/api_keys',
    'https://api-docs.deepseek.com/',
  ]) assert.match(html, new RegExp(escapeRegExp(url)));

  const toolCards = [...html.matchAll(/<article class="tool-card"[^>]*>([^]*?)<\/article>/gi)];
  assert.equal(toolCards.length, 11);
  for (const [, card] of toolCards) {
    assert.match(card, /<strong>上手：<\/strong>/);
    assert.match(card, /<strong>第一次任务：<\/strong>/);
    assert.match(card, /<strong>成功标志：<\/strong>/);
    assert.match(card, /href="https:\/\//);
  }
});

test('workflow guide teaches practical Skills usage', () => {
  const html = stripHtmlComments(read(`${buyerKitDir}/coding-workflow.html`));
  for (const phrase of [
    '第一次开发任务',
    'Brainstorming',
    'Writing Plans',
    'Test-Driven Development',
    'Systematic Debugging',
    'Verification Before Completion',
    'Requesting Code Review',
    'Receiving Code Review',
    'Finishing a Development Branch',
    'Documents',
    'PDF',
    'Spreadsheets',
    'Presentations',
    'ImageGen',
    'Visualize',
    'Browser Control',
    'Skill Installer',
    'Skill Creator',
    '/skills',
    '$skill-installer',
    'AutoClipboard',
  ]) assert.match(html, new RegExp(escapeRegExp(phrase)));

  for (const url of [
    'https://developers.openai.com/codex/skills',
    'https://github.com/openai/skills',
    'https://agentskills.io/specification',
  ]) assert.match(html, new RegExp(escapeRegExp(url)));

  const firstProject = html.match(/<section class="buyer-section" id="first-project"[^>]*>([^]*?)<\/section>/i)?.[1] ?? '';
  const workflowSteps = [...firstProject.matchAll(/<li><span>\d<\/span><div>([^]*?)<\/div><\/li>/gi)];
  assert.equal(workflowSteps.length, 8);
  for (const [, step] of workflowSteps) {
    assert.match(step, /class="copy-block"/);
    assert.match(step, /<strong>你需要确认：<\/strong>/);
    assert.match(step, /<strong>成功标志：<\/strong>/);
    assert.match(step, /<strong>下一步：<\/strong>/);
  }
});

test('buyer guide articles provide an explicit return-to-top link', () => {
  for (const page of buyerPageFiles.slice(1)) {
    assert.match(read(page), /<a[^>]+href="#main-content"[^>]*>返回顶部<\/a>/i);
  }
});

test('voice guide covers only the approved OpenLess and Typeless products', () => {
  const html = stripHtmlComments(read(`${buyerKitDir}/openless-typeless.html`));
  for (const phrase of [
    'OpenLess',
    'Typeless',
    'macOS / Windows / Linux',
    '第一次语音转文字',
    '麦克风权限',
    '快捷键冲突',
    '字库手柄',
    'AutoClipboard',
  ]) assert.match(html, new RegExp(escapeRegExp(phrase)));
  assert.doesNotMatch(html, /Openiless/);
  assert.doesNotMatch(html, /OpenTypeless/);
  for (const url of [
    'https://openless.top/',
    'https://github.com/Open-Less/openless',
    'https://www.typeless.com/zh-cn',
    'https://www.typeless.com/zh-cn/downloads',
  ]) assert.match(html, new RegExp(escapeRegExp(url)));
});

test('buyer pages use safe official links and contain no live secrets', () => {
  const combined = buyerPageFiles.map((page) => stripHtmlComments(read(page))).join('\n');
  for (const page of buyerPageFiles) {
    const externalAnchors = openingTags(read(page), 'a').filter((tag) =>
      /^https:\/\//.test(attributeValue(tag, 'href') ?? ''),
    );
    if (pageFiles.includes(page)) assert.ok(externalAnchors.length > 0, `${page} should expose official external links`);
    for (const anchor of externalAnchors) {
      assert.equal(attributeValue(anchor, 'target'), '_blank');
      assert.match(attributeValue(anchor, 'rel') ?? '', /(?:^|\s)noopener(?:\s|$)/);
      assert.match(attributeValue(anchor, 'rel') ?? '', /(?:^|\s)noreferrer(?:\s|$)/);
    }
  }
  assert.doesNotMatch(combined, /sk-[A-Za-z0-9_-]{20,}/);
  assert.doesNotMatch(combined, /AIza[0-9A-Za-z_-]{20,}/);
  assert.doesNotMatch(combined, /(?:api[_-]?key|token)\s*[:=]\s*["'][^"']{16,}["']/i);
  assert.match(combined, /YOUR_API_KEY_HERE/);
});

test('buyer guide assets provide responsive focus-safe progressive enhancement', () => {
  const css = read(`${buyerKitDir}/buyer-guide.css`).replace(/\/\*[^]*?\*\//g, '');
  for (const selector of ['.buyer-header', '.buyer-layout', '.route-grid', '.step-list', '.status-tag', '.copy-block', '.buyer-footer']) {
    assert.match(css, new RegExp(escapeRegExp(selector)));
  }
  assert.match(css, /@media\b[^{}]*\(\s*max-width\s*:/i);
  assert.match(css, /@media\b[^{}]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i);
  assert.match(css, /:focus-visible[^{}]*\{[^}]*(?:outline|box-shadow)\s*:/i);

  const script = read(`${buyerKitDir}/buyer-guide.js`);
  assert.match(script, /data-copy-button/);
  assert.match(script, /navigator\.clipboard/);
  assert.match(script, /复制成功/);
});
