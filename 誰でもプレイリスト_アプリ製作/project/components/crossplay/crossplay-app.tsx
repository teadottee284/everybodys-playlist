'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CreateView } from './create-view'
import { PlaylistView } from './playlist-view'
import { requestPlaylistItemAction } from './playlist-api'
import { SyncCelebration, type SyncMessage } from './sync-celebration'
import {
  SAMPLE_PLAYLISTS,
  getSpotifyPlaylistId,
  type PlaylistCreateInput,
  type Playlist,
  type ServiceUrls,
  type Song,
} from './data'

const STORAGE_KEY_PLAYLISTS = 'crossplay_playlists_v1'
const STORAGE_KEY_SKIP_SONG_CONFIRM = 'crossplay_skip_song_delete_confirm_v1'
const STORAGE_KEY_DEFAULT_DELETE_EXTERNAL = 'crossplay_default_song_delete_external_v1'

type SpotifyStatus = {
  configured: boolean | null
  connected: boolean
  ownerConnected: boolean
  loading: boolean
  canonicalOrigin: string | null
  missingEnvironmentVariables: string[]
  error: string | null
}

const SPOTIFY_STATUS_TIMEOUT_MS = 8000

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

function mergeStoredPlaylists(current: Playlist[], stored: Playlist[]) {
  const currentById = new Map(current.map((playlist) => [playlist.id, playlist]))
  const storedIds = new Set(stored.map((playlist) => playlist.id))
  const mergedStored = stored.map((playlist) => {
    const localPlaylist = currentById.get(playlist.id)
    if (!localPlaylist) return playlist
    const songKeys = new Set(localPlaylist.songs.map(normalizeSongKey))
    const storedSongsByKey = new Map(
      playlist.songs.map(
        (song): [string, Song] => [normalizeSongKey(song), song],
      ),
    )
    const serverOnlySongs = playlist.songs.filter((song) => {
      const key = normalizeSongKey(song)
      if (songKeys.has(key)) return false
      songKeys.add(key)
      return true
    })
    const mergedLocalSongs = localPlaylist.songs.map((song) => {
      const storedSong = storedSongsByKey.get(normalizeSongKey(song))
      if (!storedSong) return song
      return {
        ...storedSong,
        ...song,
        spotifyTrackId: song.spotifyTrackId ?? storedSong.spotifyTrackId,
        spotifyTrackUri: song.spotifyTrackUri ?? storedSong.spotifyTrackUri,
        spotifyAlbumImageUrl:
          song.spotifyAlbumImageUrl ?? storedSong.spotifyAlbumImageUrl,
      }
    })

    return {
      ...playlist,
      ...localPlaylist,
      songs: [...serverOnlySongs, ...mergedLocalSongs],
      description: playlist.description ?? localPlaylist.description,
      isPublic: playlist.isPublic ?? localPlaylist.isPublic,
      createdAt: playlist.createdAt ?? localPlaylist.createdAt,
      spotifyThumbnailUrl:
        playlist.spotifyThumbnailUrl ?? localPlaylist.spotifyThumbnailUrl,
    }
  })

  return [
    ...mergedStored,
    ...current.filter((playlist) => !storedIds.has(playlist.id)),
  ]
}

function getApiErrorMessage(payload: unknown, fallback: string) {
  return isRecord(payload) && typeof payload.error === 'string'
    ? payload.error
    : fallback
}

function normalizeSongKey(song: Pick<Song, 'title' | 'artist'>) {
  return `${song.title.trim().toLowerCase()}::${song.artist.trim().toLowerCase()}`
}

