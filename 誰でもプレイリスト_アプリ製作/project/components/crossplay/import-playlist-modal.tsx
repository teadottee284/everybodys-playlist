'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { SERVICES, getService, type ServiceId, type Song } from './data'
import {
  STREAMING_PLAYLISTS,
  detectServiceFromUrl,
  playlistSongs,
  toSong,
  type StreamingPlaylist,
} from './catalog'
import { AlbumArt, Modal, TactileButton, tactile } from './primitives'
import { ServiceLogo, SyncBadges } from './service-logo'
import { inputClass } from './add-song-modal'

type Step = 1 | 2 | 3

export function ImportPlaylistModal({
  open,
  onClose,
  onImport,
}: {
  open: boolean
  onClose: () => void
  onImport: (songs: Song[], sourceTitle: string) => void
}) {
  const [step, setStep] = useState<Step>(1)
  const [service, setService] = useState<ServiceId | null>(null)
  const [url, setUrl] = useState('')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [contributor, setContributor] = useState('')

  const options = STREAMING_PLAYLISTS.filter((p) => p.service === service)
  const urlService = detectServiceFromUrl(url)
  const urlMismatch = url.trim().length > 0 && urlService !== service
  const source: StreamingPlaylist | null =
    STREAMING_PLAYLISTS.find((p) => p.id === pickedId) ??
    (url.trim() && !urlMismatch
      ? (STREAMING_PLAYLISTS.find((p) => p.url === url.trim()) ?? options[0] ?? null)
      : null)
  const canNext = source !== null
  const resolvedContributor = contributor.trim() || 'ななしさん'

  const close = () => {
    setStep(1)
    setService(null)
    setUrl('')
    setPickedId(null)
    setContributor('')
    onClose()
  }

  return (
    <Modal open={open} onClose={close} title="📚 サブスクの プレイリストごと ついかする">
      <Steps step={step} />

      {step === 1 && (
        <div className="mt-5 flex flex-col gap-3">
          <p className="text-center text-lg font-extrabold md:text-xl">ステップ1：どの アプリから えらびますか？</p>
          {SERVICES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setService(s.id)
                setPickedId(null)
                setUrl('')
                setStep(2)
              }}
              className={cn(
                tactile,
                'flex h-20 items-center gap-4 rounded-3xl px-5 text-left text-xl font-extrabold text-white',
              )}
              style={{ backgroundColor: s.color }}
            >
              <ServiceLogo id={s.id} inverted />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      )}

      {step === 2 && service && (
        <div className="mt-5 flex flex-col gap-4">
          <p className="text-center text-lg font-extrabold md:text-xl">ステップ2：プレイリストを えらんでください</p>

          <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor="import-url" className="text-base font-extrabold">
              🔗 {getService(service).name} の プレイリストの リンクを はる
            </label>
            <input
              id="import-url"
              className={inputClass}
              inputMode="url"
              placeholder={options[0]?.url}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setPickedId(null)
              }}
            />
            {url.trim() &&
              (urlMismatch ? (
                <p className="text-sm font-bold text-destructive">
                  {getService(service).name} の リンクを はってください。
                </p>
              ) : (
                <p className="text-sm font-bold text-turq">✔ リンクを よみこめました。</p>
              ))}
          </div>

          <div className="flex items-center gap-3 text-sm font-extrabold text-ink/60 md:text-base" aria-hidden="true">
            <span className="h-0.5 flex-1 bg-ink/20" />
            <span>または こちらから えらぶ</span>
            <span className="h-0.5 flex-1 bg-ink/20" />
          </div>

          <ul className="flex flex-col gap-3">
            {options.map((p) => {
              const on = pickedId === p.id
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setPickedId(p.id)
                      setUrl('')
                    }}
                    className={cn(
                      tactile,
                      'flex w-full items-center gap-3 rounded-3xl p-3 text-left',
                      on ? 'bg-sun' : 'bg-white',
                    )}
                  >
                    <AlbumArt {...p.art} className="size-16 shrink-0 text-xl" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-extrabold leading-tight">
                        {p.title}（{p.songKeys.length}きょく）
                      </span>
                      <span className="block text-sm font-bold text-ink/65">{p.owner}</span>
                    </span>
                    <span aria-hidden="true" className={cn('text-2xl', on ? 'opacity-100' : 'opacity-0')}>
                      ✔
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="flex min-w-0 flex-col gap-2 rounded-2xl border-2 border-dashed border-ink bg-white/75 p-3.5">
            <label htmlFor="import-contributor" className="text-base font-extrabold md:text-lg">
              🙋 ついかした ひと の なまえ（にんい）
            </label>
            <input
              id="import-contributor"
              className={cn(inputClass, 'h-14 text-lg md:h-16 md:text-xl')}
              placeholder="れい：そうた（空らんなら ななしさん）"
              value={contributor}
              onChange={(e) => setContributor(e.target.value)}
              maxLength={12}
              autoComplete="nickname"
            />
            <p className="text-xs font-bold text-ink/65">
              空らんの ままでも すすめます（「ななしさん」と ひょうじされます）。
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <TactileButton tone="white" onClick={() => setStep(1)}>
              ⬅ もどる
            </TactileButton>
            <TactileButton tone="turq" disabled={!canNext} onClick={() => setStep(3)}>
              つぎへ ➡
            </TactileButton>
          </div>
        </div>
      )}

      {step === 3 && source && (
        <div className="mt-5 flex flex-col gap-4">
          <p className="text-center text-lg font-extrabold md:text-xl">ステップ3：ついかする きょくの かくにん</p>
          <div className="flex items-center gap-3 rounded-3xl border-2 border-ink bg-white p-3">
            <AlbumArt {...source.art} className="size-16 shrink-0 text-xl" />
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-tight">{source.title}</p>
              <p className="text-sm font-bold text-ink/65">
                {getService(source.service).name}・{source.songKeys.length}きょく
              </p>
            </div>
          </div>
          <ol className="flex flex-col gap-2">
            {playlistSongs(source).map((s, i) => (
              <li
                key={s.key}
                className="flex items-center gap-3 rounded-2xl border-2 border-ink/20 bg-white px-3 py-2"
              >
                <span className="w-6 text-center text-base font-extrabold text-ink/50">{i + 1}</span>
                <AlbumArt {...s.art} className="size-11 shrink-0 rounded-xl text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-extrabold">{s.title}</span>
                  <span className="block truncate text-sm font-bold text-ink/65">{s.artist}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-center text-base font-extrabold">🙋 ついかしたひと：{resolvedContributor}</p>
          <SyncBadges className="justify-center" />
          <button
            type="button"
            onClick={() => {
              onImport(
                playlistSongs(source).map((s, i) => toSong(s, resolvedContributor, i)),
                source.title,
              )
              close()
            }}
            className={cn(
              tactile,
              'h-16 w-full animate-bounce-soft rounded-full bg-coral px-4 text-lg font-extrabold text-white hover:animate-none sm:h-20 sm:text-xl md:text-2xl',
            )}
          >
            🚀 まとめて ついかする
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="h-12 text-base font-bold text-ink/75 underline underline-offset-4 md:text-lg"
          >
            ⬅ もどる
          </button>
        </div>
      )}
    </Modal>
  )
}

function Steps({ step }: { step: Step }) {
  const labels = ['アプリ', 'えらぶ', 'ついか']
  return (
    <ol className="flex items-center justify-center gap-2" aria-label={`ステップ ${step} / 3`}>
      {labels.map((label, i) => {
        const n = i + 1
        const current = n === step
        const done = n < step
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex h-10 items-center gap-1 rounded-full border-2 border-ink px-3 text-sm font-extrabold',
                current ? 'bg-coral text-white' : done ? 'bg-turq text-ink' : 'bg-white text-ink/60',
              )}
            >
              {done ? '✔' : n} {label}
            </span>
            {n < 3 && <span aria-hidden="true" className="h-0.5 w-3 bg-ink sm:w-5" />}
          </li>
        )
      })}
    </ol>
  )
}