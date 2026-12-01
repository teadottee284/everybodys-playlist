'use client'

import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SERVICES, type Playlist, type Song } from './data'
import { AlbumArt, Sticker, TactileButton, tactile } from './primitives'
import { ServiceLogo } from './service-logo'
import { SongCard } from './song-card'
import { ShareModal } from './share-modal'
import { AddSongModal } from './add-song-modal'
import { ImportPlaylistModal } from './import-playlist-modal'

type Props = {
  playlist: Playlist
  onAddSong: (song: Song) => void
  onImportSongs: (songs: Song[], sourceTitle: string) => void
  onBack: () => void
  showToast: (text: string) => void
}

export function PlaylistView({ playlist, onAddSong, onImportSongs, onBack, showToast }: Props) {
  const [shareOpen, setShareOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const { title, creator, songs, cover } = playlist

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pt-8">
      <button
        type="button"
        onClick={onBack}
        className={cn(tactile, 'inline-flex h-14 items-center gap-2 rounded-full bg-white px-5 text-lg font-extrabold')}
      >
        <ArrowLeft className="size-6" strokeWidth={3} aria-hidden="true" />
        いちらんに もどる
      </button>

      <header className="mt-5 flex flex-col gap-4 rounded-3xl border-2 border-ink bg-white p-4 shadow-[0_6px_0_#1E293B] sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <AlbumArt {...cover} className="size-20 rounded-full text-3xl sm:size-24" />
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight text-balance md:text-3xl">{title}</h1>
            <p className="mt-1 text-base font-bold text-ink/70">つくったひと：{creator}</p>
            <Sticker className="mt-2 text-xs">🎵 {songs.length}きょく</Sticker>
          </div>
        </div>
        <TactileButton tone="sun" onClick={() => setShareOpen(true)} className="shrink-0">
          🔗 ともだちに おくる
        </TactileButton>
      </header>

      <main>
        <section aria-labelledby="open-apps" className="mt-8">
          <h2 id="open-apps" className="text-2xl font-extrabold">
            🎧 みんなの プレイリストを ひらく！
          </h2>
          <p className="mt-1 text-base font-bold text-ink/70">すきな アプリで きけるよ（ログイン なしで OK）</p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {SERVICES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => showToast(`🎧 ${s.name} の「${title}」プレイリストを ひらくよ！`)}
                className={cn(tactile, 'flex min-h-32 flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center text-white')}
                style={{ backgroundColor: s.color }}
              >
                <ServiceLogo id={s.id} inverted />
                <span className="text-sm font-extrabold leading-tight md:text-base">
                  {s.name} の
                  <br />プレイリストを ひらく
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8" aria-labelledby="add-ways">
          <h2 id="add-ways" className="text-2xl font-extrabold">
            ✏️ きょくを ついかする 2つの ほうほう
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <TactileButton size="lg" className="h-auto min-h-20 w-full flex-col gap-0 py-3 text-balance" onClick={() => setAddOpen(true)}>
              ➕ きょくを さがして ついかする
              <span className="text-sm font-bold opacity-90">1きょく ずつ</span>
            </TactileButton>
            <TactileButton tone="sun" size="lg" className="h-auto min-h-20 w-full flex-col gap-0 py-3 text-balance" onClick={() => setImportOpen(true)}>
              📚 サブスクの プレイリストごと ついかする
              <span className="text-sm font-bold opacity-80">まとめて いっきに</span>
            </TactileButton>
          </div>
        </section>

        <section aria-labelledby="song-list" className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <h2 id="song-list" className="text-2xl font-extrabold">
              💿 はいっている きょく
            </h2>
            <span className="text-base font-bold text-ink/70">{songs.length}きょく</span>
          </div>

          {songs.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-ink bg-white/70 p-8 text-center">
              <span className="text-5xl" aria-hidden="true">
                🎈
              </span>
              <p className="text-xl font-extrabold">まだ きょくが ないよ</p>
              <p className="text-base font-bold text-ink/70">さいしょの 1きょくを いれてみよう！</p>
            </div>
          ) : (
            <ol className="mt-4 flex flex-col gap-4">
              {songs.map((song, i) => (
                <li key={song.id}>
                  <SongCard song={song} index={i} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} title={title} showToast={showToast} />
      <AddSongModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={(song) => {
          onAddSong(song)
          setAddOpen(false)
        }}
      />
      <ImportPlaylistModal open={importOpen} onClose={() => setImportOpen(false)} onImport={onImportSongs} />
    </div>
  )
}