export function CrossPlayApp() {
  const [playlists, setPlaylists] = useState<Playlist[]>(SAMPLE_PLAYLISTS)
  const [isHydrated, setIsHydrated] = useState(false)
  const [skipSongDeleteConfirm, setSkipSongDeleteConfirm] = useState(false)
  const [defaultSongDeleteExternal, setDefaultSongDeleteExternal] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [sync, setSync] = useState<SyncMessage | null>(null)
  const [spotifyStatus, setSpotifyStatus] = useState<SpotifyStatus>({
    configured: null,
    connected: false,
    ownerConnected: false,
    loading: true,
    canonicalOrigin: null,
    missingEnvironmentVariables: [],
    error: null,
  })
  const [spotifyStatusRetry, setSpotifyStatusRetry] = useState(0)
  const requestedPlaylistImages = useRef<Set<string>>(new Set())

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text })
  }, [])

  const closeSync = useCallback(() => setSync(null), [])

  const retrySpotifyStatus = useCallback(() => {
    setSpotifyStatus((previous) => ({
      ...previous,
      loading: true,
      error: null,
    }))
    setSpotifyStatusRetry((previous) => previous + 1)
  }, [])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = window.setTimeout(
      () => controller.abort(),
      SPOTIFY_STATUS_TIMEOUT_MS,
    )

    const loadSpotifyStatus = async () => {
      try {
        const response = await fetch('/api/spotify/status', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(getApiErrorMessage(payload, 'Spotify接続状態を確認できませんでした'))
        }
        if (
          !isRecord(payload) ||
          typeof payload.configured !== 'boolean' ||
          typeof payload.connected !== 'boolean' ||
          typeof payload.ownerConnected !== 'boolean' ||
          (payload.canonicalOrigin !== null &&
            typeof payload.canonicalOrigin !== 'string') ||
          !Array.isArray(payload.missingEnvironmentVariables) ||
          !payload.missingEnvironmentVariables.every((name) => typeof name === 'string')
        ) {
          throw new Error('Spotify接続状態のレスポンスが正しくありません')
        }
        if (
          payload.canonicalOrigin &&
          payload.canonicalOrigin !== window.location.origin
        ) {
          const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`
          window.location.replace(
            new URL(currentPath, payload.canonicalOrigin).toString(),
          )
          return
        }
        if (active) {
          setSpotifyStatus({
            configured: payload.configured,
            connected: payload.connected,
            ownerConnected: payload.ownerConnected,
            loading: false,
            canonicalOrigin: payload.canonicalOrigin,
            missingEnvironmentVariables: payload.missingEnvironmentVariables,
            error: typeof payload.error === 'string' ? payload.error : null,
          })
        }
      } catch (error) {
        if (!active) return
        const message = controller.signal.aborted
          ? 'Spotify接続状態の取得がタイムアウトしました'
          : error instanceof Error
            ? error.message
            : 'Spotify接続状態を確認できませんでした'
        setSpotifyStatus({
          configured: null,
          connected: false,
          ownerConnected: false,
          loading: false,
          canonicalOrigin: null,
          missingEnvironmentVariables: [],
          error: message,
        })
        showToast(`Spotify: ${message}`)
      } finally {
        window.clearTimeout(timeout)
      }
    }

    void loadSpotifyStatus()

    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [showToast, spotifyStatusRetry])

  useEffect(() => {
    const url = new URL(window.location.href)
    const result = url.searchParams.get('spotify')
    if (!result) return

    if (result === 'connected') {
      showToast('Spotifyサーバー連携が完了しました')
    } else {
      const reason = url.searchParams.get('reason')
      const message =
        reason === 'authorization_denied'
          ? 'Spotify認証がキャンセルされました'
          : reason === 'invalid_state'
            ? 'Spotify認証を確認できませんでした。もう一度接続してください'
            : reason === 'configuration'
              ? 'Spotify環境変数を確認してください'
              : 'Spotify認証に失敗しました。設定とサーバーログを確認してください'
      showToast(message)
    }

    url.searchParams.delete('spotify')
    url.searchParams.delete('reason')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [showToast])

  // 初回マウント時に localStorage とサーバー保存データから復元
  useEffect(() => {
    let active = true
    try {
      const savedPlaylists = window.localStorage.getItem(STORAGE_KEY_PLAYLISTS)
      if (savedPlaylists) {
        const parsed: unknown = JSON.parse(savedPlaylists)
        if (Array.isArray(parsed)) {
          setPlaylists(parsed.filter(isPlaylist))
        }
      }
      const savedSkip = window.localStorage.getItem(STORAGE_KEY_SKIP_SONG_CONFIRM)
      if (savedSkip === 'true') {
        setSkipSongDeleteConfirm(true)
      }
      const savedExternal = window.localStorage.getItem(STORAGE_KEY_DEFAULT_DELETE_EXTERNAL)
      if (savedExternal === 'false') {
        setDefaultSongDeleteExternal(false)
      }
    } catch {
      // localStorage が使えない環境では初期状態のまま動作
    } finally {
      setIsHydrated(true)
    }

    const restoreServerPlaylists = async () => {
      try {
        const response = await fetch('/api/playlists', { cache: 'no-store' })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            getApiErrorMessage(payload, '保存済みプレイリストを読み込めませんでした'),
          )
        }
        if (
          !isRecord(payload) ||
          !Array.isArray(payload.playlists) ||
          !payload.playlists.every(isPlaylist)
        ) {
          throw new Error('保存済みプレイリストのレスポンス形式が正しくありません')
        }
        const storedPlaylists = payload.playlists.filter(isPlaylist)
        if (active && storedPlaylists.length > 0) {
          setPlaylists((current) =>
            mergeStoredPlaylists(current, storedPlaylists),
          )
        }
      } catch (error) {
        if (!active) return
        const message =
          error instanceof Error ? error.message : '保存済みプレイリストを読み込めませんでした'
        showToast(`保存データ: ${message}`)
      }
    }

    void restoreServerPlaylists()
    return () => {
      active = false
    }
  }, [showToast])

  useEffect(() => {
    if (!spotifyStatus.connected) return

    const pending = playlists.flatMap((playlist) => {
      const playlistId = getSpotifyPlaylistId(playlist)
      const attemptKey = playlistId
        ? `${playlistId}:${playlist.songs.length}`
        : null
      if (
        !playlistId ||
        playlist.spotifyThumbnailUrl ||
        !attemptKey ||
        requestedPlaylistImages.current.has(attemptKey)
      ) {
        return []
      }
      requestedPlaylistImages.current.add(attemptKey)
      return [{ playlistId, attemptKey }]
    })
    if (pending.length === 0) return

    const loadMissingImages = async () => {
      let failedRequests = 0
      let lastError = ''
      await Promise.all(
        pending.map(async ({ playlistId }) => {
          try {
            const response = await fetch(
              `/api/spotify/playlist-image?playlistId=${encodeURIComponent(playlistId)}`,
              { cache: 'no-store' },
            )
            const payload: unknown = await response.json()
            if (
              !response.ok ||
              !isRecord(payload) ||
              payload.playlistId !== playlistId ||
              (payload.imageUrl !== null && typeof payload.imageUrl !== 'string')
            ) {
              throw new Error(
                getApiErrorMessage(payload, 'Spotifyプレイリストの画像を取得できませんでした'),
              )
            }
            const imageUrl = payload.imageUrl
            if (typeof imageUrl === 'string') {
              setPlaylists((current) =>
                current.map((playlist) =>
                  getSpotifyPlaylistId(playlist) === playlistId
                    ? {
                        ...playlist,
                        spotifyPlaylistId: playlistId,
                        spotifyThumbnailUrl: imageUrl,
                      }
                    : playlist,
                ),
              )
            }
          } catch (error) {
            failedRequests += 1
            lastError =
              error instanceof Error ? error.message : '画像取得中に不明なエラーが発生しました'
          }
        }),
      )
      if (failedRequests > 0) {
        showToast(
          `Spotify画像を取得できないプレイリストがあります。既定の画像を表示しています。${lastError ? ` ${lastError}` : ''}`,
        )
      }
    }

    void loadMissingImages()
  }, [playlists, showToast, spotifyStatus.connected])

  // プレイリスト変更時に localStorage へ自動保存
  useEffect(() => {
    if (!isHydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(playlists))
    } catch {
      // 容量超過などの場合は無視
    }
  }, [playlists, isHydrated])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const updateSkipSongDeleteConfirm = (skip: boolean) => {
    setSkipSongDeleteConfirm(skip)
    try {
      window.localStorage.setItem(STORAGE_KEY_SKIP_SONG_CONFIRM, String(skip))
    } catch {
      // ignore
    }
  }

  const updateDefaultSongDeleteExternal = (value: boolean) => {
    setDefaultSongDeleteExternal(value)
    try {
      window.localStorage.setItem(STORAGE_KEY_DEFAULT_DELETE_EXTERNAL, String(value))
    } catch {
      // ignore
    }
  }

  const selected = playlists.find((p) => p.id === selectedId) ?? null

  const openPlaylist = (id: string) => {
    setSelectedId(id)
    window.scrollTo({ top: 0 })
  }

  const createPlaylist = async (input: PlaylistCreateInput) => {
    const response = await fetch('/api/spotify/create-playlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    const payload: unknown = await response.json()
    if (!response.ok) {
      throw new Error(
        getApiErrorMessage(payload, 'Spotifyプレイリストの作成に失敗しました'),
      )
    }
    if (!isRecord(payload) || !isPlaylist(payload.playlist)) {
      throw new Error('作成済みプレイリストのレスポンス形式が正しくありません')
    }

    const playlist = payload.playlist
    setPlaylists((current) => [
      playlist,
      ...current.filter((item) => item.id !== playlist.id),
    ])
    setSync({
      id: Date.now(),
      title: `「${playlist.title}」が できました`,
      detail: playlist.isPublic
        ? 'Spotifyに公開プレイリストとして保存しました'
        : 'Spotifyに非公開プレイリストとして保存しました',
    })
    openPlaylist(playlist.id)
    showToast('Spotifyプレイリストを作成して保存しました')
  }

  const preparePlaylistShare = async (playlist: Playlist) => {
    const response = await fetch('/api/playlists/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlist }),
    })
    const payload: unknown = await response.json()
    if (!response.ok) {
      throw new Error(
        getApiErrorMessage(payload, '共有リンクを作成できませんでした'),
      )
    }
    if (!isRecord(payload) || typeof payload.shareUrl !== 'string') {
      throw new Error('共有リンクのレスポンス形式が正しくありません')
    }
    return payload.shareUrl
  }

  const deletePlaylist = async (
    playlistId: string,
    deleteExternalServices: boolean,
  ) => {
    const target = playlists.find((p) => p.id === playlistId)
    if (!target) return

    try {
      const response = await fetch('/api/playlists', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: playlistId }),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(payload, '保存済みプレイリストを削除できませんでした'),
        )
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '保存済みプレイリストを削除できませんでした'
      showToast(`削除できませんでした: ${message}`)
      return
    }

    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId))
    if (selectedId === playlistId) {
      setSelectedId(null)
      window.scrollTo({ top: 0 })
    }

    showToast(
      deleteExternalServices
        ? `「${target.title}」を3つのサービスから削除しました`
          : `「${target.title}」を一覧から削除しました`,
    )
  }

  const updateThumbnail = (playlistId: string, customThumbnail: string | undefined) => {
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? { ...p, customThumbnail } : p)))
    showToast(customThumbnail ? 'サムネイルの写真を変更しました' : '1曲目のアートワークに戻しました')
  }

  const updateServiceUrls = (playlistId: string, serviceUrls: ServiceUrls | undefined) => {
    setPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p
        const sameSpotifyUrl =
          (p.serviceUrls?.spotify ?? '') === (serviceUrls?.spotify ?? '')
        return {
          ...p,
          serviceUrls,
          spotifyPlaylistId: sameSpotifyUrl ? p.spotifyPlaylistId : undefined,
        }
      }),
    )
  }

  const removeSong = async (
    playlistId: string,
    songId: string,
    deleteExternalServices: boolean,
  ) => {
    const targetPlaylist = playlists.find((p) => p.id === playlistId)
    const targetSong = targetPlaylist?.songs.find((s) => s.id === songId)
    if (!targetPlaylist || !targetSong) return

    updateDefaultSongDeleteExternal(deleteExternalServices)

    if (deleteExternalServices && targetSong.spotifyTrackUri) {
      if (!getSpotifyPlaylistId(targetPlaylist)) {
        throw new Error('Spotifyプレイリストが登録されていないため、この曲を同期削除できません')
      }
      const songs = await requestPlaylistItemAction(targetPlaylist.id, {
        action: 'remove',
        songId,
        syncSpotify: true,
      })
      setPlaylists((prev) =>
        prev.map((playlist) =>
          playlist.id === playlistId ? { ...playlist, songs } : playlist,
        ),
      )
      showToast(`「${targetSong.title}」を Spotifyから けしました`)
      return
    }

    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              songs: p.songs.filter((s) => s.id !== songId),
            }
          : p,
      ),
    )

    if (targetSong) {
      showToast(
        deleteExternalServices
          ? `「${targetSong.title}」を この プレイリストから けしました（Spotifyの曲情報がありません）`
          : `「${targetSong.title}」を この プレイリストから けしました`,
      )
    }
  }

  const moveSong = async (
    playlistId: string,
    index: number,
    direction: 'up' | 'down',
  ) => {
    const targetPlaylist = playlists.find((playlist) => playlist.id === playlistId)
    const targetSong = targetPlaylist?.songs[index]
    if (!targetPlaylist || !targetSong) return

    if (targetSong.spotifyTrackUri) {
      if (!getSpotifyPlaylistId(targetPlaylist)) {
        throw new Error('Spotifyプレイリストが登録されていないため、曲順を同期できません')
      }
      const songs = await requestPlaylistItemAction(targetPlaylist.id, {
        action: 'move',
        songId: targetSong.id,
        direction,
      })
      setPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === playlistId ? { ...playlist, songs } : playlist,
        ),
      )
      showToast(`「${targetSong.title}」の順番を かえました`)
      return
    }

    setPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p
        const targetIndex = direction === 'up' ? index - 1 : index + 1
        if (targetIndex < 0 || targetIndex >= p.songs.length) return p

        const nextSongs = [...p.songs]
        const [moved] = nextSongs.splice(index, 1)
        nextSongs.splice(targetIndex, 0, moved)
        return { ...p, songs: nextSongs }
      }),
    )
  }

  const addSpotifySongs = (playlistId: string, songs: Song[]) => {
    const targetPlaylist = playlists.find((playlist) => playlist.id === playlistId)
    if (!targetPlaylist || songs.length === 0) return

    const existingUris = new Set(
      targetPlaylist.songs.flatMap((song) =>
        song.spotifyTrackUri ? [song.spotifyTrackUri] : [],
      ),
    )
    const existingKeys = new Set(targetPlaylist.songs.map(normalizeSongKey))
    const uniqueSongs = songs.filter((song) => {
      const key = normalizeSongKey(song)
      if (
        (song.spotifyTrackUri && existingUris.has(song.spotifyTrackUri)) ||
        existingKeys.has(key)
      ) {
        return false
      }
      if (song.spotifyTrackUri) existingUris.add(song.spotifyTrackUri)
      existingKeys.add(key)
      return true
    })
    if (uniqueSongs.length === 0) return

    setPlaylists((current) =>
      current.map((playlist) =>
        playlist.id === playlistId
          ? { ...playlist, songs: [...playlist.songs, ...uniqueSongs] }
          : playlist,
      ),
    )
    setSync({
      id: Date.now(),
      title: `${uniqueSongs.length}曲をプレイリストに追加しました`,
      detail: 'Spotifyへの追加と、追加者名の保存が完了しました',
    })
  }

  const refreshPlaylistSongs = async (playlist: Playlist) => {
    const songs = await requestPlaylistItemAction(playlist.id, {
      action: 'refresh',
    })
    setPlaylists((current) =>
      current.map((item) =>
        item.id === playlist.id ? { ...item, songs } : item,
      ),
    )
    return songs
  }

  return (
    <div className="bg-dots min-h-dvh overflow-x-clip bg-cream text-ink">
      {selected ? (
        <PlaylistView
          playlist={selected}
          spotifyConfigured={spotifyStatus.configured}
          spotifyConnected={spotifyStatus.connected}
          spotifyLoading={spotifyStatus.loading}
          spotifyStatusError={spotifyStatus.error}
          spotifyMissingEnvironmentVariables={spotifyStatus.missingEnvironmentVariables}
          onRetrySpotifyStatus={retrySpotifyStatus}
          skipSongDeleteConfirm={skipSongDeleteConfirm}
          defaultSongDeleteExternal={defaultSongDeleteExternal}
          onChangeSkipSongDeleteConfirm={updateSkipSongDeleteConfirm}
          onRemoveSong={(songId, deleteExternal) =>
            removeSong(selected.id, songId, deleteExternal)
          }
          onMoveSong={(index, direction) => moveSong(selected.id, index, direction)}
          onRefreshSongs={() => refreshPlaylistSongs(selected)}
          onAddSpotifySongs={(songs) => addSpotifySongs(selected.id, songs)}
          onDelete={(deleteExternal) => deletePlaylist(selected.id, deleteExternal)}
          onUpdateThumbnail={(thumbnailUrl) => updateThumbnail(selected.id, thumbnailUrl)}
          onUpdateServiceUrls={(serviceUrls) => updateServiceUrls(selected.id, serviceUrls)}
          onPrepareShare={() => preparePlaylistShare(selected)}
          onBack={() => {
            setSelectedId(null)
            window.scrollTo({ top: 0 })
          }}
          showToast={showToast}
        />
      ) : (
        <CreateView
          playlists={playlists}
          spotifyConfigured={spotifyStatus.configured}
          spotifyConnected={spotifyStatus.ownerConnected}
          spotifyLoading={spotifyStatus.loading}
          spotifyStatusError={spotifyStatus.error}
          spotifyMissingEnvironmentVariables={spotifyStatus.missingEnvironmentVariables}
          onRetrySpotifyStatus={retrySpotifyStatus}
          onCreate={createPlaylist}
          onOpen={openPlaylist}
        />
      )}

      {sync && <SyncCelebration key={sync.id} message={sync} onClose={closeSync} />}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        {toast && (
          <div
            key={toast.id}
            className="animate-pop rounded-full border-2 border-ink bg-sun px-6 py-4 text-center text-base font-extrabold shadow-[0_4px_0_#1E293B] md:text-lg"
          >
            {toast.text}
          </div>
        )}
      </div>
    </div>
  )
}