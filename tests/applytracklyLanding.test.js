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

test('ApplyTrackly page: the unreleased add-on is never presented as buyable', () => {
  assert.ok(html.includes('once, planned') && html.includes('You can’t buy this yet'));
});

// Merging to main publishes the site. This fails on purpose until the extension is live and
// STORE_ITEM_ID in public/applytrackly/index.html is replaced with the real Chrome Web Store id.
test('ApplyTrackly page: the install button points at a real Chrome Web Store item', () => {
  const id = html.match(/chromewebstore\.google\.com\/detail\/([^?"]+)/)?.[1];
  assert.match(id ?? '', /^[a-p]{32}$/, 'Replace STORE_ITEM_ID with the live store id before merging');
});
