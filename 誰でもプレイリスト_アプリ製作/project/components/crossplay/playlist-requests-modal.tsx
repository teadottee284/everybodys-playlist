'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, RefreshCw, Trash2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Modal, TactileButton } from './primitives'

type RequestItem = {
  id: string
  playlistId: string
  playlistTitle: string
  playlistUrl: string
  contributorName: string
  createdAt: string
  status: 'pending' | 'done'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

function isRequestItem(value: unknown): value is RequestItem {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    /^[a-f0-9]{32}$/i.test(value.id) &&
    typeof value.playlistId === 'string' &&
    typeof value.playlistTitle === 'string' &&
    isHttpUrl(value.playlistUrl) &&
    typeof value.contributorName === 'string' &&
    typeof value.createdAt === 'string' &&
    (value.status === 'pending' || value.status === 'done')
  )
}

function getErrorMessage(value: unknown, fallback: string) {
  return isRecord(value) && typeof value.error === 'string'
    ? value.error
    : fallback
}

export function PlaylistRequestsModal({
  open,
  onClose,
  playlistId,
  title,
  requestUrl,
  showToast,
  onRequestsCountChange,
}: {
  open: boolean
  onClose: () => void
  playlistId: string
  title: string
  requestUrl: string
  showToast: (text: string) => void
  onRequestsCountChange: (count: number) => void
}) {
  const [requests, setRequests] = useState<RequestItem[]>([])
  const [hasLoaded, setHasLoaded] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null)
  const unconfirmedCount = requests.filter(
    (request) => request.status === 'pending',
  ).length

  useEffect(() => {
    if (hasLoaded) onRequestsCountChange(unconfirmedCount)
  }, [hasLoaded, onRequestsCountChange, unconfirmedCount])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 10000)

    const loadRequests = async () => {
      setIsLoading(true)
      setError(null)
      setHasLoaded(false)
      setRequests([])
      try {
        const query = new URLSearchParams({ playlistId })
        const response = await fetch(`/api/playlists/requests?${query}`, {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            getErrorMessage(payload, 'リクエスト一覧を読み込めませんでした'),
          )
        }
        if (
          !isRecord(payload) ||
          !Array.isArray(payload.requests) ||
          !payload.requests.every(isRequestItem)
        ) {
          throw new Error('リクエスト一覧の形式が正しくありません')
        }
        setRequests(payload.requests)
        setHasLoaded(true)
      } catch (loadError) {
        setError(
          controller.signal.aborted
            ? 'リクエスト一覧の読み込みがタイムアウトしました'
            : loadError instanceof Error
              ? loadError.message
              : 'リクエスト一覧を読み込めませんでした',
        )
      } finally {
        window.clearTimeout(timeout)
        setIsLoading(false)
      }
    }

    void loadRequests()
    return () => {
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [open, playlistId, reloadVersion])

  const updateRequest = async (
    item: RequestItem,
    status: RequestItem['status'],
  ) => {
    if (busyRequestId) return
    setBusyRequestId(item.id)
    setError(null)
    try {
      const response = await fetch('/api/playlists/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, playlistId, status }),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, '状態を更新できませんでした'))
      }
      if (!isRecord(payload) || !isRequestItem(payload.request)) {
        throw new Error('更新結果の形式が正しくありません')
      }
      const updatedRequest = payload.request
      setRequests((current) =>
        current.map((request) =>
          request.id === item.id ? updatedRequest : request,
        ),
      )
    } catch (updateError) {
      const message =
        updateError instanceof Error
          ? updateError.message
          : '状態を更新できませんでした'
      setError(message)
      showToast(`更新できませんでした: ${message}`)
    } finally {
      setBusyRequestId(null)
    }
  }

  const deleteRequest = async (item: RequestItem) => {
    if (busyRequestId) return
    setBusyRequestId(item.id)
    setError(null)
    try {
      const response = await fetch('/api/playlists/requests', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, playlistId }),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, '削除できませんでした'))
      }
      if (!isRecord(payload) || payload.deleted !== true) {
        throw new Error('削除結果を確認できませんでした')
      }
      setRequests((current) =>
        current.filter((request) => request.id !== item.id),
      )
      showToast('リクエストを削除しました')
    } catch (deleteError) {
      const message =
        deleteError instanceof Error
          ? deleteError.message
          : '削除できませんでした'
      setError(message)
      showToast(`削除できませんでした: ${message}`)
    } finally {
      setBusyRequestId(null)
    }
  }

  const copyText = async (value: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(value)
      showToast(successMessage)
    } catch {
      showToast('コピーできませんでした。URLを選択してコピーしてください')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="プレイリスト追加リクエスト">
      <div className="space-y-6 pr-1">
        <section aria-labelledby="playlist-requests-title">
          <div className="flex items-center justify-between gap-3">
            <h3 id="playlist-requests-title" className="text-lg font-extrabold">
              未確認のリクエスト{hasLoaded ? `（${unconfirmedCount}件）` : ''}
            </h3>
            <button
              type="button"
              onClick={() => setReloadVersion((version) => version + 1)}
              disabled={isLoading || Boolean(busyRequestId)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-[#FFF1C2] px-3 text-xs font-extrabold disabled:opacity-50"
            >
              <RefreshCw
                className={`size-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              更新
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-[#FEF2F2] p-3 text-sm font-bold text-[#991B1B]">
              {error}
            </p>
          )}
          {isLoading && (
            <p role="status" className="mt-3 text-sm font-bold text-ink/70">
              リクエストを読み込んでいます…
            </p>
          )}
          {!isLoading && requests.length === 0 && !error && (
            <p className="mt-3 rounded-2xl border-2 border-dashed border-ink bg-white/70 p-4 text-center text-sm font-bold">
              まだリクエストはありません。
            </p>
          )}

          <ul className="mt-3 flex flex-col gap-3">
            {requests.map((item) => {
              const date = new Date(item.createdAt)
              const createdAt = Number.isNaN(date.getTime())
                ? item.createdAt
                : date.toLocaleString('ja-JP')
              const isBusy = busyRequestId === item.id
              return (
                <li
                  key={item.id}
                  className="rounded-2xl border-2 border-ink bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-extrabold">
                        {item.contributorName || '匿名'}
                      </p>
                      <p className="text-xs font-bold text-ink/65">{createdAt}</p>
                    </div>
                    <span
                      className={`rounded-full border border-ink px-2.5 py-1 text-xs font-extrabold ${
                        item.status === 'done'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FFF1C2] text-ink'
                      }`}
                    >
                      {item.status === 'done' ? '追加済み' : '未確認'}
                    </span>
                  </div>
                  <a
                    href={item.playlistUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 block break-all text-sm font-bold text-[#4E4FEA] underline"
                  >
                    {item.playlistUrl}
                  </a>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void copyText(item.playlistUrl, 'URLをコピーしました')
                      }
                      className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold disabled:opacity-50"
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                      URLをコピー
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void updateRequest(
                          item,
                          item.status === 'done' ? 'pending' : 'done',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#E8E1FF] px-3 py-2 text-xs font-extrabold disabled:opacity-50"
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      {item.status === 'done' ? '未確認に戻す' : '追加済みにする'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void deleteRequest(item)}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#FFE2EF] px-3 py-2 text-xs font-extrabold text-[#991B1B] disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      削除
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-3xl border-2 border-ink bg-[#FFFCF5] p-4 text-center">
          <h3 className="text-lg font-extrabold">「{title}」への追加リクエスト</h3>
          <p className="mt-1 text-sm font-bold text-ink/70">
            QRコードまたはURLを共有してください。
          </p>
          {requestUrl ? (
            <div className="mt-4 flex flex-col items-center gap-3">
              <div className="rounded-2xl border-2 border-ink bg-white p-3">
                <QRCodeSVG
                  value={requestUrl}
                  size={192}
                  level="M"
                  includeMargin
                  bgColor="#FFFFFF"
                  fgColor="#13204A"
                />
              </div>
              <input
                aria-label="プレイリスト追加リクエストURL"
                readOnly
                value={requestUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="w-full rounded-2xl border-2 border-dashed border-ink bg-white px-3 py-2 text-sm font-bold"
              />
              <TactileButton
                className="w-full"
                onClick={() =>
                  void copyText(requestUrl, 'リクエストページURLをコピーしました')
                }
              >
                <Copy className="size-4" aria-hidden="true" />
                URLをコピー
              </TactileButton>
            </div>
          ) : (
            <p role="alert" className="mt-3 text-sm font-bold text-[#991B1B]">
              リクエストURLがありません。画面を閉じてもう一度開いてください。
            </p>
          )}
        </section>
      </div>
    </Modal>
  )
}
