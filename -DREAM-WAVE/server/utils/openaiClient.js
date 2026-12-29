/**
 * Shared AI client adapter supporting env-driven primary/fallback switching
 * between Google Gemini and Groq via OpenAI-compatible endpoints.
 * Keeps existing exports { getOpenAI, openai, getApiKey, getModel } unchanged.
 */
const OpenAI = require('openai');
const geminiService = require('../services/geminiService');

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_TIMEOUT_MS = 25000;

let _groqClient = null;
let _cachedGroqKey = null;

function getTimeoutMs() {
  return Number(process.env.AI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
}

function getGroqApiKey() {
  return (process.env.GROQ_API_KEY || '').trim();
}

function getGroqModel() {
  return (process.env.GROQ_MODEL || '').trim();
}

function getGroqBaseUrl() {
  return (process.env.GROQ_BASE_URL || GROQ_BASE_URL).trim();
}

function getGeminiApiKey() {
  return geminiService.getApiKey();
}

function getGeminiModel() {
  return geminiService.getModel();
}

function getProviderConfig(provider) {
  if (provider === 'groq') {
    return {
      name: 'groq',
      apiKey: getGroqApiKey(),
      model: getGroqModel(),
      baseURL: getGroqBaseUrl(),
      keyEnv: 'GROQ_API_KEY',
      modelEnv: 'GROQ_MODEL',
    };
  }
  if (provider === 'gemini') {
    return {
      name: 'gemini',
      apiKey: getGeminiApiKey(),
      model: getGeminiModel(),
      baseURL: (process.env.GEMINI_BASE_URL || GEMINI_BASE_URL).trim(),
      keyEnv: 'GEMINI_API_KEY',
      modelEnv: 'GEMINI_MODEL',
    };
  }
  return null;
}

function getGroqClient() {
  const key = getGroqApiKey();
  if (!key) {
    const err = new Error('GROQ_API_KEY is missing or empty in environment.');
    err.statusCode = 503;
    err.code = 'MISSING_GROQ_API_KEY';
    throw err;
  }
  if (_groqClient && _cachedGroqKey === key) {
    return _groqClient;
  }
  _groqClient = new OpenAI({
    apiKey: key,
    baseURL: getGroqBaseUrl(),
    timeout: getTimeoutMs(),
    maxRetries: 0,
  });
  _cachedGroqKey = key;
  return _groqClient;
}

function normalizeProvider(raw, fallbackValue) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'gemini' || val === 'groq' || val === 'none') return val;
  return fallbackValue;
}

function getPrimaryProvider() {
  const configured = normalizeProvider(process.env.AI_PROVIDER_PRIMARY, 'gemini');
  return configured === 'none' ? 'gemini' : configured;
}

function getFallbackProvider(primary = getPrimaryProvider()) {
  const raw = process.env.AI_PROVIDER_FALLBACK;
  if (raw !== undefined && String(raw).trim() !== '') {
    const normalized = normalizeProvider(raw, 'none');
    return normalized === primary ? 'none' : normalized;
  }
  const candidate = primary === 'gemini' ? 'groq' : 'gemini';
  return hasProviderKey(candidate) ? candidate : 'none';
}

function hasProviderKey(provider) {
  const cfg = getProviderConfig(provider);
  return Boolean(cfg && cfg.apiKey);
}

function getProviderModel(provider) {
  const cfg = getProviderConfig(provider);
  return cfg ? cfg.model : '';
}

function getProviderClient(provider) {
  return provider === 'groq' ? getGroqClient() : geminiService.getClient();
}

function isFallbackEligibleError(err) {
  if (!err) return false;
  const status = Number(err.status || err.statusCode || 0);
  if ([400, 401, 403, 408, 429, 500, 502, 503, 504].includes(status)) return true;
  if (
    ['ETIMEDOUT', 'ECONNABORTED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'APIConnectionTimeoutError', 'APIConnectionError'].includes(
      err.code || err.name
    )
  ) {
    return true;
  }
  return /timeout|timed out|rate limit|quota|resource_exhausted|overloaded|service unavailable|temporarily unavailable|network|fetch failed|api key|unauthorized|invalid_api_key/i.test(
    String(err.message || '')
  );
}

function resolveModelForProvider(provider, requestedModel, isFallback) {
  const configuredModel = getProviderModel(provider);
  if (isFallback || !requestedModel) {
    return configuredModel;
  }
  const otherProvider = provider === 'gemini' ? 'groq' : 'gemini';
  const otherModel = getProviderModel(otherProvider);
  if (otherModel && requestedModel === otherModel) {
    return configuredModel;
  }
  return configuredModel || requestedModel;
}

function getApiKey() {
  const primary = getPrimaryProvider();
  if (primary === 'groq') {
    return getGroqApiKey() || getGeminiApiKey();
  }
  return getGeminiApiKey() || getGroqApiKey();
}

function getModel() {
  const primary = getPrimaryProvider();
  if (hasProviderKey(primary)) return getProviderModel(primary);
  const fallback = getFallbackProvider(primary);
  if (fallback !== 'none' && hasProviderKey(fallback)) return getProviderModel(fallback);
  return getProviderModel(primary);
}

