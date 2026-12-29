import { useEffect, useId, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

export function ProgressRing({
  value = 0,
  size = 160,
  strokeWidth = 12,
  label,
  sublabel = 'complete',
  zeroHint = '',
  ariaLabel,
  className = '',
}) {
  const uid = useId().replace(/:/g, '')
  const prefersReducedMotion = useReducedMotion()
  const clamped = Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
  const isComplete = clamped >= 100
  const isZero = clamped === 0

  const [displayValue, setDisplayValue] = useState(prefersReducedMotion ? clamped : 0)

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(clamped)
      return undefined
    }
    if (clamped === 0) {
      setDisplayValue(0)
      return undefined
    }

    let frameId = 0
    const duration = 900
    const startedAt = performance.now()

    const tick = (now) => {
      const elapsed = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - elapsed, 3)
      setDisplayValue(Math.round(clamped * eased))
      if (elapsed < 1) {
        frameId = requestAnimationFrame(tick)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [clamped, prefersReducedMotion])

  const pad = 6
  const viewSize = size + pad * 2
  const center = viewSize / 2
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const targetOffset = circumference * (1 - clamped / 100)
  const gradientId = `dw-ring-grad-${uid}`

  const arcGlow = isComplete
    ? 'drop-shadow(0 0 6px color-mix(in srgb, var(--success) 34%, transparent))'
    : 'drop-shadow(0 0 6px color-mix(in srgb, var(--primary) 34%, transparent))'

  const centerFontSize = Math.max(18, Math.round(size * 0.21))
  const subFontSize = Math.max(10, Math.round(size * 0.085))

  return (
    <div
      className={`dw-progress-ring ${className}`.trim()}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel || `${clamped}% ${sublabel}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: size,
          aspectRatio: '1 / 1',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <svg
          viewBox={`0 0 ${viewSize} ${viewSize}`}
          width="100%"
          height="100%"
          style={{ display: 'block', overflow: 'visible' }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                stopColor={isComplete ? 'var(--success)' : 'var(--primary)'}
              />
              <stop
                offset="100%"
                stopColor={isComplete ? 'var(--success-text, var(--success))' : 'var(--secondary)'}
              />
            </linearGradient>
          </defs>

          {/* Soft circular track */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="color-mix(in srgb, var(--primary) 12%, var(--border-subtle))"
            strokeWidth={strokeWidth}
          />

          {/* Progress arc */}
          {!isZero && (
            <motion.circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={prefersReducedMotion ? false : { strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: targetOffset }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.9, ease: 'easeOut' }}
              transform={`rotate(-90 ${center} ${center})`}
              style={{ filter: arcGlow }}
            />
          )}

          {/* 0% intentional start marker at 12 o'clock */}
          {isZero && (
            <motion.circle
              cx={center}
              cy={center - radius}
              r={Math.max(4, strokeWidth * 0.42)}
              fill="var(--primary)"
              initial={false}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: [0.75, 1, 0.75], scale: [0.95, 1.08, 0.95] }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                transformOrigin: `${center}px ${center - radius}px`,
                filter: 'drop-shadow(0 0 5px color-mix(in srgb, var(--primary) 55%, transparent))',
              }}
            />
          )}
        </svg>

        {/* Transparent center readout */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: strokeWidth + 6,
            pointerEvents: 'none',
          }}
        >
          {isComplete && (
            <span
              aria-hidden="true"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 20,
                height: 20,
                borderRadius: '999px',
                background: 'var(--success-soft)',
                color: 'var(--success-text, var(--success))',
                fontSize: 12,
                fontWeight: 700,
                marginBottom: 2,
              }}
            >
              ✓
            </span>
          )}
          <strong
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: `${centerFontSize}px`,
              lineHeight: 1.05,
              fontWeight: 700,
              color: isComplete ? 'var(--success-text, var(--success))' : 'var(--text-heading)',
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {label ?? `${displayValue}%`}
          </strong>
          {sublabel && (
            <span
              style={{
                marginTop: 2,
                fontSize: `${subFontSize}px`,
                color: 'var(--text-muted)',
                fontWeight: 500,
                lineHeight: 1.2,
              }}
            >
              {sublabel}
            </span>
          )}
        </div>
      </div>

      {isZero && zeroHint && (
        <span
          style={{
            marginTop: 6,
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            textAlign: 'center',
            lineHeight: 1.35,
          }}
        >
          {zeroHint}
        </span>
      )}
    </div>
  )
}

export default ProgressRing
