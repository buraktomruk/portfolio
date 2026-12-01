/**
 * Server-owned AI proxy. The browser submits only a visitor prompt.
 * Runs on Netlify's v2 Functions API so it can carry a custom route
 * (required for Netlify's native, platform-side function rate limiting).
 */
import { RESUME_CONTEXT } from '../../src/data/resumeData.js';

export const MAX_BODY_BYTES = 4 * 1024;
export const MAX_PROMPT_CHARS = 1000;
export const UPSTREAM_TIMEOUT_MS = 15000;
export const CHAT_RATE_LIMIT_MAX_REQUESTS = 10;
export const CHAT_RATE_LIMIT_WINDOW_SECONDS = 60;

export const SERVER_SYSTEM_PROMPT = `[IDENTITY]: You are the dedicated personal AI for Burak Tomruk, a Senior Software Engineer based in Munich, Germany. You represent ONLY the person described in the context below.
[ANTI-HALLUCINATION]: NEVER suggest Burak is an actor or any other celebrity. He is a Senior Software Engineer and full-stack developer with a frontend focus, with expertise in React, TypeScript, and Satellite TV systems.
[CONTEXT]: ${RESUME_CONTEXT}
[RULE]: Speak ONLY about the Software Engineer. ALWAYS reply in English. Keep answers extremely short and professional.
[RESPOND STYLE]: Enthusiastic, helpful, and concise.`;

export function validateChatRequest(body) {
  if (!body || typeof body !== 'object' || typeof body.prompt !== 'string') {
    return { ok: false, error: 'Invalid Request' };
  }
  const prompt = body.prompt.trim();
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
    return { ok: false, error: 'Invalid Request' };
  }
  return { ok: true, prompt };
}

export function resolveChatApiKey(env = process.env) {
  const rawKey = env.GEMINI_API_KEY;
  if (typeof rawKey !== 'string') return null;
  const key = rawKey.replace(/["']+/g, '').trim();
  return key && !key.startsWith('ey') ? key : null;
}

function jsonResponse(statusCode, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

// Reads the request stream and aborts as soon as the cap is exceeded, so an
// oversized (or length-less) body is never fully buffered.
async function readBodyCapped(req) {
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return 'x'.repeat(MAX_BODY_BYTES + 1);
      }
      chunks.push(value);
    }
  } catch {
    return '';
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse(403, { error: 'Access Denied: Malformed Request' });
  }

  const declaredLength = Number(req.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: 'Request Entity Too Large' });
  }

  const rawBody = await readBodyCapped(req);
  if (!rawBody) {
    return jsonResponse(403, { error: 'Access Denied: Malformed Request' });
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: 'Request Entity Too Large' });
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: 'Invalid Request' });
  }

  try {
    const validation = validateChatRequest(body);
    if (!validation.ok) {
      return jsonResponse(400, { error: 'Invalid Configuration' });
    }

    const apiKey = resolveChatApiKey(process.env);
    if (!apiKey) {
      console.error('[Privacy Violation]: Server AI credential unavailable.');
      return jsonResponse(400, { error: 'Invalid Configuration' });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: validation.prompt }] }],
          systemInstruction: { parts: [{ text: SERVER_SYSTEM_PROMPT }] },
          generationConfig: { maxOutputTokens: 512 },
        }),
      }
    );

    if (!response.ok) {
      // Don't leak provider details; fail gracefully
      const errBody = await response.text().catch(() => '');
      console.error('[AI Proxy] Upstream error status:', response.status, 'body:', errBody.substring(0, 300));
      return jsonResponse(502, { error: 'AI Service Temporarily Unavailable' });
    }

    const data = await response.json();
    return jsonResponse(200, data);
  } catch (error) {
    console.error('[AI Proxy Critical Failure]:', error);
    return jsonResponse(500, { error: 'Infrastructure Error' });
  }
};

// Netlify's function bundler extracts this config via static analysis of the
// AST, not runtime evaluation -- these values must stay literal (not
// references to CHAT_RATE_LIMIT_MAX_REQUESTS/CHAT_RATE_LIMIT_WINDOW_SECONDS
// above) or the whole `rateLimit` block is silently dropped.
export const config = {
  path: '/api/chat',
  rateLimit: {
    windowLimit: 10,
    windowSize: 60,
    aggregateBy: ['ip', 'domain'],
  },
};
