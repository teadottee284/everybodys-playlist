'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  getSpotifyPlaylistId,
  type Playlist,
  type Song,
} from './data'
import { requestPlaylistItemAction } from './playlist-api'
import { PlaylistView } from './playlist-view'
import { AlbumArt } from './primitives'
import { SafeImage } from './safe-image'
import { SiteHero } from './site-hero'

type SpotifyStatus = {
  configured: boolean | null
  connected: boolean
  loading: boolean
  error: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isArt(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.from === 'string' &&
    typeof value.to === 'string' &&
    typeof value.emoji === 'string'
  )
}

function isPlaylist(value: unknown): value is Playlist {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.creator === 'string' &&
    isArt(value.cover) &&
    Array.isArray(value.songs) &&
    value.songs.every(
      (song) =>
        isRecord(song) &&
        typeof song.id === 'string' &&
        typeof song.title === 'string' &&
        typeof song.artist === 'string' &&
        typeof song.addedBy === 'string' &&
        isArt(song.art),
    )
  )
}

function getApiErrorMessage(payload: unknown, fallback: string) {
  return isRecord(payload) && typeof payload.error === 'string'
    ? payload.error
    : fallback
}

export function GuestApp() {
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null)
  const [isLoadingPlaylists, setIsLoadingPlaylists] = useState(true)
  const [playlistError, setPlaylistError] = useState<string | null>(null)
  const [playlistReload, setPlaylistReload] = useState(0)
  const [spotifyStatus, setSpotifyStatus] = useState<SpotifyStatus>({
    configured: null,
    connected: false,
    loading: true,
    error: null,
  })
  const [spotifyStatusRetry, setSpotifyStatusRetry] = useState(0)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text })
  }, [])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)

    const loadStatus = async () => {
      try {
        const response = await fetch('/api/spotify/status', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            getApiErrorMessage(payload, '曲の追加準備を確認できませんでした'),
          )
        }
        if (
          !isRecord(payload) ||
          typeof payload.configured !== 'boolean' ||
          typeof payload.connected !== 'boolean'
        ) {
          throw new Error('Spotify接続状態のレスポンス形式が正しくありません')
        }
        if (active) {
          setSpotifyStatus({
            configured: payload.configured,
            connected: payload.connected,
            loading: false,
            error: typeof payload.error === 'string' ? payload.error : null,
          })
        }
      } catch (error) {
        if (!active) return
        setSpotifyStatus({
          configured: null,
          connected: false,
          loading: false,
          error: controller.signal.aborted
            ? '曲の追加準備の確認がタイムアウトしました'
            : error instanceof Error
              ? error.message
              : '曲の追加準備を確認できませんでした',
        })
      } finally {
        window.clearTimeout(timeout)
      }
    }

    void loadStatus()
    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [spotifyStatusRetry])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)

    const loadPlaylists = async () => {
      setIsLoadingPlaylists(true)
      setPlaylistError(null)
      try {
        const response = await fetch('/api/playlists?audience=guest', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            getApiErrorMessage(payload, '共有プレイリストを読み込めませんでした'),
          )
        }
        if (!isRecord(payload) || !Array.isArray(payload.playlists)) {
          throw new Error('共有プレイリストのレスポンス形式が正しくありません')
        }

        let storedPlaylists = payload.playlists.filter(isPlaylist)
        setPlaylists(storedPlaylists)
        const url = new URL(window.location.href)
        const requestedId =
          url.searchParams.get('playlistId') ?? url.searchParams.get('id')
        const shareToken = url.searchParams.get('share')
        if (!active) return

        if (shareToken) {
          const shareResponse = await fetch(
            `/api/playlists/guest?${new URLSearchParams({ share: shareToken })}`,
            { cache: 'no-store', signal: controller.signal },
          )
          const sharePayload: unknown = await shareResponse.json()
          if (!shareResponse.ok) {
            throw new Error(
              getApiErrorMessage(
                sharePayload,
                '共有プレイリストを読み込めませんでした',
              ),
            )
          }
          if (
            !isRecord(sharePayload) ||
            !isPlaylist(sharePayload.playlist)
          ) {
            throw new Error('共有プレイリストのレスポンス形式が正しくありません')
          }
          const sharedPlaylist = sharePayload.playlist
          if (!storedPlaylists.some((playlist) => playlist.id === sharedPlaylist.id)) {
            storedPlaylists = [sharedPlaylist, ...storedPlaylists]
          }
          setSelectedPlaylistId(sharedPlaylist.id)
        } else if (requestedId) {
          const target = storedPlaylists.find(
            (playlist) =>
              playlist.id === requestedId ||
              getSpotifyPlaylistId(playlist) === requestedId,
          )
          if (target) {
            setSelectedPlaylistId(target.id)
          } else {
            setSelectedPlaylistId(null)
            setPlaylistError(
              'プレイリストが見つかりませんでした。リンクを確認してください。',
            )
          }
        }
        setPlaylists(storedPlaylists)
      } catch (error) {
        if (!active) return
        setPlaylistError(
          controller.signal.aborted
            ? 'プレイリストの読み込みがタイムアウトしました'
            : error instanceof Error
              ? error.message
              : '共有プレイリストを読み込めませんでした',
        )
      } finally {
        if (active) setIsLoadingPlaylists(false)
        window.clearTimeout(timeout)
      }
    }

    void loadPlaylists()
    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [playlistReload])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const openPlaylist = (playlistId: string) => {
    const playlist = playlists.find((item) => item.id === playlistId)
    if (!playlist) return
    setSelectedPlaylistId(playlistId)
    setPlaylistError(null)
    const url = new URL(window.location.href)
    url.searchParams.set('playlistId', playlistId)
    url.searchParams.delete('share')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    window.scrollTo({ top: 0 })
  }

  const returnToPlaylistList = () => {
    setSelectedPlaylistId(null)
    const url = new URL(window.location.href)
    url.searchParams.delete('playlistId')
    url.searchParams.delete('id')
    url.searchParams.delete('share')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    window.scrollTo({ top: 0 })
  }

  const addSpotifySongs = (playlistId: string, songs: Song[]) => {
    if (songs.length === 0) return
    setPlaylists((current) =>
      current.map((playlist) => {
        if (playlist.id !== playlistId) return playlist
        const existingUris = new Set(
          playlist.songs.flatMap((song) =>
            song.spotifyTrackUri ? [song.spotifyTrackUri] : [],
          ),
        )
        const uniqueSongs = songs.filter(
          (song) =>
            !song.spotifyTrackUri || !existingUris.has(song.spotifyTrackUri),
        )
        return uniqueSongs.length > 0
          ? { ...playlist, songs: [...playlist.songs, ...uniqueSongs] }
          : playlist
      }),
    )
  }

  const replacePlaylistSongs = (playlistId: string, songs: Song[]) => {
    setPlaylists((current) =>
      current.map((playlist) =>
        playlist.id === playlistId ? { ...playlist, songs } : playlist,
      ),
    )
  }

  const refreshPlaylistSongs = async (playlist: Playlist) => {
    const songs = await requestPlaylistItemAction(playlist.id, {
      action: 'refresh',
    })
    replacePlaylistSongs(playlist.id, songs)
    return songs
  }

  const removeSong = async (
    playlistId: string,
    songId: string,
    syncSpotify: boolean,
  ) => {
    const songs = await requestPlaylistItemAction(playlistId, {
      action: 'remove',
      songId,
      syncSpotify,
    })
    replacePlaylistSongs(playlistId, songs)
    showToast('曲をプレイリストから削除しました')
  }

  const moveSong = async (
    playlistId: string,
    index: number,
    direction: 'up' | 'down',
  ) => {
    const playlist = playlists.find((item) => item.id === playlistId)
    const song = playlist?.songs[index]
    if (!playlist || !song) return
    const songs = await requestPlaylistItemAction(playlistId, {
      action: 'move',
      songId: song.id,
      direction,
    })
    replacePlaylistSongs(playlistId, songs)
    showToast(`「${song.title}」の順番をかえました`)
  }

  const selectedPlaylist =
    playlists.find((playlist) => playlist.id === selectedPlaylistId) ?? null
  const publicPlaylists = playlists.filter(
    (playlist) => playlist.isPublic !== false,
  )

  return (
    <div className="bg-dots min-h-dvh overflow-x-clip bg-cream text-ink">
      <div className="mx-auto w-full max-w-2xl px-4 pb-4 pt-4 md:pt-7">
        <SiteHero mode="guest" />
      </div>
      {!selectedPlaylist && !spotifyStatus.loading && !spotifyStatus.connected && (
        <section
          role="alert"
          className="mx-auto mt-2 w-full max-w-2xl px-4"
        >
          <div className="rounded-2xl border-2 border-[#991B1B] bg-[#FEF2F2] p-4 text-sm font-bold text-[#991B1B]">
            <p>ただいま曲の追加を利用できません。時間をおいてもう一度お試しください。</p>
            <button
              type="button"
              onClick={() => setSpotifyStatusRetry((retry) => retry + 1)}
              className="mt-3 rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold text-ink"
            >
              もう一度試す
            </button>
          </div>
        </section>
      )}
      {selectedPlaylist ? (
        <PlaylistView
          playlist={selectedPlaylist}
          guestMode
          spotifyConfigured={spotifyStatus.configured}
          spotifyConnected={spotifyStatus.connected}
          spotifyLoading={spotifyStatus.loading}
          spotifyStatusError={spotifyStatus.error}
          spotifyMissingEnvironmentVariables={[]}
          onRetrySpotifyStatus={() => setSpotifyStatusRetry((retry) => retry + 1)}
          skipSongDeleteConfirm={false}
          defaultSongDeleteExternal={false}
          onChangeSkipSongDeleteConfirm={() => undefined}
          onRemoveSong={(songId, syncSpotify) =>
            removeSong(selectedPlaylist.id, songId, syncSpotify)
          }
          onMoveSong={(index, direction) =>
            moveSong(selectedPlaylist.id, index, direction)
          }
          onRefreshSongs={() => refreshPlaylistSongs(selectedPlaylist)}
          onAddSpotifySongs={(songs) =>
            addSpotifySongs(selectedPlaylist.id, songs)
          }
          onDelete={() => undefined}
          onUpdateThumbnail={() => undefined}
          onUpdateServiceUrls={() => undefined}
          onBack={returnToPlaylistList}
          showToast={showToast}
        />
      ) : (
        <main className="mx-auto w-full max-w-2xl px-4 pb-20 pt-6">
          <section aria-labelledby="guest-playlists" className="mt-7">
            <div className="flex items-center justify-between gap-3">
              <h2 id="guest-playlists" className="text-xl font-extrabold">
                曲を追加するプレイリスト
              </h2>
              <button
                type="button"
                onClick={() => setPlaylistReload((count) => count + 1)}
                disabled={isLoadingPlaylists}
                className="rounded-full border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold disabled:opacity-50"
              >
                更新
              </button>
            </div>

            {isLoadingPlaylists && (
              <p className="mt-3 rounded-2xl border-2 border-dashed border-ink bg-white/70 p-5 text-center text-sm font-bold">
                プレイリストを読み込んでいます…
              </p>
            )}
            {playlistError && (
              <div
                role="alert"
                className="mt-3 rounded-2xl border-2 border-[#991B1B] bg-[#FEF2F2] p-4 text-sm font-bold text-[#991B1B]"
              >
                {playlistError}
              </div>
            )}
            {!isLoadingPlaylists && playlists.length === 0 && !playlistError && (
              <p className="mt-3 rounded-2xl border-2 border-dashed border-ink bg-white/70 p-5 text-center text-sm font-bold">
                曲を追加できるプレイリストがまだありません。
              </p>
            )}

            <ul className="mt-3 flex flex-col gap-3">
              {publicPlaylists.map((playlist, index) => {
                const firstSongImage = playlist.songs.find(
                  (song) => song.spotifyAlbumImageUrl,
                )?.spotifyAlbumImageUrl
                return (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => openPlaylist(playlist.id)}
                      className={`flex w-full items-center gap-3 rounded-3xl border-2 border-ink p-3 text-left shadow-[0_3px_0_#1E293B] ${
                        index % 3 === 0
                          ? 'bg-[#FFF1C2]'
                          : index % 3 === 1
                            ? 'bg-[#FFE2EF]'
                            : 'bg-[#E8E1FF]'
                      }`}
                    >
                      <SafeImage
                        sources={[
                          playlist.customThumbnail,
                          playlist.spotifyThumbnailUrl,
                          firstSongImage,
                        ]}
                        alt=""
                        className="size-16 shrink-0 rounded-2xl object-cover"
                        fallback={
                          <AlbumArt
                            {...playlist.cover}
                            className="size-16 shrink-0 rounded-2xl text-2xl"
                          />
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-extrabold">
                          {playlist.title}
                        </span>
                        <span className="block truncate text-xs font-bold text-ink/65">
                          作成者：{playlist.creator}
                        </span>
                        <span className="block text-xs font-bold text-ink/65">
                          🎵 {playlist.songs.length}曲
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-xl font-extrabold">
                        →
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

          </section>
        </main>
      )}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            className="animate-pop rounded-full border-2 border-ink bg-sun px-6 py-4 text-center text-base font-extrabold shadow-[0_4px_0_#1E293B]"
          >
            {toast.text}
          </div>
        )}
      </div>
    </div>
  )
}
