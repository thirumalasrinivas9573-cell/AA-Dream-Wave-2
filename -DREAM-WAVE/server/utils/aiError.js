/**
 * Shared typed AI error class and HTTP response normalizer.
 * Ensures consistent { success: false, code, message, retryable } responses
 * across all AI endpoints while logging the real underlying error server-side.
 */

class AiError extends Error {
  constructor(message, {
    code = 'AI_UNAVAILABLE',
    statusCode = 503,
    retryable = true,
    finishReason = null,
    cause = null,
  } = {}) {
    super(message || 'AI service is temporarily unavailable.');
    this.name = 'AiError';
    this.code = code;
    this.statusCode = statusCode;
    this.status = statusCode;
    this.retryable = Boolean(retryable);
    this.isAiError = true;
    if (finishReason) this.finishReason = finishReason;
    if (cause) this.cause = cause;
  }
}

function normalizeAiError(err) {
  if (!err) {
    return {
      statusCode: 503,
      code: 'AI_UNAVAILABLE',
      message: 'AI service is temporarily unavailable. Please try again.',
      retryable: true,
    };
  }

  const rawStatus = Number(err.statusCode || err.status || 0);
  const rawMsg = String(err.message || '');
  const rawCode = String(err.code || '').toUpperCase();

  // 429 / rate limited
  if (rawStatus === 429 || rawCode === 'RATE_LIMITED' || /rate[\s_-]?limit|too many requests|quota/i.test(rawMsg)) {
    return {
      statusCode: 429,
      code: 'RATE_LIMITED',
      message: 'AI rate limit reached. Please wait a moment and try again.',
      retryable: true,
    };
  }

  // Timeout
  if (
    rawStatus === 408 ||
    rawStatus === 504 ||
    rawCode === 'AI_TIMEOUT' ||
    rawCode === 'ETIMEDOUT' ||
    rawCode === 'ABORT_ERR' ||
    err.name === 'AbortError' ||
    /timed?\s*out|timeout|deadline exceeded/i.test(rawMsg)
  ) {
    return {
      statusCode: 503,
      code: 'AI_TIMEOUT',
      message: 'AI request timed out. Please try again.',
      retryable: true,
    };
  }

  // Invalid key / auth / permission configuration error
  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    rawCode === 'AI_CONFIG_ERROR' ||
    rawCode === 'INVALID_API_KEY' ||
    /invalid[\s_-]?api[\s_-]?key|unauthorized|authentication failed|not configured/i.test(rawMsg)
  ) {
    return {
      statusCode: 503,
      code: 'AI_CONFIG_ERROR',
      message: 'AI service is temporarily unavailable due to a configuration issue.',
      retryable: false,
    };
  }

  // Explicitly constructed AiError
  if (err.isAiError) {
    return {
      statusCode: rawStatus || 503,
      code: err.code || 'AI_UNAVAILABLE',
      message: err.message || 'AI service is temporarily unavailable. Please try again.',
      retryable: err.retryable !== false,
    };
  }

  // 4xx validation/not-found errors that are not AI provider failures
  if (rawStatus >= 400 && rawStatus < 500 && rawStatus !== 408 && rawStatus !== 429) {
    return {
      statusCode: rawStatus,
      code: err.code || 'REQUEST_ERROR',
      message: rawMsg || 'Request failed.',
      retryable: false,
    };
  }

  // Default: 502 / 503 / invalid JSON / network failure -> AI_UNAVAILABLE (503)
  return {
    statusCode: 503,
    code: 'AI_UNAVAILABLE',
    message: 'AI service is temporarily unavailable. Please try again.',
    retryable: true,
  };
}

function sendAiError(res, err, contextLabel = 'AI') {
  const normalized = normalizeAiError(err);
  console.error(
    `[${contextLabel}] status=${normalized.statusCode} code=${normalized.code} retryable=${normalized.retryable} err=${err?.message || 'unknown'}`,
    err?.finishReason ? `(finishReason=${err.finishReason})` : ''
  );
  return res.status(normalized.statusCode).json({
    success: false,
    code: normalized.code,
    message: normalized.message,
    retryable: normalized.retryable,
  });
}

module.exports = {
  AiError,
  normalizeAiError,
  sendAiError,
};
