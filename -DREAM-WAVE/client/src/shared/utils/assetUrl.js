/**
 * Resolves a backend-served asset URL (e.g. /api/profile/assets/...) against
 * VITE_API_URL in production while preserving relative /api paths for the Vite dev proxy.
 * Optionally appends a cache-busting query parameter.
 */
export function resolveApiAssetUrl(url, cacheBust = '') {
  const raw = String(url || '').trim()
  if (!raw) return ''

  let resolved = raw
  if (raw.startsWith('/api/')) {
    const apiBase = String(import.meta.env.VITE_API_URL || '').trim()
    if (/^https?:\/\//i.test(apiBase)) {
      const origin = apiBase.replace(/\/api\/?$/i, '').replace(/\/+$/, '')
      resolved = `${origin}${raw}`
    }
  }

  if (cacheBust && !raw.startsWith('data:') && !raw.startsWith('blob:')) {
    const sep = resolved.includes('?') ? '&' : '?'
    resolved = `${resolved}${sep}v=${encodeURIComponent(String(cacheBust))}`
  }

  return resolved
}
