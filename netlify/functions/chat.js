/**
 * Server-owned AI proxy. The browser submits only a visitor prompt.
 * Runs on Netlify's v2 Functions API so it can carry a custom route
 * (required for Netlify's native, platform-side function rate limiting).
 */
import { Redis } from '@upstash/redis';
import { RESUME_CONTEXT } from '../../src/data/resumeData.js';
import { hasValidHttpUrl, resolveOptionalRedisToken } from '../../src/shared/githubStats.js';

export const MAX_BODY_BYTES = 4 * 1024;
export const MAX_PROMPT_CHARS = 1000;
export const UPSTREAM_TIMEOUT_MS = 15000;
export const CHAT_RATE_LIMIT_MAX_REQUESTS = 10;
export const CHAT_RATE_LIMIT_WINDOW_SECONDS = 60;
export const CHAT_BUDGET_TTL_SECONDS = 2 * 24 * 60 * 60;
export const CHAT_UNAVAILABLE_ERROR = 'AI Chat Unavailable';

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

// AI chat is opt-in: anything other than an explicit "true" keeps it off.
export function resolveChatEnabled(env = process.env) {
  return typeof env.AI_CHAT_ENABLED === 'string' && env.AI_CHAT_ENABLED.trim().toLowerCase() === 'true';
}

// Global daily cap on Gemini calls. Missing or non-positive values return null,
// which the handler treats as an unavailable budget control (fail closed).
export function resolveDailyChatLimit(env = process.env) {
  const raw = env.CHAT_DAILY_REQUEST_LIMIT;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) return null;
  const limit = Number(raw.trim());
  return Number.isSafeInteger(limit) && limit > 0 ? limit : null;
}

// Reuses the Upstash Redis already configured for the GitHub functions.
export function createChatBudgetRedis(env = process.env) {
  const url = hasValidHttpUrl(env.UPSTASH_REDIS_REST_URL) ? env.UPSTASH_REDIS_REST_URL : undefined;
  const token = resolveOptionalRedisToken(env.UPSTASH_REDIS_REST_TOKEN);
  // automaticDeserialization is off so the budget validator sees the raw
  // storage result; the client would otherwise turn a numeric string into a number.
  return url && token ? new Redis({ url, token, automaticDeserialization: false }) : null;
}

export function chatBudgetKey(now) {
  return `chat_budget:${now.toISOString().slice(0, 10)}`;
}

// Only a positive safe integer is a usable INCR result. Anything else (null,
// numeric strings, fractions, NaN, Infinity, unsafe integers) is malformed.
function isValidBudgetCount(count) {
  return typeof count === 'number' && Number.isSafeInteger(count) && count > 0;
}

// INCR is atomic, so concurrent requests cannot overshoot the cap. Returns
// true when this request is within the day's budget. Rejects if Redis fails
// or returns a malformed counter, so the caller fails closed.
export async function reserveDailyChatBudget(redis, limit, now) {
  const key = chatBudgetKey(now);
  const count = await redis.incr(key);
  // Refresh the expiry before validating so a malformed key cannot persist without a TTL.
  await redis.expire(key, CHAT_BUDGET_TTL_SECONDS);
  if (!isValidBudgetCount(count)) {
    throw new Error('Malformed budget counter');
  }
  return count <= limit;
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

// Single fallback for every fail-closed case, so the client shows a non-AI
// contact message instead of an "AI is briefly offline" retry message.
function unavailableResponse() {
  return jsonResponse(503, { error: CHAT_UNAVAILABLE_ERROR });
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

    // Fail closed: chat stays off unless it is explicitly enabled and both the
    // global daily cap and its durable counter are configured.
    if (!resolveChatEnabled(process.env)) {
      return unavailableResponse();
    }
    const dailyLimit = resolveDailyChatLimit(process.env);
    const budgetRedis = dailyLimit ? createChatBudgetRedis(process.env) : null;
    if (!budgetRedis) {
      return unavailableResponse();
    }

    const apiKey = resolveChatApiKey(process.env);
    if (!apiKey) {
      console.error('[Privacy Violation]: Server AI credential unavailable.');
      return jsonResponse(400, { error: 'Invalid Configuration' });
    }

    // Reserve budget before the paid call. A budget store error is not a
    // reason to call Gemini anyway; the prompt is never logged here.
    let withinBudget;
    try {
      withinBudget = await reserveDailyChatBudget(budgetRedis, dailyLimit, new Date());
    } catch {
      console.error('[AI Chat Budget]: Durable budget store unavailable; AI chat is disabled for this request.');
      return unavailableResponse();
    }
    if (!withinBudget) {
      return unavailableResponse();
    }

    // The key travels in a header, not the URL, so it cannot appear in
    // provider-side or platform request logs that record URLs.
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: "POST",
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: validation.prompt }] }],
          systemInstruction: { parts: [{ text: SERVER_SYSTEM_PROMPT }] },
          generationConfig: { maxOutputTokens: 512 },
        }),
      }
    );

    if (!response.ok) {
      // Log the status only: provider bodies are not needed to diagnose and
      // may echo request content.
      console.error('[AI Proxy] Upstream error status:', response.status);
      return jsonResponse(502, { error: 'AI Service Temporarily Unavailable' });
    }

    const data = await response.json();
    return jsonResponse(200, data);
  } catch (error) {
    // Log only the error class. Raw error objects can carry the request URL,
    // and the key was previously in that URL.
    console.error('[AI Proxy Critical Failure]:', error?.name ?? 'UnknownError');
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
