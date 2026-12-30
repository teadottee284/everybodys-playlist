'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronUp, Plus, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  type PlaylistCreateInput,
  type Playlist,
} from './data'
import { AlbumArt, Sticker, TactileButton, tactile } from './primitives'
import { SafeImage } from './safe-image'
import { SiteHero } from './site-hero'

type Props = {
  playlists: Playlist[]
  spotifyConfigured: boolean | null
  spotifyConnected: boolean
  spotifyLoading: boolean
  spotifyStatusError: string | null
  spotifyMissingEnvironmentVariables: string[]
  onRetrySpotifyStatus: () => void
  onCreate: (input: PlaylistCreateInput) => Promise<void>
  onOpen: (id: string) => void
}

const INITIAL_VISIBLE_COUNT = 6
const INITIAL_DESCRIPTION = '誰でもDJサービスから作成'

export function CreateView({
  playlists,
  spotifyConfigured,
  spotifyConnected,
  spotifyLoading,
  spotifyStatusError,
  spotifyMissingEnvironmentVariables,
  onRetrySpotifyStatus,
  onCreate,
  onOpen,
}: Props) {
  const [title, setTitle] = useState('')
  const [creator, setCreator] = useState('')
  const [description, setDescription] = useState(INITIAL_DESCRIPTION)
  const [isPublic, setIsPublic] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showAll, setShowAll] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmitting) return
    const trimmedTitle = title.trim()
    const trimmedCreator = creator.trim()

    if (!trimmedTitle) {
      setError('プレイリスト名を入力してください')
      return
    }
    if (!trimmedCreator) {
      setError('作成者名を入力してください')
      return
    }

    setError(null)
    setIsSubmitting(true)
    try {
      await onCreate({
        title: trimmedTitle,
        description: description.trim(),
        isPublic,
        creator: trimmedCreator,
      })
      setTitle('')
      setDescription(INITIAL_DESCRIPTION)
      setIsPublic(true)
      setCreator('')
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'プレイリストを作成できませんでした',
      )
    } finally {
      setIsSubmitting(false)
    }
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
      <SiteHero
        mode="owner"
        spotifyConnected={spotifyConnected}
        spotifyConfigured={spotifyConfigured}
        spotifyLoading={spotifyLoading}
        spotifyStatusError={spotifyStatusError}
        spotifyMissingEnvironmentVariables={spotifyMissingEnvironmentVariables}
        onRetrySpotifyStatus={onRetrySpotifyStatus}
      />

      <section aria-labelledby="create-playlist" className="mt-6">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl border-2 border-ink bg-white p-5 shadow-[0_6px_0_#1E293B] md:p-6"
        >
          <h2 id="create-playlist" className="text-xl font-extrabold md:text-2xl">
            ✨ 新しいプレイリストを作成
          </h2>

          <div className="mt-4 flex flex-col gap-4">
            <div>
              <label htmlFor="playlist-title" className="block text-sm font-extrabold md:text-base">
                プレイリスト名
              </label>
              <input
                id="playlist-title"
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="誰でもプレイリストから作成"
                className="mt-1.5 w-full rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-base font-bold text-ink placeholder:text-ink/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7354E8]"
              />
            </div>

            <div>
              <label htmlFor="playlist-creator" className="block text-sm font-extrabold md:text-base">
                作成者
              </label>
              <input
                id="playlist-creator"
                type="text"
                required
                maxLength={80}
                value={creator}
                onChange={(e) => {
                  setCreator(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="例：はるくん"
                className="mt-1.5 w-full rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-base font-bold text-ink placeholder:text-ink/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7354E8]"
              />
            </div>

            <div>
              <label htmlFor="playlist-description" className="block text-sm font-extrabold md:text-base">
                説明文
              </label>
              <textarea
                id="playlist-description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value)
                  if (error) setError(null)
                }}
                maxLength={300}
                rows={3}
                placeholder="誰でもDJサービスから作成"
                className="mt-1.5 w-full resize-y rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-base font-bold text-ink placeholder:text-ink/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7354E8]"
              />
            </div>

            <fieldset>
              <legend className="block text-sm font-extrabold md:text-base">公開設定</legend>
              <div className="mt-2 flex gap-3">
                <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-2xl border-2 border-ink bg-[#FFF1C2] px-4 py-3 text-sm font-bold">
                  <input
                    type="radio"
                    name="playlist-visibility"
                    value="public"
                    checked={isPublic}
                    onChange={() => setIsPublic(true)}
                    className="size-4 accent-[#F45191]"
                  />
                  公開
                </label>
                <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-2xl border-2 border-ink bg-[#F0E9FF] px-4 py-3 text-sm font-bold">
                  <input
                    type="radio"
                    name="playlist-visibility"
                    value="private"
                    checked={!isPublic}
                    onChange={() => setIsPublic(false)}
                    className="size-4 accent-[#7354E8]"
                  />
                  非公開
                </label>
              </div>
            </fieldset>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm font-extrabold text-[#991B1B]">
              ⚠️ {error}
            </p>
          )}

          <TactileButton
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="mt-5 w-full justify-center gap-2"
          >
            <Plus className="size-5" strokeWidth={3} aria-hidden="true" />
            <span>{isSubmitting ? 'Spotifyに作成中…' : 'プレイリストを作成'}</span>
          </TactileButton>
        </form>
      </section>

      <section aria-labelledby="playlist-list" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="playlist-list" className="text-xl font-extrabold md:text-2xl">
            📚 みんなが作成したプレイリスト
          </h2>
          <span className="text-sm font-bold text-ink/70 md:text-base">
            {isSearching
              ? `${filteredPlaylists.length}件 / 全${playlists.length}件`
              : `${playlists.length}件`}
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
              placeholder="名前や作成者で検索"
              aria-label="プレイリストを検索"
              className="w-full rounded-2xl border-2 border-ink bg-white py-2.5 pl-10 pr-10 text-sm font-bold text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-[#7354E8] md:text-base"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="検索をクリア"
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
                ? `「${searchQuery}」に一致するプレイリストが見つかりませんでした`
                : 'プレイリストはまだありません'}
            </p>
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-3 rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold text-ink hover:bg-[#FFF7E5] md:text-sm"
              >
                すべて表示
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className="mt-4 flex flex-col gap-3.5">
              {visiblePlaylists.map((playlist, index) => {
                const activeArt = playlist.songs[0]?.art ?? playlist.cover
                const firstSongImage = playlist.songs.find(
                  (song) => song.spotifyAlbumImageUrl,
                )?.spotifyAlbumImageUrl
                return (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(playlist.id)}
                      className={cn(
                        tactile,
                        `flex w-full flex-wrap items-center gap-3 rounded-3xl border-2 border-ink p-3 text-left sm:flex-nowrap sm:gap-4 sm:p-4 ${
                          index % 3 === 0
                            ? 'bg-[#FFF1C2]'
                            : index % 3 === 1
                              ? 'bg-[#FFE2EF]'
                              : 'bg-[#E8E1FF]'
                        }`,
                      )}
                    >
                      <SafeImage
                        sources={[
                          playlist.customThumbnail,
                          playlist.spotifyThumbnailUrl,
                          firstSongImage,
                        ]}
                        alt={`${playlist.title}のサムネイル`}
                        className="size-16 shrink-0 rounded-full border-2 border-ink object-cover"
                        fallback={
                          <AlbumArt
                            {...activeArt}
                            className="size-16 shrink-0 rounded-full text-2xl"
                          />
                        }
                      />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-extrabold md:text-xl">
                          {playlist.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-bold text-ink/70 md:text-sm">
                          作成者：{playlist.creator}
                        </p>
                      </div>

                      <Sticker className="shrink-0 text-xs">
                        🎵 {playlist.songs.length}曲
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
                    'inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-[#FFF7E5]',
                  )}
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="size-4" aria-hidden="true" />
                      <span>最初の{INITIAL_VISIBLE_COUNT}件だけ表示</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="size-4" aria-hidden="true" />
                      <span>
                        もっと見る（残り{filteredPlaylists.length - INITIAL_VISIBLE_COUNT}件）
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