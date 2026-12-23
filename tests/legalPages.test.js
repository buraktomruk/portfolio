import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FOOTER_MARKER, legalPagesPlugin, renderImpressum, renderPrivacy, resolveLegal } from '../scripts/legal-pages.js';

// Synthetic values only.
const DETAILS = {
  LEGAL_NAME: 'Test <Person>',
  LEGAL_STREET: 'Example Street 1',
  LEGAL_CITY: '00000 Exampletown',
  LEGAL_COUNTRY: 'Exampleland',
  LEGAL_EMAIL: 'owner@example.com',
};
const LIVE = { CONTEXT: 'production', LEGAL_PUBLISH: 'true', ...DETAILS };

test('legal pages: production builds nothing without explicit approval', () => {
  for (const env of [{ CONTEXT: 'production', ...DETAILS }, { CONTEXT: 'production', LEGAL_PUBLISH: 'yes', ...DETAILS }]) {
    assert.deepEqual(resolveLegal(env), { impressum: false, privacy: false, live: false, operator: null });
  }
  assert.throws(() => resolveLegal({ CONTEXT: 'production', LEGAL_PRIVACY_PUBLISH: 'true' }), /needs LEGAL_PUBLISH/);
});

test('legal pages: a build outside Netlify creates nothing', () => {
  assert.deepEqual(resolveLegal({ ...LIVE, CONTEXT: undefined }), { impressum: false, privacy: false, live: false, operator: null });
});

test('legal pages: previews never read the operator details', () => {
  for (const CONTEXT of ['deploy-preview', 'branch-deploy', 'dev']) {
    const legal = resolveLegal({ ...LIVE, CONTEXT, LEGAL_PRIVACY_PUBLISH: 'true' });
    const html = renderImpressum(legal) + renderPrivacy(legal, {});
    assert.equal(legal.live, false);
    for (const value of Object.values(DETAILS)) assert.ok(!html.includes(value));
    assert.ok(html.includes('[Operator name]') && html.includes('Preview with placeholders'));
  }
});

test('legal pages: an incomplete approval fails the build without printing values', () => {
  assert.throws(() => resolveLegal({ ...LIVE, LEGAL_STREET: ' ', LEGAL_EMAIL: undefined }), (error) => {
    assert.match(error.message, /LEGAL_STREET, LEGAL_EMAIL/);
    for (const value of Object.values(DETAILS)) assert.ok(!error.message.includes(value));
    return true;
  });
  assert.throws(() => resolveLegal({ ...LIVE, LEGAL_EMAIL: 'not-an-address' }), /not an email/);
});

test('legal pages: live output escapes values and the privacy notice needs its own approval', () => {
  const legal = resolveLegal(LIVE);
  assert.equal(legal.privacy, false);
  const html = renderImpressum(legal);
  assert.ok(html.includes('Test &#60;Person&#62;') && !html.includes('Preview with placeholders'));
  assert.equal(resolveLegal({ ...LIVE, LEGAL_PRIVACY_PUBLISH: 'true' }).privacy, true);
});

test('legal pages: the privacy notice follows the build configuration', () => {
  const legal = resolveLegal({ CONTEXT: 'deploy-preview' });
  const off = renderPrivacy(legal, {});
  assert.ok(off.includes('switched off') && !off.includes('Sentry'));
  const on = renderPrivacy(legal, { AI_CHAT_ENABLED: 'true', SENTRY_DSN: 'https://key@example.invalid/1' });
  assert.ok(on.includes('Gemini') && on.includes('Sentry') && !on.includes('example.invalid'));
});

test('legal pages: the build writes pages and footer links only when allowed', () => {
  for (const [env, expected] of [[{ CONTEXT: 'production' }, false], [LIVE, true]]) {
    const root = mkdtempSync(join(tmpdir(), 'legal-'));
    mkdirSync(join(root, 'dist', 'applytrackly'), { recursive: true });
    writeFileSync(join(root, 'dist', 'applytrackly', 'index.html'), `<footer>${FOOTER_MARKER}</footer>`);
    const plugin = legalPagesPlugin(resolveLegal(env), env);
    plugin.configResolved({ root, build: { outDir: 'dist' } });
    plugin.closeBundle();
    const product = readFileSync(join(root, 'dist', 'applytrackly', 'index.html'), 'utf8');
    assert.equal(existsSync(join(root, 'dist', 'impressum', 'index.html')), expected);
    assert.equal(existsSync(join(root, 'dist', 'privacy', 'index.html')), false);
    assert.equal(product.includes('href="/impressum/"'), expected);
    assert.ok(!product.includes('/privacy/') && !product.includes(FOOTER_MARKER));
    rmSync(root, { recursive: true });
  }
});

test('legal pages: the source footer of the product page keeps the insertion marker', () => {
  assert.ok(readFileSync(new URL('../public/applytrackly/index.html', import.meta.url), 'utf8').includes(FOOTER_MARKER));
});
