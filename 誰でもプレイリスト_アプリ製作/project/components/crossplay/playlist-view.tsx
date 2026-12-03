'use client'

import { useState, type ChangeEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, ImagePlus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PRESET_THUMBNAILS, SERVICES, type Playlist, type Song } from './data'
import { AlbumArt, Sticker, TactileButton, tactile } from './primitives'
import { ServiceLogo } from './service-logo'
import { SongCard } from './song-card'
import { ShareModal } from './share-modal'
import { AddSongModal } from './add-song-modal'
import { ImportPlaylistModal } from './import-playlist-modal'
import { buildPlaylistLaunchUrl } from './external-music-links'

type Props = {
  playlist: Playlist
  skipSongDeleteConfirm: boolean
  defaultSongDeleteExternal: boolean
  onChangeSkipSongDeleteConfirm: (skip: boolean) => void
  onAddSong: (song: Song) => void
  onRemoveSong: (songId: string, deleteExternalServices: boolean) => void
  onMoveSong: (index: number, direction: 'up' | 'down') => void
  onImportSongs: (songs: Song[], sourceTitle: string) => void
  onDelete: (deleteExternalServices: boolean) => void
  onUpdateThumbnail: (thumbnailUrl: string | undefined) => void
  onBack: () => void
  showToast: (text: string) => void
}

