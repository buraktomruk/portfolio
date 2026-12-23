import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/applytrackly/index.html', import.meta.url), 'utf8');

test('ApplyTrackly page: metadata, sitemap and local files are in place', () => {
  assert.ok(html.includes('<link rel="canonical" href="https://buraktomruk.com/applytrackly/">'));
  assert.ok(readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8').includes('<loc>https://buraktomruk.com/applytrackly/</loc>'));
  for (const [, path] of html.matchAll(/(?:src|href)="(\/applytrackly\/[^"]+)"/g)) {
    assert.ok(existsSync(new URL(`../public${path}`, import.meta.url)), `${path} is missing`);
  }
  assert.doesNotThrow(() => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]));
});

test('ApplyTrackly page: offers only the free extension, with no paid plan or competitor pricing', () => {
  const visible = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/, '');
  assert.ok(visible.includes('<p class="price">€0</p>'));
  assert.doesNotMatch(visible, /14[.,]99|add-on|[$£]\s?\d|€\s?[1-9]|free plan/i);
});

// Until the extension is live there is no store id, so the page says so instead of linking.
// Afterwards the button must point at a real item. A placeholder or both at once fails.
test('ApplyTrackly page: installs only through a real Chrome Web Store item', () => {
  const visible = html.replace(/<!--[\s\S]*?-->/g, '');
  const ids = [...visible.matchAll(/chromewebstore\.google\.com\/detail\/([^?"]*)/g)].map(([, id]) => id);
  for (const id of ids) assert.match(id, /^[a-p]{32}$/, 'The install link needs the live store id');
  assert.equal(visible.includes('Not in the Chrome Web Store yet'), ids.length === 0);
  assert.equal(visible.includes('Add to Chrome'), ids.length > 0);
});
