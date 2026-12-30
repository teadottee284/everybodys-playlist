'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { QRCodeSVG } from 'qrcode.react'

export default function SharePage() {
  const [shareUrl, setShareUrl] = useState('')
  const [copyMessage, setCopyMessage] = useState('')

  useEffect(() => {
    setShareUrl(new URL('/guest', window.location.origin).toString())
  }, [])

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopyMessage('参加者ページのURLをコピーしました')
    } catch {
      setCopyMessage('コピーできませんでした。下のURLを選択してコピーしてください。')
    }
  }

  return (
    <main className="bg-dots min-h-dvh bg-cream px-4 py-8 text-ink md:py-12">
      <div className="mx-auto w-full max-w-xl">
        <Link
          href="/"
          className="inline-flex rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-extrabold shadow-[0_3px_0_#1E293B]"
        >
          ← 管理者ページへ戻る
        </Link>

        <section className="mt-5 rounded-3xl border-2 border-ink bg-[#FFFCF5] p-5 text-center shadow-[0_6px_0_#1E293B] md:p-8">
          <h1 className="text-2xl font-extrabold md:text-3xl">このサイトをシェア</h1>
          <p className="mt-2 text-sm font-bold text-ink/70">
            参加者ページのURLを友達に送って、みんなで曲を追加しましょう。
          </p>

          <div className="mx-auto mt-6 w-fit rounded-2xl border-2 border-ink bg-white p-3">
            {shareUrl ? (
              <QRCodeSVG
                value={shareUrl}
                size={220}
                level="M"
                includeMargin
                bgColor="#FFFFFF"
                fgColor="#13204A"
                aria-label="参加者ページのQRコード"
              />
            ) : (
              <div
                aria-label="QRコードを準備しています"
                className="size-[220px] animate-pulse rounded-lg bg-[#E8E1FF]"
              />
            )}
          </div>

          <label
            htmlFor="site-share-url"
            className="mt-6 block text-left text-sm font-extrabold"
          >
            共有する参加者ページURL
          </label>
          <input
            id="site-share-url"
            type="url"
            readOnly
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            placeholder="URLを準備しています…"
            className="mt-1.5 w-full rounded-2xl border-2 border-dashed border-ink bg-white px-4 py-3 text-left font-mono text-sm font-bold"
          />
          <button
            type="button"
            onClick={() => void copyShareUrl()}
            disabled={!shareUrl}
            className="mt-3 w-full rounded-full border-2 border-ink bg-[#FFE2EF] px-5 py-3 text-base font-extrabold shadow-[0_3px_0_#1E293B] disabled:opacity-50"
          >
            📋 URLをコピー
          </button>
          <p aria-live="polite" className="mt-3 min-h-5 text-sm font-bold text-ink/70">
            {copyMessage}
          </p>

          <Link
            href="/guest"
            className="mt-3 inline-block text-sm font-extrabold text-ink underline"
          >
            参加者ページを開く
          </Link>
        </section>
      </div>
    </main>
  )
}