export function PlaylistView({
  playlist,
  skipSongDeleteConfirm,
  defaultSongDeleteExternal,
  onChangeSkipSongDeleteConfirm,
  onAddSong,
  onRemoveSong,
  onMoveSong,
  onImportSongs,
  onDelete,
  onUpdateThumbnail,
  onBack,
  showToast,
}: Props) {
  const [shareOpen, setShareOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteExternal, setDeleteExternal] = useState(true)
  const [removingSong, setRemovingSong] = useState<Song | null>(null)
  const [deleteSongExternal, setDeleteSongExternal] = useState(defaultSongDeleteExternal)
  const [dontShowAgain, setDontShowAgain] = useState(false)
  const [thumbOpen, setThumbOpen] = useState(false)

  const { title, creator, songs, cover, customThumbnail } = playlist
  const activeArt = songs[0]?.art ?? cover

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateThumbnail(reader.result)
        setThumbOpen(false)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleClickRemoveSong = (song: Song) => {
    if (skipSongDeleteConfirm) {
      onRemoveSong(song.id, defaultSongDeleteExternal)
      return
    }
    setDeleteSongExternal(defaultSongDeleteExternal)
    setDontShowAgain(false)
    setRemovingSong(song)
  }

  const handleOpenService = (serviceId: (typeof SERVICES)[number]['id'], serviceName: string) => {
    const url = buildPlaylistLaunchUrl(serviceId, title, songs)
    window.open(url, '_blank', 'noopener,noreferrer')
    showToast(`🎧 ${serviceName} で「${title}」の けんさくを ひらきました`)
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pt-8">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className={cn(tactile, 'inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 text-base font-extrabold md:h-14 md:px-5 md:text-lg')}
        >
          <ArrowLeft className="size-5 md:size-6" strokeWidth={3} aria-hidden="true" />
          いちらんに もどる
        </button>

        <button
          type="button"
          onClick={() => {
            setDeleteExternal(true)
            setDeleteOpen(true)
          }}
          className={cn(
            tactile,
            'inline-flex h-12 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 text-sm font-extrabold text-[#991B1B] md:h-14 md:px-5 md:text-base',
          )}
        >
          <Trash2 className="size-4 md:size-5" aria-hidden="true" />
          けす
        </button>
      </div>

      <header className="mt-5 flex flex-col gap-4 rounded-3xl border-2 border-ink bg-white p-4 shadow-[0_6px_0_#1E293B] sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          {customThumbnail ? (
            <img
              src={customThumbnail}
              alt={`${title} の サムネイル`}
              className="size-20 shrink-0 rounded-full border-2 border-ink object-cover sm:size-24"
            />
          ) : (
            <AlbumArt {...activeArt} className="size-20 shrink-0 rounded-full text-3xl sm:size-24" />
          )}

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold leading-tight text-balance md:text-3xl">{title}</h1>
            <p className="mt-1 text-base font-bold text-ink/70">つくったひと：{creator}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Sticker className="text-xs">🎵 {songs.length}きょく</Sticker>
              <button
                type="button"
                onClick={() => setThumbOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#EFF6FF] px-3 py-1 text-xs font-extrabold text-[#1E293B] hover:bg-[#DBEAFE]"
              >
                <ImagePlus className="size-3.5" aria-hidden="true" />
                しゃしんを えらぶ
              </button>
            </div>
          </div>
        </div>
        <TactileButton tone="sun" onClick={() => setShareOpen(true)} className="shrink-0">
          🔗 ともだちに おくる
        </TactileButton>
      </header>

      <main>
        <section aria-labelledby="open-apps" className="mt-8">
          <h2 id="open-apps" className="text-xl font-extrabold md:text-2xl">
            🎧 みんなの プレイリストを ひらく
          </h2>
          <p className="mt-1 text-sm font-bold text-ink/70 md:text-base">
            ログインなしで きけます。つかいたい アプリを えらんでください。
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {SERVICES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleOpenService(s.id, s.name)}
                className={cn(tactile, 'flex min-h-32 flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center text-white')}
                style={{ backgroundColor: s.color }}
              >
                <ServiceLogo id={s.id} inverted />
                <span className="text-xs font-extrabold leading-snug sm:text-sm md:text-base">
                  {s.name} で ひらく
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-8" aria-labelledby="add-ways">
          <h2 id="add-ways" className="text-xl font-extrabold md:text-2xl">
            ✏️ きょくを ついかする ほうほう
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <TactileButton
              size="lg"
              className="h-auto min-h-20 w-full flex-col gap-0.5 py-3 text-balance"
              onClick={() => setAddOpen(true)}
            >
              <span>➕ 1きょくずつ さがして ついか</span>
              <span className="text-xs font-bold opacity-90 md:text-sm">きょくめいや アーティストから さがす</span>
            </TactileButton>
            <TactileButton
              tone="sun"
              size="lg"
              className="h-auto min-h-20 w-full flex-col gap-0.5 py-3 text-balance"
              onClick={() => setImportOpen(true)}
            >
              <span>📚 プレイリストごと まとめて ついか</span>
              <span className="text-xs font-bold opacity-85 md:text-sm">サブスクの プレイリストから とりこむ</span>
            </TactileButton>
          </div>
        </section>

        <section aria-labelledby="song-list" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="song-list" className="text-xl font-extrabold md:text-2xl">
              💿 はいっている きょく
            </h2>
            <div className="flex items-center gap-3">
              {skipSongDeleteConfirm && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeSkipSongDeleteConfirm(false)
                    showToast('きょくを けす ときの かくにんを もどしました')
                  }}
                  className="text-xs font-extrabold text-[#2563EB] underline underline-offset-2 hover:text-[#1D4ED8]"
                >
                  さくじょ確認を もどす
                </button>
              )}
              <span className="text-base font-bold text-ink/70">{songs.length}きょく</span>
            </div>
          </div>

          {songs.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-ink bg-white/75 p-8 text-center">
              <span className="text-5xl" aria-hidden="true">
                🎈
              </span>
              <p className="text-lg font-extrabold md:text-xl">まだ きょくが はいっていません</p>
              <p className="text-sm font-bold text-ink/70 md:text-base">
                うえの ボタンから さいしょの 1きょくを ついかしてみましょう。
              </p>
            </div>
          ) : (
            <ol className="mt-4 flex flex-col gap-4">
              {songs.map((song, i) => (
                <li key={song.id} className="flex items-center gap-2">
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => onMoveSong(i, 'up')}
                      aria-label={`${song.title} を うえに いどう`}
                      className={cn(
                        tactile,
                        'inline-flex size-8 items-center justify-center rounded-xl border-2 border-ink bg-white text-ink disabled:pointer-events-none disabled:opacity-35',
                      )}
                    >
                      <ArrowUp className="size-4" strokeWidth={2.5} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={i === songs.length - 1}
                      onClick={() => onMoveSong(i, 'down')}
                      aria-label={`${song.title} を したに いどう`}
                      className={cn(
                        tactile,
                        'inline-flex size-8 items-center justify-center rounded-xl border-2 border-ink bg-white text-ink disabled:pointer-events-none disabled:opacity-35',
                      )}
                    >
                      <ArrowDown className="size-4" strokeWidth={2.5} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <SongCard song={song} index={i} />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleClickRemoveSong(song)}
                    aria-label={`${song.title} を プレイリストから けす`}
                    className={cn(
                      tactile,
                      'inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-2xl border-2 border-ink bg-white px-3 text-xs font-extrabold text-[#991B1B] hover:bg-[#FEF2F2] sm:px-3.5 sm:text-sm',
                    )}
                  >
                    <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">けす</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>

      {thumbOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="サムネイルの しゃしんを えらぶ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 shadow-[0_6px_0_#1E293B]">
            <h2 className="text-xl font-extrabold">🖼️ サムネイルの しゃしんを えらぶ</h2>
            <p className="mt-1 text-sm font-bold text-ink/70">
              えらばないときは 1きょくめの アートワークが つかわれます。
            </p>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-[#EFF6FF] px-4 py-3 text-sm font-extrabold text-[#1E293B] hover:bg-[#DBEAFE]">
                <ImagePlus className="size-4" aria-hidden="true" />
                <span>じぶんの しゃしん・がぞうを えらぶ</span>
                <input type="file" accept="image/*" onChange={handleFileSelect} className="sr-only" />
              </label>

              <div className="grid grid-cols-3 gap-2">
                {PRESET_THUMBNAILS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onUpdateThumbnail(preset.url)
                      setThumbOpen(false)
                    }}
                    className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-ink bg-white p-2 text-xs font-extrabold hover:bg-[#EFF6FF]"
                  >
                    <img src={preset.url} alt={preset.label} className="size-14 rounded-full object-cover" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              {customThumbnail && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateThumbnail(undefined)
                    setThumbOpen(false)
                  }}
                  className="rounded-2xl border-2 border-ink bg-white px-4 py-2.5 text-sm font-extrabold text-ink/80 hover:bg-[#F8FAFC]"
                >
                  1きょくめの アートワークに もどす
                </button>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <TactileButton type="button" onClick={() => setThumbOpen(false)}>
                とじる
              </TactileButton>
            </div>
          </div>
        </div>
      )}

      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="プレイリストを けす かくにん"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 shadow-[0_6px_0_#1E293B]">
            <h2 className="text-xl font-extrabold text-[#991B1B]">⚠️ この プレイリストを けしますか？</h2>
            <p className="mt-2 text-sm font-bold leading-relaxed text-ink/80 md:text-base">
              「{title}」を けすと もとに もどせません。ほんとうに けしますか？
            </p>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink bg-[#EFF6FF] p-3.5">
              <input
                type="checkbox"
                checked={deleteExternal}
                onChange={(e) => setDeleteExternal(e.target.checked)}
                className="mt-1 size-4 shrink-0 accent-[#2563EB]"
              />
              <span className="text-xs font-extrabold leading-relaxed text-[#1E293B] md:text-sm">
                Spotify・Apple Music・YouTube Music の こうかい プレイリストも いっしょに けす
                <span className="mt-0.5 block font-bold text-ink/70">
                  チェックを はずすと、この ページからのみ けします。
                </span>
              </span>
            </label>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-[#F8FAFC]"
              >
                やめる
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteOpen(false)
                  onDelete(deleteExternal)
                }}
                className="rounded-full border-2 border-ink bg-[#DC2626] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#B91C1C]"
              >
                けす
              </button>
            </div>
          </div>
        </div>
      )}

      {removingSong && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="きょくを けす かくにん"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 shadow-[0_6px_0_#1E293B]">
            <h2 className="text-xl font-extrabold text-[#991B1B]">
              ⚠️ この きょくを けしますか？
            </h2>
            <p className="mt-2 text-sm font-bold leading-relaxed text-ink/80 md:text-base">
              「{removingSong.title}」を プレイリストから けします。ほんとうに けしますか？
            </p>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink bg-[#EFF6FF] p-3.5">
              <input
                type="checkbox"
                checked={deleteSongExternal}
                onChange={(e) => setDeleteSongExternal(e.target.checked)}
                className="mt-1 size-4 shrink-0 accent-[#2563EB]"
              />
              <span className="text-xs font-extrabold leading-relaxed text-[#1E293B] md:text-sm">
                Spotify・Apple Music・YouTube Music の こうかい プレイリストからも けす
                <span className="mt-0.5 block font-bold text-ink/70">
                  チェックを はずすと、この ページからのみ けします。
                </span>
              </span>
            </label>

            <label className="mt-3 flex cursor-pointer items-center gap-2.5 px-1">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="size-4 shrink-0 accent-[#2563EB]"
              />
              <span className="text-xs font-extrabold text-ink/80 md:text-sm">
                今後はこのメッセージをひょうじしない
              </span>
            </label>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRemovingSong(null)}
                className="rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-[#F8FAFC]"
              >
                やめる
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = removingSong.id
                  const shouldDeleteExternal = deleteSongExternal
                  if (dontShowAgain) {
                    onChangeSkipSongDeleteConfirm(true)
                  }
                  setRemovingSong(null)
                  onRemoveSong(targetId, shouldDeleteExternal)
                }}
                className="rounded-full border-2 border-ink bg-[#DC2626] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#B91C1C]"
              >
                けす
              </button>
            </div>
          </div>
        </div>
      )}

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