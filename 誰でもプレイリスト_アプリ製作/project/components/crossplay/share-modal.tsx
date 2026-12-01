'use client'

import { useMemo } from 'react'
import { Modal, TactileButton } from './primitives'

const SIZE = 21

function hash(str: string) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function isFinder(x: number, y: number) {
  const inBox = (bx: number, by: number) => x >= bx && x < bx + 7 && y >= by && y < by + 7
  return inBox(0, 0) || inBox(SIZE - 7, 0) || inBox(0, SIZE - 7)
}

function finderCell(x: number, y: number) {
  const lx = x >= SIZE - 7 ? x - (SIZE - 7) : x
  const ly = y >= SIZE - 7 ? y - (SIZE - 7) : y
  const edge = lx === 0 || ly === 0 || lx === 6 || ly === 6
  const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4
  return edge || core
}

function QrPreview({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    let h = hash(seed)
    const out: boolean[] = []
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (isFinder(x, y)) {
          out.push(finderCell(x, y))
        } else {
          h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0
          out.push((h & 7) < 3)
        }
      }
    }
    return out
  }, [seed])

  return (
    <svg
      viewBox={`-1 -1 ${SIZE + 2} ${SIZE + 2}`}
      className="size-48 rounded-2xl border-2 border-ink bg-white"
      role="img"
      aria-label="QRコード（みほん）"
    >
      {cells.map((on, i) =>
        on ? <rect key={i} x={i % SIZE} y={Math.floor(i / SIZE)} width="1.02" height="1.02" fill="#1E293B" /> : null,
      )}
    </svg>
  )
}

export function ShareModal({
  open,
  onClose,
  title,
  showToast,
}: {
  open: boolean
  onClose: () => void
  title: string
  showToast: (t: string) => void
}) {
  const slug = useMemo(() => hash(title).toString(36).slice(0, 6), [title])
  const link = `https://everybody-playlist.app/p/${slug}`

  return (
    <Modal open={open} onClose={onClose} title="🔗 ともだちに おくる">
      <div className="flex flex-col items-center gap-5 text-center">
        <p className="text-lg font-bold">
          この リンクか QRコードで
          <br />
          「{title}」に はいれるよ！
        </p>
        <div className="relative rounded-3xl border-2 border-ink bg-sun p-4 shadow-[0_4px_0_#1E293B]">
          <QrPreview seed={link} />
          <span className="absolute -right-4 -top-4 rotate-12 rounded-full border-2 border-ink bg-coral px-3 py-1 text-sm font-extrabold text-white">
            スキャン！
          </span>
        </div>
        <div className="w-full rounded-2xl border-2 border-dashed border-ink bg-white px-4 py-3 font-mono text-base font-bold break-all">
          {link}
        </div>
        <TactileButton
          className="w-full"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
            } catch {
              // clipboard may be blocked inside the preview iframe; the toast still confirms the action
            }
            showToast('📋 リンクを コピーしたよ！')
          }}
        >
          📋 リンクを コピー
        </TactileButton>
      </div>
    </Modal>
  )
}
