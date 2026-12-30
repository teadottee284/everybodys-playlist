'use client'

import { QRCodeSVG } from 'qrcode.react'
import { Modal, TactileButton } from './primitives'

export function ShareModal({
  open,
  onClose,
  title,
  shareUrl,
  showToast,
}: {
  open: boolean
  onClose: () => void
  title: string
  shareUrl: string
  showToast: (text: string) => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="🔗 友達に送る">
      <div className="flex flex-col items-center gap-5 text-center">
        <p className="text-lg font-bold">
          このリンクから「{title}」に参加できます。
        </p>
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <QRCodeSVG
            value={shareUrl}
            size={192}
            level="M"
            includeMargin
            bgColor="#FFFFFF"
            fgColor="#13204A"
            aria-label="プレイリスト共有URLのQRコード"
          />
        </div>
        <input
          aria-label="参加者向け共有URL"
          readOnly
          value={shareUrl}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-2xl border-2 border-dashed border-ink bg-white px-4 py-3 text-left font-mono text-sm font-bold"
        />
        <TactileButton
          className="w-full"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(shareUrl)
              showToast('📋 参加者リンクをコピーしました')
            } catch {
              showToast('URLを選択してコピーしてください')
            }
          }}
        >
          📋 リンクをコピー
        </TactileButton>
      </div>
    </Modal>
  )
}
