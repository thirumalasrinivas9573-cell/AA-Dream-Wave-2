import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { libraryApi } from '@shared/services/api'
import { EmptyState, ErrorState } from '@shared/components/ui'
import BookCard from '../components/BookCard'
import LibrarySeo from '../components/LibrarySeo'
import '../styles/library.css'

export default function CollectionDetail() {
  const { id } = useParams()
  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    setNotFound(false)
    libraryApi
      .collection(id)
      .then((r) => {
        if (!r.data?.item) {
          setNotFound(true)
          setItem(null)
        } else {
          setItem(r.data.item)
        }
      })
      .catch((err) => {
        setItem(null)
        if (err?.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(err?.userMessage || err?.response?.data?.message || 'Could not load collection.')
        }
      })
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return <div className="library-module"><div className="library-shell"><p style={{ color: 'var(--lib-muted)' }}>Loading collection…</p></div></div>
  }

  if (notFound) {
    return (
      <div className="library-module">
        <div className="library-shell">
          <EmptyState
            title="Collection not found"
            message="This library collection does not exist or is no longer public."
            action={<Link to="/library" className="btn btn-primary">Back to Knowledge Center</Link>}
          />
        </div>
      </div>
    )
  }

  if (error || !item) {
    return (
      <div className="library-module">
        <div className="library-shell">
          <ErrorState title="Unable to load collection" message={error} onRetry={load} />
        </div>
      </div>
    )
  }

  return (
    <div className="library-module">
      <LibrarySeo title={`${item.title} | Dream Wave Library`} description={item.description || item.title} canonical={`/library/collections/${item._id}`} />
      <div className="library-shell">
        <Link to="/library" style={{ color: 'var(--lib-muted)', fontFamily: 'DM Sans, sans-serif', fontSize: '0.85rem' }}>← Knowledge Center</Link>
        <h1 style={{ margin: '12px 0 6px' }}>{item.title}</h1>
        <p style={{ color: 'var(--lib-muted)', fontFamily: 'DM Sans, sans-serif' }}>
          {item.type} · {item.ownerType} · {(item.bookIds || []).length} titles
        </p>
        <p style={{ lineHeight: 1.7 }}>{item.description}</p>
        <div className="library-grid" style={{ marginTop: 20 }}>
          {(item.bookIds || []).map((b) => (b?._id ? <BookCard key={b._id} book={b} /> : null))}
        </div>
        {(item.bookIds || []).length === 0 && <div className="library-empty">This collection has no published books yet.</div>}
      </div>
    </div>
  )
}
