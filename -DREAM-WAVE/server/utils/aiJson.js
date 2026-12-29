const { AiError } = require('./aiError');

/**
 * Strip surrounding markdown code fences (```json ... ``` or ``` ... ```).
 */
function stripMarkdownFences(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    text = fenced[1].trim();
  } else {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return text;
}

/**
 * Extract the first balanced JSON object ({...}) or array ([...]) from text,
 * respecting JSON string literals and escape sequences.
 * Returns { slice: string | null, started: boolean, truncated: boolean }.
 */
function extractFirstJsonSlice(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { slice: null, started: false, truncated: false };
  }

  let start = -1;
  let openChar = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{' || ch === '[') {
      start = i;
      openChar = ch;
      break;
    }
  }
  if (start === -1) {
    return { slice: null, started: false, truncated: false };
  }

  const stack = [openChar === '{' ? '}' : ']'];
  let inString = false;
  let escaped = false;

  for (let i = start + 1; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      stack.push('}');
    } else if (ch === '[') {
      stack.push(']');
    } else if (ch === '}' || ch === ']') {
      if (stack.length && stack[stack.length - 1] === ch) {
        stack.pop();
        if (stack.length === 0) {
          return { slice: text.slice(start, i + 1), started: true, truncated: false };
        }
      } else {
        // Mismatched bracket — stop scanning
        return { slice: null, started: true, truncated: false };
      }
    }
  }

  // Reached end of string with unclosed brackets/strings -> truncated JSON
  return { slice: null, started: true, truncated: true };
}

/**
 * Detect whether a model output looks like truncated JSON.
 */
function isLikelyTruncatedJson(raw, finishReason = null) {
  if (String(finishReason || '').toLowerCase() === 'length') return true;
  const cleaned = stripMarkdownFences(raw);
  const { truncated } = extractFirstJsonSlice(cleaned);
  return truncated;
}

/**
 * Strip fences, extract first JSON object/array, and parse safely.
 * Throws a typed AiError on failure.
 */
function parseAiJson(raw, { finishReason = null, label = 'AI' } = {}) {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new AiError(`${label} returned empty response.`, {
      code: 'AI_UNAVAILABLE',
      statusCode: 503,
      retryable: true,
      finishReason,
    });
  }

  const cleaned = stripMarkdownFences(raw);

  // 1. Direct parse
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed !== null && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // Fall through to balanced extraction
  }

  // 2. Balanced first JSON object or array extraction
  const { slice, truncated } = extractFirstJsonSlice(cleaned);
  if (slice) {
    try {
      const parsed = JSON.parse(slice);
      if (parsed !== null && typeof parsed === 'object') {
        return parsed;
      }
    } catch {
      // Fall through to error
    }
  }

  const isTruncated = truncated || String(finishReason || '').toLowerCase() === 'length';
  throw new AiError(
    isTruncated
      ? `${label} returned truncated JSON (finish_reason=${finishReason || 'unknown'}).`
      : `${label} returned unparseable JSON.`,
    {
      code: 'AI_UNAVAILABLE',
      statusCode: 503,
      retryable: true,
      finishReason,
    }
  );
}

/**
 * Non-throwing variant: returns parsed object/array or fallback.
 */
function tryParseAiJson(raw, fallback = null) {
  try {
    return parseAiJson(raw);
  } catch {
    return fallback;
  }
}

/**
 * Execute an OpenAI-compatible chat completion expecting JSON, parse with parseAiJson,
 * and on unparseable/truncated output retry ONCE with "return valid JSON only".
 * Throws a typed AiError (HTTP 503, code: AI_UNAVAILABLE, retryable: true) if both attempts fail.
 */
async function callJsonWithRetry(clientOrFn, requestParams, { label = 'AI', validator = null } = {}) {
  const invoke = typeof clientOrFn === 'function'
    ? clientOrFn
    : (params) => clientOrFn.chat.completions.create(params);

  let lastErr = null;
  let params = { ...requestParams };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await invoke(params);
      const choice = res?.choices?.[0];
      const content = choice?.message?.content;
      const finishReason = choice?.finish_reason || null;

      const parsed = parseAiJson(content, { finishReason, label });
      if (typeof validator === 'function' && !validator(parsed)) {
        throw new AiError(`${label} returned JSON that failed structure validation.`, {
          code: 'AI_UNAVAILABLE',
          statusCode: 503,
          retryable: true,
          finishReason,
        });
      }
      return parsed;
    } catch (err) {
      lastErr = err;
      const status = Number(err?.statusCode || err?.status || 0);

      // Do not retry non-JSON provider errors like 400/401/403/404/429 (provider fallback already handled in openaiClient)
      const isParseOrStructureErr = Boolean(err?.isAiError);
      if (!isParseOrStructureErr || attempt >= 2) {
        if (err?.isAiError) throw err;
        // Let non-parse errors propagate with their original status/code
        if ([400, 401, 403, 404, 429].includes(status)) throw err;
        throw new AiError(err?.message || `${label} request failed.`, {
          code: 'AI_UNAVAILABLE',
          statusCode: 503,
          retryable: true,
          finishReason: err?.finishReason || null,
          cause: err,
        });
      }

      const wasTruncated = String(err.finishReason || '').toLowerCase() === 'length'
        || /truncated/i.test(err.message || '');
      const retryNote = wasTruncated
        ? 'Your previous JSON output was truncated. Return valid JSON only (complete and properly closed) with concise values so it fits within the token limit.'
        : 'Your previous output was not valid JSON. Return valid JSON only — no markdown, no code fences, no extra text.';

      console.warn(`[aiJson:${label}] Attempt 1 failed (${err.message}); retrying once with strict JSON instruction.`);
      params = {
        ...requestParams,
        messages: [
          ...(Array.isArray(requestParams.messages) ? requestParams.messages : []),
          { role: 'user', content: retryNote },
        ],
      };
    }
  }

  throw lastErr || new AiError(`${label} failed to return valid JSON.`, {
    code: 'AI_UNAVAILABLE',
    statusCode: 503,
    retryable: true,
  });
}

module.exports = {
  stripMarkdownFences,
  extractFirstJsonSlice,
  isLikelyTruncatedJson,
  parseAiJson,
  tryParseAiJson,
  callJsonWithRetry,
};
