'use client'

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tone = 'coral' | 'turq' | 'sun' | 'white' | 'ink'

const toneClasses: Record<Tone, string> = {
  coral: 'bg-coral text-white',
  turq: 'bg-turq text-ink',
  sun: 'bg-sun text-ink',
  white: 'bg-white text-ink',
  ink: 'bg-ink text-white',
}

export const tactile =
  'border-2 border-ink shadow-[0_4px_0_#1E293B] transition-all duration-100 hover:-translate-y-0.5 hover:shadow-[0_6px_0_#1E293B] active:translate-y-1 active:shadow-[0_0_0_#1E293B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-turq/60 disabled:pointer-events-none disabled:opacity-50'

type TactileButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: Tone
  size?: 'md' | 'lg'
}

export function TactileButton({ tone = 'coral', size = 'md', className, type = 'button', ...props }: TactileButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        tactile,
        toneClasses[tone],
        'inline-flex items-center justify-center gap-2 rounded-full font-extrabold',
        size === 'lg' ? 'h-16 px-8 text-xl md:text-2xl' : 'h-14 px-6 text-lg',
        className,
      )}
      {...props}
    />
  )
}

export function Vinyl({ className, label = '#2563EB' }: { className?: string; label?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative aspect-square rounded-full border-2 border-ink bg-ink animate-spin-slow',
        className,
      )}
      style={{
        backgroundImage:
          'repeating-radial-gradient(circle at center, #1E293B 0 3px, #334155 3px 4px)',
      }}
    >
      <div
        className="absolute inset-[30%] rounded-full border-2 border-ink"
        style={{ backgroundColor: label }}
      >
        <div className="absolute left-[18%] top-[18%] size-[22%] rounded-full bg-sun" />
      </div>
      <div className="absolute left-1/2 top-1/2 size-[8%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cream" />
    </div>
  )
}

export function Sticker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-3 py-1 text-sm font-extrabold text-ink',
        className,
      )}
    >
      {children}
    </span>
  )
}

type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  layer?: 'base' | 'top'
  footer?: ReactNode
}

const openModals: symbol[] = []

export function Modal({ open, onClose, title, children, layer = 'base', footer }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const id = Symbol('modal')
    openModals.push(id)
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openModals[openModals.length - 1] === id) onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      openModals.splice(openModals.indexOf(id), 1)
      document.removeEventListener('keydown', onKey)
      if (openModals.length === 0) document.body.style.overflow = ''
      prev?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className={cn(
        'fixed inset-0 flex items-end justify-center p-3 sm:items-center sm:p-6',
        layer === 'top' ? 'z-[55]' : 'z-50',
      )}
    >
      <button
        type="button"
        aria-label="とじる"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-lg animate-pop flex-col overflow-hidden rounded-3xl border-2 border-ink bg-cream shadow-[0_8px_0_#1E293B] outline-none"
      >
        <div className="flex-1 overflow-y-auto p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold text-ink text-balance">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="とじる"
            className={cn(tactile, 'flex size-14 shrink-0 items-center justify-center rounded-full bg-white text-ink')}
          >
            <X className="size-7" strokeWidth={3} />
          </button>
        </div>
        {children}
        </div>
        {footer && <div className="shrink-0 border-t-2 border-ink bg-white p-3 sm:p-4">{footer}</div>}
      </div>
    </div>
  )
}

export function AlbumArt({
  from,
  to,
  emoji,
  className,
}: {
  from: string
  to: string
  emoji: string
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-ink',
        className,
      )}
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <div className="absolute -bottom-1/4 -right-1/4 size-3/4 rounded-full border-2 border-ink/20" />
      <span className="relative text-[2.2em] leading-none drop-shadow-sm">{emoji}</span>
    </div>
  )
}
