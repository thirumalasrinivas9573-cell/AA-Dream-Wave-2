#!/usr/bin/env node
/**
 * Read-only AI reliability probe for Dream Wave.
 * 1. Sends one tiny direct call to each configured provider (Gemini, Groq).
 * 2. Logs in as demo.student@dreamwave.demo via curl (never prints the token or secrets).
 * 3. Calls POST /api/mentor/chat, /api/roadmap/generate, /api/lesson/generate,
 *    and /api/goals/intelligence/clarify.
 * 4. Prints a markdown status table:
 *    Feature | Status | Latency | Provider | Root Cause
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const { execFileSync } = require('child_process');
const OpenAI = require('openai');

const BASE_URL = (process.env.PROBE_BASE_URL || `http://127.0.0.1:${process.env.PORT || 5001}`).replace(/\/$/, '');
const DEMO_EMAIL = process.env.DEMO_STUDENT_EMAIL || 'demo.student@dreamwave.demo';
const DEMO_PASSWORD = process.env.DEMO_STUDENT_PASSWORD || 'DemoStudent@2026';
const PRIMARY_PROVIDER = String(process.env.AI_PROVIDER_PRIMARY || 'gemini').toLowerCase();
const FALLBACK_PROVIDER = String(process.env.AI_PROVIDER_FALLBACK || 'groq').toLowerCase();
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 25000;

function formatMs(ms) {
  return `${Math.round(ms)}ms`;
}

function classifyError(err, httpStatus = 0, body = null) {
  const code = String(body?.code || err?.code || '').toUpperCase();
  const msg = String(body?.message || err?.message || 'Unknown error');
  if (code === 'AI_TIMEOUT' || err?.name === 'AbortError' || /timed?\s*out|timeout|etimedout/i.test(msg)) {
    return { status: 'TIMEOUT', cause: msg.slice(0, 100) };
  }
  if (httpStatus === 429 || code === 'RATE_LIMITED') {
    return { status: 'ERROR', cause: `429 RATE_LIMITED: ${msg.slice(0, 80)}` };
  }
  return { status: 'ERROR', cause: `${httpStatus ? `HTTP ${httpStatus} ` : ''}${code ? `${code}: ` : ''}${msg.slice(0, 80)}` };
}

async function probeProvider(name, { apiKey, model, baseURL }) {
  const started = Date.now();
  if (!apiKey || !model) {
    return {
      feature: `Provider: ${name}`,
      status: 'ERROR',
      latency: formatMs(Date.now() - started),
      provider: name,
      cause: !apiKey ? 'API key not set' : 'Model env var not set',
    };
  }

  try {
    const client = new OpenAI({ apiKey, baseURL, maxRetries: 0, timeout: Math.min(TIMEOUT_MS, 20000) });
    const res = await client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: 'Reply with just OK.' }],
      max_tokens: 64,
      temperature: 0,
    });
    const text = String(res?.choices?.[0]?.message?.content || '').trim();
    return {
      feature: `Provider: ${name}`,
      status: text ? 'OK' : 'ERROR',
      latency: formatMs(Date.now() - started),
      provider: `${name} (${model})`,
      cause: text ? '-' : 'Empty completion content',
    };
  } catch (err) {
    const { status, cause } = classifyError(err, Number(err?.status || err?.statusCode || 0));
    return {
      feature: `Provider: ${name}`,
      status,
      latency: formatMs(Date.now() - started),
      provider: `${name} (${model})`,
      cause,
    };
  }
}

function loginViaCurl() {
  const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const payload = JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD, portal: 'student' });
  const raw = execFileSync(
    curlBin,
    ['-sS', '--max-time', '30', '-X', 'POST', '-H', 'Content-Type: application/json', '-d', payload, `${BASE_URL}/api/auth/login`],
    { encoding: 'utf8', timeout: 32000 }
  );
  const parsed = JSON.parse(raw);
  const token = parsed.token || parsed.data?.token;
  if (!token) {
    throw new Error(`Demo login failed: ${parsed.message || 'no token returned'}`);
  }
  return token;
}

async function fetchJson(path, { method = 'GET', token, body = null, timeoutMs = 90000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const latency = Date.now() - started;
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    return { ok: res.ok, status: res.status, data, latency };
  } finally {
    clearTimeout(timer);
  }
}

async function probeEndpoint(feature, path, token, body, expectedProvider, timeoutMs = 90000) {
  const started = Date.now();
  try {
    const res = await fetchJson(path, { method: 'POST', token, body, timeoutMs });
    if (res.ok && res.data?.success) {
      const isFallback = Boolean(res.data?.fallback);
      return {
        feature,
        status: isFallback ? 'FALLBACK' : 'OK',
        latency: formatMs(res.latency),
        provider: res.data?.provider || expectedProvider,
        cause: isFallback ? 'Returned fallback payload' : '-',
      };
    }
    const { status, cause } = classifyError(null, res.status, res.data);
    return {
      feature,
      status,
      latency: formatMs(res.latency),
      provider: '-',
      cause,
    };
  } catch (err) {
    const { status, cause } = classifyError(err);
    return {
      feature,
      status,
      latency: formatMs(Date.now() - started),
      provider: '-',
      cause,
    };
  }
}

function printTable(rows) {
  console.log('\n| Feature | Status | Latency | Provider | Root Cause |');
  console.log('| :--- | :--- | :--- | :--- | :--- |');
  for (const r of rows) {
    console.log(`| ${r.feature} | ${r.status} | ${r.latency} | ${r.provider} | ${r.cause} |`);
  }
  console.log('');
}

async function main() {
  const rows = [];

  // 1. Direct provider probes
  const geminiRes = await probeProvider('gemini', {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  });
  rows.push(geminiRes);

  const groqRes = await probeProvider('groq', {
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL,
    baseURL: 'https://api.groq.com/openai/v1',
  });
  rows.push(groqRes);

  const expectedProvider =
    (PRIMARY_PROVIDER === 'gemini' && geminiRes.status === 'OK')
      ? `gemini (${process.env.GEMINI_MODEL})`
      : (PRIMARY_PROVIDER === 'groq' && groqRes.status === 'OK')
        ? `groq (${process.env.GROQ_MODEL})`
        : (FALLBACK_PROVIDER === 'groq' && groqRes.status === 'OK')
          ? `groq-fallback (${process.env.GROQ_MODEL})`
          : (FALLBACK_PROVIDER === 'gemini' && geminiRes.status === 'OK')
            ? `gemini-fallback (${process.env.GEMINI_MODEL})`
            : 'unknown';

  // 2. Login via curl (never print token)
  let token;
  try {
    token = loginViaCurl();
  } catch (err) {
    rows.push({
      feature: 'Auth (demo student)',
      status: 'ERROR',
      latency: '-',
      provider: '-',
      cause: err.message.slice(0, 100),
    });
    printTable(rows);
    process.exitCode = 1;
    return;
  }

  // 3. Find an existing demo goal for roadmap/generate
  let goalId = null;
  try {
    const goalsRes = await fetchJson('/api/goals', { method: 'GET', token, timeoutMs: 15000 });
    const goals = goalsRes.data?.goals || goalsRes.data?.data || [];
    goalId = goals[0]?._id || null;
  } catch {
    goalId = null;
  }

  // 4. Endpoint probes
  rows.push(
    await probeEndpoint(
      'POST /api/mentor/chat',
      '/api/mentor/chat',
      token,
      { message: 'Give 1 concise tip for learning SQL indexing.' },
      expectedProvider,
      45000
    )
  );

  if (goalId) {
    rows.push(
      await probeEndpoint(
        'POST /api/roadmap/generate',
        '/api/roadmap/generate',
        token,
        { goalId },
        expectedProvider,
        120000
      )
    );
  } else {
    rows.push({
      feature: 'POST /api/roadmap/generate',
      status: 'ERROR',
      latency: '-',
      provider: '-',
      cause: 'No existing goal found for demo student',
    });
  }

  rows.push(
    await probeEndpoint(
      'POST /api/lesson/generate',
      '/api/lesson/generate',
      token,
      { topic: 'HTTP Status Codes', category: 'Technology', difficulty: 'Beginner', context: 'ai-probe' },
      expectedProvider,
      60000
    )
  );

  rows.push(
    await probeEndpoint(
      'POST /api/goals/intelligence/clarify',
      '/api/goals/intelligence/clarify',
      token,
      { ambition: 'Become a backend Node.js engineer' },
      expectedProvider,
      45000
    )
  );

  printTable(rows);
  const failed = rows.filter((r) => r.status !== 'OK');
  if (failed.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[ai-probe] Fatal error:', err.message);
  process.exit(1);
});
