import { useEffect, useState } from 'react'
import { resolveApiAssetUrl } from '../utils/assetUrl'

export default function UserAvatar({
  src,
  name,
  cacheBust,
  className = 'w-9 h-9',
  textClassName = 'text-xs',
}) {
  const imgSrc = resolveApiAssetUrl(src, cacheBust)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [imgSrc])

  const initial = (String(name || '').trim().charAt(0) || 'S').toUpperCase()

  return (
    <div
      className={`${className} rounded-full bg-brand-primary text-white flex items-center justify-center font-bold ${textClassName} overflow-hidden`}
    >
      {imgSrc && !failed ? (
        <img
          src={imgSrc}
          alt={`${name || 'Student'} avatar`}
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initial
      )}
    </div>
  )
}
