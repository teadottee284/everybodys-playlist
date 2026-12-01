import { cn } from '@/lib/utils'
import { getService, SERVICES, type ServiceId } from './data'

export function ServiceLogo({ id, inverted = false, className }: { id: ServiceId; inverted?: boolean; className?: string }) {
  const s = getService(id)
  const fg = inverted ? s.color : '#ffffff'
  return (
    <span
      aria-hidden="true"
      className={cn('flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-ink', className)}
      style={{ backgroundColor: inverted ? '#ffffff' : s.color }}
    >
      {id === 'spotify' && (
        <svg viewBox="0 0 24 24" className="size-[60%]" fill={fg}>
          <path d="M3 9.5c6-1.8 12-1.2 17 1.6l-.9 1.7C14.6 10.3 9.2 9.8 3.6 11.4zM4 13.3c5-1.3 9.9-.8 14 1.5l-.8 1.5c-3.7-2-8.1-2.5-12.7-1.3zM5 16.8c4-.9 7.7-.5 11 1.2l-.7 1.3c-3-1.5-6.3-1.9-9.9-1z" />
        </svg>
      )}
      {id === 'apple' && (
        <svg viewBox="0 0 24 24" className="size-[60%]" fill={fg}>
          <path d="M9 4.5 19 3v11.5a2.5 2.5 0 1 1-2-2.45V6.6l-6 .9v9a2.5 2.5 0 1 1-2-2.45z" />
        </svg>
      )}
      {id === 'youtube' && (
        <svg viewBox="0 0 24 24" className="size-[60%]" fill={fg}>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke={fg} strokeWidth="2" />
          <path d="M10 8.5v7l6-3.5z" />
        </svg>
      )}
    </span>
  )
}

export function SyncBadges({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label="こうかい プレイリスト じゅんび OK">
      {SERVICES.map((s) => (
        <li
          key={s.id}
          className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-white py-0.5 pl-0.5 pr-2 text-xs font-extrabold"
        >
          <ServiceLogo id={s.id} className="size-5 border" />
          {s.name}
          <span className="text-turq" aria-label="OK">
            ✔
          </span>
        </li>
      ))}
    </ul>
  )
}
