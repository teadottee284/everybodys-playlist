'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { SERVICES, getService, type ServiceId, type Song } from './data'
import { searchCatalog, toSong, type CatalogSong } from './catalog'
import { AlbumArt, Modal, TactileButton, tactile } from './primitives'
import { ServiceLogo, SyncBadges } from './service-logo'

export const inputClass =
  'h-14 w-full rounded-2xl border-2 border-ink bg-white px-4 text-lg font-bold text-ink placeholder:text-ink/40 focus:outline-none focus:ring-4 focus:ring-turq/50'

export function AddSongModal({
  open,
  onClose,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  onAdd: (song: Song) => void
}) {
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [contributor, setContributor] = useState('')
  const [selected, setSelected] = useState<CatalogSong | null>(null)
  const [resultsOpen, setResultsOpen] = useState(false)

  const canSearch = title.trim().length > 0 || artist.trim().length > 0
  const canAdd = selected !== null && contributor.trim().length > 0

  const close = () => {
    setTitle('')
    setArtist('')
    setSelected(null)
    setResultsOpen(false)
    onClose()
  }

  return (
    <>
      <Modal open={open} onClose={close} title="➕ きょくを さがして ついかする">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSearch) setResultsOpen(true)
          }}
        >
          <p className="rounded-2xl bg-sun/40 px-4 py-2 text-center text-base font-extrabold">
            きょくの なまえ か うたう ひと、どちらかで さがせるよ
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="song-title" className="text-base font-extrabold">
                🎵 きょくの なまえ
              </label>
              <input id="song-title" className={inputClass} placeholder="れい：パプリカ" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="song-artist" className="text-base font-extrabold">
                🎤 うたう ひと
              </label>
              <input id="song-artist" className={inputClass} placeholder="れい：YOASOBI" value={artist} onChange={(e) => setArtist(e.target.value)} />
            </div>
          </div>
          <TactileButton type="submit" tone="turq" size="lg" disabled={!canSearch} className="w-full">
            🔍 けんさくする！
          </TactileButton>
        </form>

        <div className="mt-6 flex flex-col gap-2">
          <p className="text-lg font-extrabold">🎶 えらんだ きょく</p>
          {selected ? (
            <div className="flex items-center gap-3 rounded-3xl border-2 border-ink bg-white p-3 shadow-[0_4px_0_#1E293B]">
              <AlbumArt {...selected.art} className="size-16 text-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xl font-extrabold">{selected.title}</p>
                <p className="truncate text-base font-bold text-ink/70">{selected.artist}</p>
              </div>
              <button type="button" onClick={() => setResultsOpen(true)} className="h-12 shrink-0 px-2 text-base font-bold text-ink/70 underline underline-offset-4">
                かえる
              </button>
            </div>
          ) : (
            <p className="rounded-3xl border-2 border-dashed border-ink/40 bg-white/60 p-4 text-center text-base font-bold text-ink/60">
              まだ えらんで ないよ。けんさくして えらんでね
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2 rounded-2xl border-2 border-dashed border-ink bg-white/70 p-3">
          <label htmlFor="contributor" className="text-lg font-extrabold">
            🙋 ついかした ひと の なまえ
          </label>
          <input
            id="contributor"
            className={cn(inputClass, 'h-16 text-xl')}
            placeholder="れい：そうた"
            value={contributor}
            onChange={(e) => setContributor(e.target.value)}
            maxLength={12}
            autoComplete="nickname"
          />
        </div>

        {selected && !contributor.trim() && <p className="mt-3 text-center text-sm font-bold text-destructive">なまえも いれてね！</p>}

        <div className="mt-5 flex flex-col items-center gap-3">
          <SyncBadges className="justify-center" />
          <button
            type="button"
            disabled={!canAdd}
            onClick={() => {
              if (!selected) return
              onAdd(toSong(selected, contributor.trim(), 'single'))
              setTitle('')
              setArtist('')
              setSelected(null)
            }}
            className={cn(
              tactile,
              'h-20 w-full rounded-full bg-coral px-4 text-xl font-extrabold text-white sm:text-2xl',
              canAdd && 'animate-bounce-soft hover:animate-none',
            )}
          >
            🎉 プレイリストに ついかする！
          </button>
        </div>
      </Modal>

      <SearchResultsWindow
        open={open && resultsOpen}
        title={title}
        artist={artist}
        onClose={() => setResultsOpen(false)}
        onPick={(song) => {
          setSelected(song)
          setResultsOpen(false)
        }}
      />
    </>
  )
}

function SearchResultsWindow({
  open,
  title,
  artist,
  onClose,
  onPick,
}: {
  open: boolean
  title: string
  artist: string
  onClose: () => void
  onPick: (song: CatalogSong) => void
}) {
  const [service, setService] = useState<ServiceId>('spotify')
  const active = getService(service)
  const results = searchCatalog(service, title, artist)
  const query = [title.trim(), artist.trim()].filter(Boolean).join(' / ')

  return (
    <Modal
      open={open}
      onClose={onClose}
      layer="top"
      title="🔍 けんさく けっか"
      footer={
        <div role="tablist" aria-label="さがす アプリを かえる" className="grid grid-cols-3 gap-2">
          {SERVICES.map((s) => {
            const on = s.id === service
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setService(s.id)}
                className={cn(
                  tactile,
                  'flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-xs font-extrabold leading-tight sm:flex-row sm:gap-2 sm:text-sm',
                  on ? 'text-white' : 'bg-white text-ink',
                )}
                style={on ? { backgroundColor: s.color } : undefined}
              >
                <ServiceLogo id={s.id} inverted={on} className="size-7" />
                {s.name}
              </button>
            )
          })}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-3 py-1 text-sm font-extrabold text-white"
          style={{ backgroundColor: active.color }}
        >
          <ServiceLogo id={service} inverted className="size-6" />
          {active.name}
        </span>
        <span className="text-base font-bold text-ink/70">「{query}」の けっか：{results.length}こ</span>
      </div>

      {results.length === 0 ? (
        <div className="mt-5 flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-ink bg-white/70 p-6 text-center">
          <span className="text-5xl" aria-hidden="true">
            🤔
          </span>
          <p className="text-xl font-extrabold">みつからなかったよ</p>
          <p className="text-base font-bold text-ink/70">ことばを かえて もういちど さがしてね</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3" aria-live="polite">
          {results.map((r) => (
            <li key={`${r.service}-${r.key}`} className="flex items-center gap-3 rounded-3xl border-2 border-ink bg-white p-3">
              <AlbumArt {...r.art} className="size-16 text-xl sm:size-20" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-extrabold leading-tight sm:text-xl">{r.title}</p>
                <p className="truncate text-base font-bold text-ink/70">{r.artist}</p>
                <p className="mt-1 text-xs font-bold text-ink/50">
                  {active.name}・{r.label}
                </p>
              </div>
              <TactileButton tone="coral" onClick={() => onPick(r)} className="shrink-0 px-4" aria-label={`${r.title} に する`}>
                これにする！
              </TactileButton>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-center text-sm font-bold text-ink/60">したの ボタンで アプリを かえられるよ ⬇</p>
    </Modal>
  )
}
