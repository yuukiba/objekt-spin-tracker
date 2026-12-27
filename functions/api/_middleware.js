const MAX_BODY_SIZE = 5 * 1024 * 1024;
const RATE_LIMIT_WINDOW = 60;
const RATE_LIMIT_MAX = 120;

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

let rateTablePromise = null;
let lastCleanupWindow = 0;

function ensureRateTable(env) {
  if (!rateTablePromise) {
    rateTablePromise = env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS rate_limits (ip TEXT NOT NULL, window_key INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (ip, window_key))'
    ).run().catch((e) => {
      rateTablePromise = null;
      throw e;
    });
  }
  return rateTablePromise;
}

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS },
  });
}

export async function onRequest(context) {
  const { request, env, next } = context;

  // OPTIONS preflight — pass through directly
  if (request.method === 'OPTIONS') return next();

  // ── Request body size limit ──
  // Require an explicit Content-Length for body-bearing methods so a chunked /
  // header-less request cannot bypass the 5 MB cap.
  const method = request.method;
  if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    const clHeader = request.headers.get('Content-Length');
    const contentLength = clHeader === null ? NaN : Number(clHeader);
    if (!Number.isFinite(contentLength) || contentLength < 0) {
      return jsonError('Content-Length header required', 411);
    }
    if (contentLength > MAX_BODY_SIZE) {
      return jsonError('Request body too large', 413);
    }
  }

  // ── Rate limiting (D1) ──
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const windowKey = Math.floor(Date.now() / 1000 / RATE_LIMIT_WINDOW);

  try {
    await ensureRateTable(env);
    const row = await env.DB.prepare(
      'INSERT INTO rate_limits (ip, window_key, count) VALUES (?, ?, 1) ON CONFLICT(ip, window_key) DO UPDATE SET count = count + 1 RETURNING count'
    ).bind(ip, windowKey).first();

    // Opportunistic TTL cleanup: run at most once per window per isolate.
    if (windowKey !== lastCleanupWindow) {
      lastCleanupWindow = windowKey;
      await env.DB.prepare('DELETE FROM rate_limits WHERE window_key < ?').bind(windowKey - 2).run();
    }

    if (row && row.count > RATE_LIMIT_MAX) {
      return jsonError('Rate limit exceeded', 429);
    }
  } catch (e) {
    // Rate limit failure must not block the request
    console.error('Rate limit check failed:', e.message);
  }

  // ── Process request and append security headers ──
  const response = await next();

  const newHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!newHeaders.has(k)) newHeaders.set(k, v);
  }
  if (!newHeaders.has('Cache-Control') && request.url.includes('/api/')) {
    newHeaders.set('Cache-Control', 'no-store');
  }

  return new Response(response.body, { status: response.status, headers: newHeaders });
}
