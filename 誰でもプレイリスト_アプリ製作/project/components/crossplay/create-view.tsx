'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronUp, Plus, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Playlist } from './data'
import { AlbumArt, Sticker, TactileButton, tactile } from './primitives'

type Props = {
  playlists: Playlist[]
  onCreate: (title: string, creator: string) => void
  onOpen: (id: string) => void
}

const INITIAL_VISIBLE_COUNT = 6

export function CreateView({ playlists, onCreate, onOpen }: Props) {
  const [title, setTitle] = useState('')
  const [creator, setCreator] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showAll, setShowAll] = useState(false)

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedCreator = creator.trim()

    if (!trimmedTitle) {
      setError('プレイリストの なまえを いれてください')
      return
    }
    if (!trimmedCreator) {
      setError('つくったひとの なまえを いれてください')
      return
    }

    setError(null)
    onCreate(trimmedTitle, trimmedCreator)
    setTitle('')
    setCreator('')
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredPlaylists = useMemo(() => {
    if (!normalizedQuery) return playlists
    return playlists.filter((p) => {
      const matchTitle = p.title.toLowerCase().includes(normalizedQuery)
      const matchCreator = p.creator.toLowerCase().includes(normalizedQuery)
      return matchTitle || matchCreator
    })
  }, [playlists, normalizedQuery])

  const isSearching = normalizedQuery.length > 0
  const hasMore = !isSearching && filteredPlaylists.length > INITIAL_VISIBLE_COUNT
  const visiblePlaylists =
    isSearching || showAll
      ? filteredPlaylists
      : filteredPlaylists.slice(0, INITIAL_VISIBLE_COUNT)

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-4 md:pt-7">
      <header className="flex flex-col items-center text-center">
        <div className="relative flex size-20 items-center justify-center md:size-24">
          <div
            aria-hidden="true"
            className="flex size-16 items-center justify-center rounded-full border-2 border-ink bg-[#1E293B] shadow-[0_4px_0_#1E293B] md:size-20"
          >
            <div className="flex size-7 items-center justify-center rounded-full bg-[#2563EB] md:size-8">
              <span className="size-2 rounded-full bg-white" />
            </div>
          </div>
          <Sticker className="absolute -right-4 top-0 rotate-6 px-2 py-0.5 text-[10px] md:-right-6 md:text-xs">
            🎵 みんなで！
          </Sticker>
        </div>

        <h1 className="mt-2 flex items-baseline gap-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl md:text-4xl">
          <span className="relative inline-flex flex-col items-center">
            <span aria-hidden="true" className="text-[10px] font-bold leading-none text-ink/80 md:text-xs">
              だれ
            </span>
            <span>誰でも</span>
          </span>
          <span className="text-[#2563EB]">プレイリスト</span>
        </h1>

        <span className="mt-1.5 inline-block rounded-full border-2 border-ink bg-white px-3.5 py-0.5 text-xs font-extrabold text-ink shadow-[0_2px_0_#1E293B] md:text-sm">
          everybody&apos;s playlist
        </span>

        <p className="mt-2 text-xs font-bold leading-relaxed text-ink/75 md:text-sm">
          ログインなしでつかえます。Spotify・Apple Music・YouTube Music に みんなの プレイリストを つくれます。
        </p>
      </header>

      <section aria-labelledby="create-playlist" className="mt-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border-2 border-ink bg-white p-5 shadow-[0_6px_0_#1E293B] md:p-6"
        >
          <h2 id="create-playlist" className="text-xl font-extrabold md:text-2xl">
            ✨ あたらしい プレイリストを つくる
          </h2>

          <div className="mt-4 flex flex-col gap-4">
            <div>
              <label htmlFor="playlist-title" className="block text-sm font-extrabold md:text-base">
                プレイリストの なまえ
              </label>
              <input
                id="playlist-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="れい：かぞくの ドライブ きょく"
                className="mt-1.5 w-full rounded-2xl border-2 border-ink bg-[#F8FAFC] px-4 py-3 text-base font-bold text-ink placeholder:text-ink/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="playlist-creator" className="block text-sm font-extrabold md:text-base">
                つくったひと
              </label>
              <input
                id="playlist-creator"
                type="text"
                value={creator}
                onChange={(e) => {
                  setCreator(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="れい：はるくん"
                className="mt-1.5 w-full rounded-2xl border-2 border-ink bg-[#F8FAFC] px-4 py-3 text-base font-bold text-ink placeholder:text-ink/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm font-extrabold text-[#991B1B]">
              ⚠️ {error}
            </p>
          )}

          <TactileButton type="submit" size="lg" className="mt-5 w-full justify-center gap-2">
            <Plus className="size-5" strokeWidth={3} aria-hidden="true" />
            <span>プレイリストを つくる</span>
          </TactileButton>
        </form>
      </section>

      <section aria-labelledby="playlist-list" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="playlist-list" className="text-xl font-extrabold md:text-2xl">
            📚 みんなが つくった プレイリスト
          </h2>
          <span className="text-sm font-bold text-ink/70 md:text-base">
            {isSearching
              ? `${filteredPlaylists.length}件 / 全${playlists.length}こ`
              : `${playlists.length}こ`}
          </span>
        </div>

        {playlists.length > 0 && (
          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink/50"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setShowAll(false)
              }}
              placeholder="なまえ や つくったひと で さがす"
              aria-label="プレイリストを さがす"
              className="w-full rounded-2xl border-2 border-ink bg-white py-2.5 pl-10 pr-10 text-sm font-bold text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-[#2563EB] md:text-base"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="けんさくを クリア"
                className="absolute right-2.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 hover:bg-[#F1F5F9] hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {filteredPlaylists.length === 0 ? (
          <div className="mt-4 rounded-3xl border-2 border-dashed border-ink bg-white/75 p-8 text-center">
            <p className="text-base font-extrabold md:text-lg">
              {isSearching
                ? `「${searchQuery}」に あう プレイリストが みつかりませんでした`
                : 'まだ プレイリストが ありません'}
            </p>
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-3 rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold text-ink hover:bg-[#F8FAFC] md:text-sm"
              >
                ぜんぶ ひょうじする
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className="mt-4 flex flex-col gap-3.5">
              {visiblePlaylists.map((playlist) => {
                const activeArt = playlist.songs[0]?.art ?? playlist.cover
                return (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(playlist.id)}
                      className={cn(
                        tactile,
                        'flex w-full items-center gap-4 rounded-3xl border-2 border-ink bg-white p-4 text-left',
                      )}
                    >
                      {playlist.customThumbnail ? (
                        <img
                          src={playlist.customThumbnail}
                          alt={`${playlist.title} の サムネイル`}
                          className="size-16 shrink-0 rounded-full border-2 border-ink object-cover"
                        />
                      ) : (
                        <AlbumArt
                          {...activeArt}
                          className="size-16 shrink-0 rounded-full text-2xl"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-extrabold md:text-xl">
                          {playlist.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-bold text-ink/70 md:text-sm">
                          つくったひと：{playlist.creator}
                        </p>
                      </div>

                      <Sticker className="shrink-0 text-xs">
                        🎵 {playlist.songs.length}きょく
                      </Sticker>
                    </button>
                  </li>
                )
              })}
            </ul>

            {hasMore && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className={cn(
                    tactile,
                    'inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-[#F8FAFC]',
                  )}
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="size-4" aria-hidden="true" />
                      <span>さいしょの {INITIAL_VISIBLE_COUNT}こ だけに する</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="size-4" aria-hidden="true" />
                      <span>
                        もっと みる（あと {filteredPlaylists.length - INITIAL_VISIBLE_COUNT}こ）
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}