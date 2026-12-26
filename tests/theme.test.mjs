import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('local account compatibility theme keeps its existing assets and persistence', () => {
  const script = read('pixel-preview.js');
  const css = read('pixel-preview.css');
  const assets = readdirSync(new URL('../assets/themes/', import.meta.url)).filter((name) => name.endsWith('.webp'));

  assert.equal(assets.length, 17);
  for (const asset of assets) assert.match(script, new RegExp(asset.replaceAll('.', '\\.')));
  assert.match(script, /zko\.pixel\.theme\.v1/);
  assert.match(script, /buildZkoThemePicker/);
  assert.match(script, /localStorage\.setItem/);
  assert.match(css, /\.zko-theme-panel/);
  assert.match(css, /@media \(max-width:\s*700px\)/);
  assert.match(css, /--theme-scene/);
});

test('the public site uses one shared accessible green theme', () => {
  for (const page of ['index.html', 'one-guide.html', 'guide.html', 'docs.html', 'skill.html', 'voice.html', 'voice-free.html', 'voice-premium.html', 'pricing.html', 'old-page.html']) {
    const html = read(page);
    assert.match(html, page === 'index.html' ? /site\.css\?v=20261226-one13-menu"/ : /site\.css\?v=20261224-v3-1/, page);
    assert.match(html, /ZKOLAB <small>ONE<\/small>/, page);
    assert.doesNotMatch(html, /pixel-preview\.js|zko-theme-panel/, page);
  }
  const css = read('site.css');
  assert.match(css, /--bg:\s*#0c1916/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
