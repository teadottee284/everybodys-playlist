'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { SERVICES } from './data'
import { ServiceLogo } from './service-logo'

export type SyncMessage = { id: number; title: string; detail: string }

export function SyncCelebration({ message, onClose }: { message: SyncMessage; onClose: () => void }) {
  const [doneCount, setDoneCount] = useState(0)

  useEffect(() => {
    const tick = setInterval(() => setDoneCount((n) => Math.min(n + 1, SERVICES.length)), 550)
    const hide = setTimeout(onClose, 4800)
    return () => {
      clearInterval(tick)
      clearTimeout(hide)
    }
  }, [onClose])

  const allDone = doneCount >= SERVICES.length

  return (
    <div className="fixed inset-x-0 top-4 z-[70] flex justify-center px-4" role="status" aria-live="polite">
      <div className="relative w-full max-w-md animate-pop rounded-3xl border-2 border-ink bg-white p-5 shadow-[0_8px_0_#1E293B]">
        <span aria-hidden="true" className="absolute -left-3 -top-4 rotate-[-12deg] text-4xl">
          🎉
        </span>
        <span aria-hidden="true" className="absolute -right-2 -top-4 rotate-12 text-4xl">
          🎊
        </span>
        <p className="text-center text-xl font-extrabold text-balance">{message.title}</p>
        <p className="mt-1 text-center text-base font-bold text-ink/70 text-pretty">{message.detail}</p>

        <ul className="mt-4 flex flex-col gap-2">
          {SERVICES.map((s, i) => {
            const done = i < doneCount
            return (
              <li
                key={s.id}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border-2 border-ink px-3 py-2 transition-colors duration-300',
                  done ? 'bg-turq/20' : 'bg-cream',
                )}
              >
                <ServiceLogo id={s.id} className="size-9" />
                <span className="flex-1 text-base font-extrabold">{s.name}</span>
                <span
                  className={cn(
                    'rounded-full border-2 border-ink px-3 py-0.5 text-sm font-extrabold',
                    done ? 'bg-turq text-ink' : 'bg-white text-ink/60',
                  )}
                >
                  {done ? '✔ OK！' : 'つないでるよ…'}
                </span>
              </li>
            )
          })}
        </ul>

        <p className={cn('mt-3 text-center text-sm font-extrabold transition-opacity', allDone ? 'opacity-100' : 'opacity-0')}>
          ぜんぶ できた！ みんな きけるよ 🎧
        </p>
      </div>
    </div>
  )
}
