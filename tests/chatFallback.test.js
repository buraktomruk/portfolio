import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { generateGeminiResponse } from '../src/utils/geminiApi.js';

function gatewayStatus(t, status) {
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: status < 400,
    status,
    json: async () => ({}),
  }));
  t.mock.method(console, 'error', () => {});
}

test('chat client flags a 503 gateway response as AI unavailable', async (t) => {
  gatewayStatus(t, 503);
  await assert.rejects(generateGeminiResponse('fallback check one'), (error) => {
    assert.equal(error.unavailable, true);
    return true;
  });
});

test('chat client does not treat other gateway failures as AI unavailable', async (t) => {
  gatewayStatus(t, 502);
  await assert.rejects(generateGeminiResponse('fallback check two'), (error) => {
    assert.equal(error.unavailable, false);
    return true;
  });
});

test('AI chat unavailable copy exists in every supported locale', async () => {
  for (const locale of ['en', 'de']) {
    const url = new URL(`../src/i18n/locales/${locale}/translation.json`, import.meta.url);
    const translations = JSON.parse(await readFile(url, 'utf8'));
    const copy = translations.chat?.unavailable;
    assert.equal(typeof copy, 'string', `${locale} chat.unavailable must be a string`);
    assert.notEqual(copy.trim(), '', `${locale} chat.unavailable must not be empty`);
    assert.notEqual(copy, translations.chat.offline, `${locale} chat.unavailable must differ from offline copy`);
  }
});
