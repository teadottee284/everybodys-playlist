'use client'

import { useState, type ReactNode } from 'react'

type Props = {
  sources: (string | undefined)[]
  alt: string
  className: string
  fallback: ReactNode
}

export function SafeImage({ sources, alt, className, fallback }: Props) {
  const [failedSources, setFailedSources] = useState<Set<string>>(() => new Set())
  const source = sources.find((candidate) => candidate && !failedSources.has(candidate))

  if (!source) return <>{fallback}</>

  return (
    <img
      src={source}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() =>
        setFailedSources((current) => new Set(current).add(source))
      }
    />
  )
}
