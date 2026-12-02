'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { Playlist } from './data'
import { AlbumArt, Sticker, TactileButton, Vinyl, tactile } from './primitives'
import { SyncBadges } from './service-logo'

type Props = {
  playlists: Playlist[]
  onCreate: (title: string, creator: string) => void
  onOpen: (id: string) => void
}

const inputClass =
  'h-14 w-full min-w-0 rounded-2xl border-2 border-ink bg-white px-4 text-base font-bold text-ink placeholder:text-ink/40 shadow-[inset_0_-3px_0_#1E293B12] focus:outline-none focus:ring-4 focus:ring-turq/50 md:h-16 md:px-5 md:text-xl'

const tilt = ['-rotate-[0.6deg]', 'rotate-[0.5deg]', 'rotate-[0.3deg]', '-rotate-[0.5deg]']

export function PlaylistThumbnail({ playlist }: { playlist: Playlist }) {
  if (playlist.customThumbnail) {
    return (
      <img
        src={playlist.customThumbnail}
        alt={`${playlist.title} の サムネイル`}
        className="size-20 shrink-0 rounded-full border-2 border-ink object-cover"
      />
    )
  }

  const firstSongArt = playlist.songs[0]?.art
  const activeArt = firstSongArt ?? playlist.cover

  return (
    <div className="relative shrink-0">
      <AlbumArt {...activeArt} className="size-20 rounded-full text-2xl" />
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-cream"
      />
    </div>
  )
}

export function CreateView({ playlists, onCreate, onOpen }: Props) {
  const [title, setTitle] = useState('')
  const [creator, setCreator] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-10 sm:px-5 md:pt-14">
      <header className="flex flex-col items-center text-center">
        <div className="relative">
          <Vinyl className="size-32 md:size-40" />
          <Sticker className="absolute -right-8 top-1 rotate-12">🎵 みんなで！</Sticker>
        </div>
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight md:text-6xl">
          <ruby>
            誰<rt className="text-sm font-bold">だれ</rt>
          </ruby>
          でも<span className="text-coral">プレイリスト</span>
        </h1>
        <p className="mt-3 rounded-full border-2 border-ink bg-white px-5 py-1.5 font-mono text-base font-bold tracking-wide md:text-lg">
          {"everybody's playlist"}
        </p>
        <p className="mt-4 max-w-md text-base font-bold text-ink/75 text-pretty">
          ログインなしでつかえます。Spotify・Apple Music・YouTube Music に みんなの プレイリストを つくれます。
        </p>
      </header>

      <form
        noValidate
        className="mx-auto mt-10 w-full max-w-xl overflow-x-clip rounded-3xl border-2 border-ink bg-white/95 p-5 shadow-[0_6px_0_#1E293B] sm:p-6 md:p-8"
        onSubmit={(e) => {
          e.preventDefault()
          const trimmedTitle = title.trim()
          const trimmedCreator = creator.trim()

          if (!trimmedTitle && !trimmedCreator) {
            setErrorMessage('「プレイリストの なまえ」と「つくる ひとの なまえ」を どちらも いれてください。')
            return
          }
          if (!trimmedTitle) {
            setErrorMessage('「プレイリストの なまえ」を いれてください。')
            return
          }
          if (!trimmedCreator) {
            setErrorMessage('「つくる ひとの なまえ」を いれてください。')
            return
          }

          setErrorMessage(null)
          onCreate(trimmedTitle, trimmedCreator)
          setTitle('')
          setCreator('')
        }}
      >
        <div className="flex flex-col gap-5 md:gap-6">
          <h2 className="flex items-center justify-center gap-2 text-center text-xl font-extrabold md:text-2xl">
            <StepNum n={1} tone="bg-sun" />
            <span>あたらしい プレイリストを つくる</span>
          </h2>

          <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor="pl-title" className="block w-full text-base font-extrabold md:text-lg">
              📀 プレイリストの なまえ（ひっす）
            </label>
            <input
              id="pl-title"
              className={inputClass}
              placeholder="れい：かぞくの ドライブ きょく"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              maxLength={30}
              autoComplete="off"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor="creator" className="block w-full text-base font-extrabold md:text-lg">
              🙋 つくる ひとの なまえ（ひっす）
            </label>
            <input
              id="creator"
              className={inputClass}
              placeholder="れい：はるくん / ママ"
              value={creator}
              onChange={(e) => {
                setCreator(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              maxLength={12}
              autoComplete="nickname"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-2xl border-2 border-ink bg-[#FEE2E2] px-4 py-3 text-sm font-extrabold text-[#991B1B] md:text-base"
            >
              {errorMessage}
            </p>
          )}

          <TactileButton type="submit" size="lg" className="mt-1 w-full">
            ✨ プレイリストを つくる
          </TactileButton>
          <p className="-mt-2 text-center text-sm font-bold text-ink/65">
            3つの アプリの こうかい プレイリストも じどうで できます。
          </p>
        </div>
      </form>

      <section aria-labelledby="pl-list" className="mt-14">
        <div className="flex items-end justify-between gap-3">
          <h2 id="pl-list" className="flex items-center gap-2 text-xl font-extrabold md:text-2xl">
            <StepNum n={2} tone="bg-turq" />
            <span>つくった プレイリスト いちらん</span>
          </h2>
          <span className="shrink-0 text-base font-bold text-ink/70">{playlists.length}こ</span>
        </div>

        <ul className="mt-5 grid gap-5 sm:grid-cols-2">
          {playlists.map((p, i) => (
            <li key={p.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                aria-label={`${p.title} を ひらく`}
                className={cn(
                  tactile,
                  'flex h-full w-full flex-col gap-3 rounded-3xl bg-white p-4 text-left',
                  tilt[i % tilt.length],
                )}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <PlaylistThumbnail playlist={p} />
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-xl font-extrabold leading-tight">{p.title}</h3>
                    <p className="mt-1 truncate text-base font-bold text-ink/70">つくったひと：{p.creator}</p>
                    <Sticker className="mt-2 text-xs">🎵 {p.songs.length}きょく</Sticker>
                  </div>
                </div>
                <SyncBadges />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

function StepNum({ n, tone }: { n: number; tone: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink text-lg', tone)}
    >
      {n}
    </span>
  )
}