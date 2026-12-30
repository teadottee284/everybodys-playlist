'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { SiteHero } from './site-hero'

type RequestTarget = {
  id: string
  title: string
  creator: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getErrorMessage(value: unknown, fallback: string) {
  return isRecord(value) && typeof value.error === 'string'
    ? value.error
    : fallback
}

function isRequestTarget(value: unknown): value is RequestTarget {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.creator === 'string'
  )
}

function normalizeHttpUrl(value: string) {
  try {
    const url = new URL(value.trim())
    if (
      (url.protocol !== 'https:' && url.protocol !== 'http:') ||
      url.username ||
      url.password
    ) {
      return null
    }
    return url.toString()
  } catch {
    return null
  }
}

export function PlaylistRequestApp() {
  const [shareToken, setShareToken] = useState('')
  const [target, setTarget] = useState<RequestTarget | null>(null)
  const [isLoadingTarget, setIsLoadingTarget] = useState(true)
  const [targetError, setTargetError] = useState<string | null>(null)
  const [playlistUrl, setPlaylistUrl] = useState('')
  const [contributorName, setContributorName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    const token = new URL(window.location.href).searchParams.get('share') ?? ''
    setShareToken(token)
    if (!/^[A-Fa-f0-9]{48}$/.test(token)) {
      setTargetError('このページのURLが正しくありません。リンクを確認してください。')
      setIsLoadingTarget(false)
      return
    }

    let active = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)

    const loadTarget = async () => {
      try {
        const query = new URLSearchParams({ share: token })
        const response = await fetch(`/api/playlists/requests?${query}`, {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            getErrorMessage(payload, '対象のプレイリストを読み込めませんでした'),
          )
        }
        if (!isRecord(payload) || !isRequestTarget(payload.playlist)) {
          throw new Error('プレイリスト情報の形式が正しくありません')
        }
        if (active) setTarget(payload.playlist)
      } catch (error) {
        if (!active) return
        setTargetError(
          controller.signal.aborted
            ? 'ページの読み込みがタイムアウトしました。もう一度お試しください。'
            : error instanceof Error
              ? error.message
              : '対象のプレイリストを読み込めませんでした',
        )
      } finally {
        window.clearTimeout(timeout)
        if (active) setIsLoadingTarget(false)
      }
    }

    void loadTarget()
    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting || !target || !shareToken) return

    const normalizedUrl = normalizeHttpUrl(playlistUrl)
    if (!normalizedUrl) {
      setSubmitError('http:// または https:// から始まるURLを入力してください。')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const response = await fetch('/api/playlists/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          share: shareToken,
          playlistUrl: normalizedUrl,
          contributorName: contributorName.trim(),
        }),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        throw new Error(
          getErrorMessage(payload, 'リクエストを送信できませんでした'),
        )
      }
      if (
        !isRecord(payload) ||
        !isRecord(payload.request) ||
        typeof payload.request.id !== 'string'
      ) {
        throw new Error('送信結果の形式が正しくありません')
      }
      setIsSubmitted(true)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'リクエストを送信できませんでした',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-dots min-h-dvh overflow-x-clip bg-cream px-4 pb-20 pt-4 text-ink md:pt-7">
      <div className="mx-auto w-full max-w-2xl">
        <SiteHero mode="guest" />
      </div>

      <main className="mx-auto mt-6 w-full max-w-2xl">
        {isLoadingTarget ? (
          <p role="status" className="rounded-2xl border-2 border-ink bg-white p-5 text-center font-bold">
            ページを読み込んでいます…
          </p>
        ) : targetError ? (
          <div role="alert" className="rounded-2xl border-2 border-[#991B1B] bg-[#FEF2F2] p-5 text-sm font-bold text-[#991B1B]">
            {targetError}
          </div>
        ) : target ? (
          <section className="rounded-3xl border-2 border-ink bg-white p-5 shadow-[0_6px_0_#1E293B] md:p-7">
            <header className="mb-5">
              <p className="text-sm font-extrabold text-[#7354E8]">
                プレイリスト追加リクエスト
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-balance">
                「{target.title}」に追加したいプレイリスト
              </h2>
              <p className="mt-1 text-sm font-bold text-ink/70">
                作成者：{target.creator}
              </p>
              <p className="mt-3 text-sm font-bold leading-relaxed text-ink/75">
                追加したいプレイリストのURLを送ってください。確認後、リストに追加されます。
              </p>
            </header>

            {isSubmitted ? (
              <div role="status" className="rounded-2xl border-2 border-ink bg-[#DCFCE7] p-5 text-center">
                <p className="text-lg font-extrabold text-[#166534]">
                  リクエストを送信しました！
                </p>
                <p className="mt-1 text-sm font-bold text-[#166534]">
                  追加されるまでお待ちください。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPlaylistUrl('')
                    setContributorName('')
                    setIsSubmitted(false)
                  }}
                  className="mt-4 rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-extrabold"
                >
                  もう一件送る
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="request-playlist-url" className="block text-sm font-extrabold">
                    追加したいプレイリストのURL
                  </label>
                  <input
                    id="request-playlist-url"
                    type="url"
                    required
                    maxLength={2000}
                    value={playlistUrl}
                    onChange={(event) => {
                      setPlaylistUrl(event.target.value)
                      setSubmitError(null)
                    }}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-sm font-bold placeholder:text-ink/45 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7354E8]"
                  />
                </div>
                <div>
                  <label htmlFor="request-contributor-name" className="block text-sm font-extrabold">
                    追加者の名前（任意）
                  </label>
                  <input
                    id="request-contributor-name"
                    type="text"
                    maxLength={80}
                    value={contributorName}
                    onChange={(event) => setContributorName(event.target.value)}
                    placeholder="名前を入力"
                    className="mt-1 w-full rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-sm font-bold placeholder:text-ink/45 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7354E8]"
                  />
                </div>

                {submitError && (
                  <p role="alert" className="rounded-xl bg-[#FEF2F2] p-3 text-sm font-bold text-[#991B1B]">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-full border-2 border-ink bg-[#FFE2EF] px-5 py-3 text-base font-extrabold shadow-[0_3px_0_#1E293B] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? '送信中…' : 'リクエストを送る'}
                </button>
              </form>
            )}
          </section>
        ) : null}
      </main>
    </div>
  )
}
