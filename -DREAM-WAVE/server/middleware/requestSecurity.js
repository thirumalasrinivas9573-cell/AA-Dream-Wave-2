const crypto = require('crypto')

function requestId(req, res, next) {
  req.id = req.header('x-request-id') || crypto.randomUUID()
  res.setHeader('x-request-id', req.id)
  next()
}

function rejectMongoOperators(req, res, next) {
  const unsafe = (value) => {
    if (!value || typeof value !== 'object') return false
    if (Buffer.isBuffer(value)) return false
    if (Array.isArray(value)) return value.some(unsafe)
    return Object.entries(value).some(([key, nested]) => (
      key.startsWith('$') || key.includes('.') || unsafe(nested)
    ))
  }
  if (unsafe(req.body) || unsafe(req.query) || unsafe(req.params)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_INPUT',
      message: 'Request contains unsupported field names.',
    })
  }
  next()
}

const normalizeOrigin = (value) => String(value || '').trim().replace(/\/+$/, '')

const matchesOriginRule = (origin, rule) => {
  if (!rule) return false
  if (origin === rule) return true
  const wildcard = rule.startsWith('https://*.')
    ? rule.slice('https://*'.length)
    : rule.startsWith('*.')
      ? rule.slice(1)
      : null
  if (!wildcard) return false
  try {
    const url = new URL(origin)
    return url.protocol === 'https:' && url.hostname.endsWith(wildcard) && url.hostname.length > wildcard.length
  } catch {
    return false
  }
}

function requireTrustedOrigin(req, res, next) {
  const origin = req.get('origin')
  if (!origin) return next() // native/server clients
  const normalized = normalizeOrigin(origin)
  const vercelOrigin = process.env.VERCEL_URL
    ? normalizeOrigin(/^https?:\/\//i.test(process.env.VERCEL_URL) ? process.env.VERCEL_URL : `https://${process.env.VERCEL_URL}`)
    : ''
  const allowed = [
    ...String(process.env.CLIENT_URL || '').split(',').map(normalizeOrigin),
    ...String(process.env.PUBLIC_APP_URL || '').split(',').map(normalizeOrigin),
    ...String(process.env.EXTRA_CORS_ORIGINS || '').split(',').map(normalizeOrigin),
    vercelOrigin,
  ].filter(Boolean)
  if (process.env.NODE_ENV !== 'production') {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized) || /\.trycloudflare\.com$/.test(normalized)) return next()
  }
  if (allowed.some((rule) => matchesOriginRule(normalized, rule))) return next()
  return res.status(403).json({
    success: false,
    code: 'UNTRUSTED_ORIGIN',
    message: 'Request origin is not allowed.',
  })
}

module.exports = { requestId, rejectMongoOperators, requireTrustedOrigin }
