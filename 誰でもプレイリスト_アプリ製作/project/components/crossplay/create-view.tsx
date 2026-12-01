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
  'h-16 w-full rounded-2xl border-2 border-ink bg-white px-5 text-xl font-bold text-ink placeholder:text-ink/40 shadow-[inset_0_-3px_0_#1E293B12] focus:outline-none focus:ring-4 focus:ring-turq/50'

const tilt = ['-rotate-[0.6deg]', 'rotate-[0.5deg]', 'rotate-[0.3deg]', '-rotate-[0.5deg]']

export function CreateView({ playlists, onCreate, onOpen }: Props) {
  const [title, setTitle] = useState('')
  const [creator, setCreator] = useState('')

  return (
    <main className="mx-auto w-full max-w-3xl px-5 pb-24 pt-10 md:pt-14">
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
        <p className="mt-4 max-w-md text-base font-bold text-ink/70 text-pretty">
          ログイン しなくて OK！ Spotify・Apple Music・YouTube Music に みんなの プレイリストが できるよ
        </p>
      </header>

      <form
        className="mx-auto mt-10 flex max-w-xl flex-col gap-6 rounded-3xl border-2 border-ink bg-white/90 p-6 shadow-[0_6px_0_#1E293B] md:p-8"
        onSubmit={(e) => {
          e.preventDefault()
          onCreate(title.trim() || 'みんなの きょく', creator.trim() || 'ななしさん')
          setTitle('')
          setCreator('')
        }}
      >
        <h2 className="flex items-center justify-center gap-2 text-center text-2xl font-extrabold">
          <StepNum n={1} tone="bg-sun" />
          あたらしい プレイリストを つくる
        </h2>

        <div className="flex flex-col gap-2">
          <label htmlFor="pl-title" className="text-lg font-extrabold">
            📀 プレイリストの なまえ
          </label>
          <input
            id="pl-title"
            className={inputClass}
            placeholder="れい：かぞくの ドライブ きょく"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={30}
            autoComplete="off"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="creator" className="text-lg font-extrabold">
            🙋 つくる ひとの なまえ
          </label>
          <input
            id="creator"
            className={inputClass}
            placeholder="れい：はるくん / ママ"
            value={creator}
            onChange={(e) => setCreator(e.target.value)}
            maxLength={12}
            autoComplete="nickname"
          />
        </div>

        <TactileButton type="submit" size="lg" className="mt-2 w-full">
          ✨ プレイリストを つくる！
        </TactileButton>
        <p className="-mt-2 text-center text-sm font-bold text-ink/60">3つの アプリにも じどうで できるよ</p>
      </form>

      <section aria-labelledby="pl-list" className="mt-14">
        <div className="flex items-end justify-between gap-3">
          <h2 id="pl-list" className="flex items-center gap-2 text-2xl font-extrabold">
            <StepNum n={2} tone="bg-turq" />
            つくった プレイリスト いちらん
          </h2>
          <span className="shrink-0 text-base font-bold text-ink/70">{playlists.length}こ</span>
        </div>

        <ul className="mt-5 grid gap-5 sm:grid-cols-2">
          {playlists.map((p, i) => (
            <li key={p.id}>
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
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <AlbumArt {...p.cover} className="size-20 rounded-full text-2xl" />
                    <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-cream" />
                  </div>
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
    <span aria-hidden="true" className={cn('flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink text-lg', tone)}>
      {n}
    </span>
  )
}
