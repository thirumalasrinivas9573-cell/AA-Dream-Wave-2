import { researchWorkspaceApi } from '@shared/services/api'
import cacheService from './cacheService'
import { withRetry } from './retryService'

async function list(options = {}) {
  const params = options.params || {}
  return cacheService.remember(`research:workspaces:${JSON.stringify(params)}`, async () => {
    const response = await withRetry(() => researchWorkspaceApi.list(params), { retries: 1 })
    return response.data
  }, { ttl: 30000, force: options.force })
}

async function workspace(id, options = {}) {
  return cacheService.remember(`research:workspace:${id}`, async () => {
    const response = await withRetry(() => researchWorkspaceApi.get(id), { retries: 1 })
    return response.data
  }, { ttl: 30000, force: options.force })
}

function invalidate(prefix = 'research:') {
  cacheService.invalidate(prefix)
}

async function downloadReportCsv(workspaceId, reportId, title = 'research-report') {
  try {
    const response = await researchWorkspaceApi.exportReport(workspaceId, reportId)
    const slug = String(title || 'research-report')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'research-report'
    const dateStr = new Date().toISOString().slice(0, 10)
    const filename = `${slug}-${dateStr}.csv`
    const blob = response.data instanceof Blob
      ? response.data
      : new Blob([response.data], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return filename
  } catch (err) {
    if (err?.response?.data instanceof Blob) {
      try {
        const txt = await err.response.data.text()
        const parsed = JSON.parse(txt)
        if (parsed?.message) err.userMessage = parsed.message
      } catch { /* ignore */ }
    }
    throw err
  }
}

export default { list, workspace, invalidate, downloadReportCsv, api: researchWorkspaceApi }
