import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@shared/context/AuthContext'
import { usePlatformData } from '@shared/context/PlatformDataContext'
import useNotifications from '@shared/hooks/useNotifications'
import NotificationItem from '@shared/components/platform/NotificationItem'
import ThemeToggle from '@shared/components/ThemeToggle'
import { EmptyState, LoadingState } from '@shared/components/ui'
import '@shared/components/platform/platform.css'

const FILTERS = ['all', 'unread', 'pinned', 'academic', 'career', 'library', 'system', 'archived']
const academicTypes = new Set(['goal', 'milestone', 'roadmap', 'task', 'reminder', 'academic', 'certificate'])
const careerTypes = new Set(['job', 'internship', 'career'])

export default function NotificationsPage() {
  const { user } = useAuth()
  const { connection } = usePlatformData()
  const notifications = useNotifications()
  const [filter, setFilter] = useState('all')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (!user) return
    notifications.load({ archived: filter === 'archived' }, { force: false }).catch(() => {})
    // The shared notification loader is stable for this provider lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, user])

  const items = useMemo(() => notifications.items.filter((item) => {
    if (filter === 'unread') return !item.read
    if (filter === 'pinned') return Boolean(item.pinnedAt)
    if (filter === 'academic') return academicTypes.has(item.type)
    if (filter === 'career') return careerTypes.has(item.type)
    if (filter === 'library') return ['library', 'book'].includes(item.type)
    if (filter === 'system') return ['system', 'in-app', 'approval', 'report', 'discovery', 'ai'].includes(item.type)
    return true
  }), [filter, notifications.items])

  const act = async (operation) => {
    setActionError('')
    try {
      await operation()
    } catch (error) {
      setActionError(error.userMessage || 'The notification update failed. Please retry.')
    }
  }

  if (!user) {
    return (
      <main className="platform-notifications-page">
        <div className="platform-notifications-shell">
          <EmptyState
            title="Sign in to view notifications"
            message="Connect to your account to see academic, career, library, and system updates."
            action={<Link to="/student/login" className="btn btn-primary btn-sm">Sign in</Link>}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="platform-notifications-page">
      <div className="platform-notifications-shell">
        <div className="platform-notifications-topbar">
          <Link to={user.role === 'student' ? '/student/dashboard' : '/discover'} className="platform-notifications-back">
            ← Back
          </Link>
          <ThemeToggle variant="dropdown" />
        </div>

        <header className="platform-notifications-header">
          <div>
            <h1>
              Notification Center {notifications.unread ? `(${notifications.unread})` : ''}
            </h1>
            <p>
              Academic, career, library, task, certificate, system and AI updates in one place.
            </p>
          </div>
          <button
            type="button"
            disabled={!notifications.unread}
            onClick={() => act(notifications.markAllRead)}
            className="platform-notifications-btn"
          >
            Mark all read
          </button>
        </header>

        {connection === 'offline' && (
          <p role="status" className="platform-notifications-banner platform-notifications-banner--warning">
            You are offline. Cached notifications remain visible; updates will retry when connected.
          </p>
        )}

        {(notifications.error || actionError) && (
          <div role="alert" className="platform-notifications-banner platform-notifications-banner--error">
            <span>{actionError || notifications.error}</span>
            <button
              type="button"
              onClick={() => notifications.load({ archived: filter === 'archived' }, { force: true }).catch(() => {})}
              className="platform-notifications-btn"
            >
              Retry
            </button>
          </div>
        )}

        <nav aria-label="Notification filters" className="platform-notifications-filters">
          {FILTERS.map((item) => (
            <button
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              key={item}
              className={`platform-notifications-chip ${filter === item ? 'is-active' : ''}`}
            >
              {item}{item === 'unread' && notifications.unread ? ` (${notifications.unread})` : ''}
            </button>
          ))}
        </nav>

        {notifications.loading && !notifications.items.length ? (
          <LoadingState label="Loading notifications…" rows={6} />
        ) : items.length ? (
          items.map((item) => (
            <NotificationItem
              key={item._id}
              item={item}
              archivedView={filter === 'archived'}
              onRead={(id) => act(() => notifications.markRead(id))}
              onArchive={(id) => act(() => notifications.archive(id))}
              onRestore={(id) => act(() => notifications.restore(id))}
              onPin={(id, pinned) => act(() => notifications.pin(id, pinned))}
              onDelete={(id) => act(() => notifications.remove(id))}
              onPriority={(id, priority) => act(() => notifications.setPriority(id, priority))}
            />
          ))
        ) : (
          <div className="platform-notifications-empty">
            <EmptyState
              title={`No ${filter === 'all' ? '' : filter} notifications`}
              message="Updates from connected Dream Wave modules will appear here."
            />
          </div>
        )}
      </div>
    </main>
  )
}