function validateAndSummarizeAiProviders({ fatalInProduction = true, log = console } = {}) {
  const primary = getPrimaryProvider();
  const fallback = getFallbackProvider(primary);
  const warnings = [];

  const checkProvider = (name, roleLabel) => {
    if (!name || name === 'none') return null;
    const cfg = getProviderConfig(name);
    if (!cfg) return null;
    if (!cfg.apiKey) {
      warnings.push(`[AIClient] Skipping ${roleLabel} provider "${name}": ${cfg.keyEnv} is not set.`);
      return null;
    }
    if (!cfg.model) {
      warnings.push(`[AIClient] Provider "${name}" has ${cfg.keyEnv} set but ${cfg.modelEnv} is not set.`);
    }
    return cfg;
  };

  const primaryCfg = checkProvider(primary, 'primary');
  const fallbackCfg = checkProvider(fallback, 'fallback');

  warnings.forEach((w) => (log.warn || console.warn)(w));

  const hasAnyKey = Boolean(primaryCfg || fallbackCfg);
  if (!hasAnyKey) {
    const msg = 'No AI provider API key is configured. Set GEMINI_API_KEY and/or GROQ_API_KEY.';
    if (fatalInProduction && process.env.NODE_ENV === 'production') {
      const err = new Error(msg);
      err.code = 'MISSING_AI_PROVIDER_KEY';
      throw err;
    }
    (log.warn || console.warn)(`[AIClient] ${msg}`);
  }

  const primaryLabel = primaryCfg ? `${primaryCfg.name}(model=${primaryCfg.model || 'unset'})` : 'none';
  const fallbackLabel = fallbackCfg ? `${fallbackCfg.name}(model=${fallbackCfg.model || 'unset'})` : 'none';
  const summaryLine = `AI providers: primary=${primaryLabel}, fallback=${fallbackLabel}`;
  (log.info || console.log)(summaryLine);

  return {
    primary: primaryCfg ? primaryCfg.name : 'none',
    primaryModel: primaryCfg ? primaryCfg.model : '',
    fallback: fallbackCfg ? fallbackCfg.name : 'none',
    fallbackModel: fallbackCfg ? fallbackCfg.model : '',
    summaryLine,
    warnings,
  };
}

async function callProviderCompletion(provider, params, rest, isFallback) {
  const client = getProviderClient(provider);
  const modelToUse = resolveModelForProvider(provider, params.model, isFallback);
  if (!modelToUse) {
    const cfg = getProviderConfig(provider);
    const err = new Error(`${cfg?.modelEnv || 'AI model env'} is not configured for provider "${provider}".`);
    err.statusCode = 503;
    err.code = 'MISSING_AI_MODEL';
    throw err;
  }
  const requestedTokens = params.max_tokens || params.max_completion_tokens;
  const safeMaxTokens = requestedTokens ? Math.max(1000, requestedTokens) : 2048;

  const requestBody = {
    ...params,
    model: modelToUse,
    max_tokens: safeMaxTokens,
  };
  if (provider === 'groq' && /gpt-oss/i.test(modelToUse) && requestBody.reasoning_effort === undefined) {
    requestBody.reasoning_effort = 'low';
  }

  const response = await client.chat.completions.create(requestBody, ...rest);

  // Streaming calls return an AsyncIterable Stream, not a single response object with choices[].message
  if (params.stream === true) {
    console.log(`[AIClient] Streaming answered by provider=${provider} model=${modelToUse}`);
    return response;
  }

  const content = response?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    const finishReason = response?.choices?.[0]?.finish_reason;
    const err = new Error(
      `${provider} returned empty message content (finish_reason: ${finishReason || 'unknown'}).`
    );
    err.statusCode = 502;
    err.code = 'EMPTY_AI_RESPONSE';
    err.finishReason = finishReason;
    throw err;
  }

  console.log(`[AIClient] Answered by provider=${provider} model=${modelToUse}${isFallback ? ' (fallback)' : ''}`);
  return response;
}

function getOpenAI() {
  const primary = getPrimaryProvider();
  const fallback = getFallbackProvider(primary);
  const activePrimary = hasProviderKey(primary)
    ? primary
    : fallback !== 'none' && hasProviderKey(fallback)
      ? fallback
      : primary;
  const rawClient = getProviderClient(activePrimary);

  return new Proxy(rawClient, {
    get(target, prop) {
      if (prop === 'chat') {
        return {
          ...target.chat,
          completions: {
            ...target.chat.completions,
            create: async function (params, ...rest) {
              const primaryProvider = getPrimaryProvider();
              const fallbackProvider = getFallbackProvider(primaryProvider);
              const firstProvider = hasProviderKey(primaryProvider)
                ? primaryProvider
                : fallbackProvider !== 'none' && hasProviderKey(fallbackProvider)
                  ? fallbackProvider
                  : primaryProvider;

              try {
                return await callProviderCompletion(firstProvider, params, rest, false);
              } catch (primaryErr) {
                const canFallback =
                  fallbackProvider !== 'none' &&
                  fallbackProvider !== firstProvider &&
                  hasProviderKey(fallbackProvider) &&
                  isFallbackEligibleError(primaryErr);

                if (!canFallback) {
                  throw primaryErr;
                }

                console.warn(
                  `[AIClient] Primary provider "${firstProvider}" failed (${primaryErr.status || primaryErr.statusCode || primaryErr.code || 'error'}). Falling back once to "${fallbackProvider}".`
                );
                return await callProviderCompletion(fallbackProvider, params, rest, true);
              }
            },
          },
        };
      }
      return target[prop];
    },
  });
}

/** Proxy so existing `openai.chat.completions.create(...)` call sites keep working seamlessly. */
const openai = new Proxy(
  {},
  {
    get(_target, prop) {
      return getOpenAI()[prop];
    },
  }
);

module.exports = {
  getOpenAI,
  openai,
  getApiKey,
  getModel,
  getPrimaryProvider,
  getFallbackProvider,
  getTimeoutMs,
  validateAndSummarizeAiProviders,
};
