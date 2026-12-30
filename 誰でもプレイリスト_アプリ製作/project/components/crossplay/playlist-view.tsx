'use client'

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ImagePlus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  getServiceUrlInputs,
  getSpotifyPlaylistId,
  normalizeServiceUrls,
  COVER_PALETTE,
  PRESET_THUMBNAILS,
  SERVICES,
  type Playlist,
  type ServiceUrlInputs,
  type ServiceUrls,
  type Song,
} from './data'
import { AlbumArt, Sticker, TactileButton, tactile } from './primitives'
import { ServiceLogo } from './service-logo'
import { SongCard } from './song-card'
import { ShareModal } from './share-modal'
import { PlaylistRequestsModal } from './playlist-requests-modal'
import { ServiceUrlFields } from './service-url-fields'
import { SafeImage } from './safe-image'

type Props = {
  playlist: Playlist
  guestMode?: boolean
  spotifyConfigured: boolean | null
  spotifyConnected: boolean
  spotifyLoading: boolean
  spotifyStatusError: string | null
  spotifyMissingEnvironmentVariables: string[]
  onRetrySpotifyStatus: () => void
  skipSongDeleteConfirm: boolean
  defaultSongDeleteExternal: boolean
  onChangeSkipSongDeleteConfirm: (skip: boolean) => void
  onRemoveSong: (
    songId: string,
    deleteExternalServices: boolean,
  ) => void | Promise<void>
  onMoveSong: (
    index: number,
    direction: 'up' | 'down',
  ) => void | Promise<void>
  onRefreshSongs: () => Promise<Song[]>
  onAddSpotifySongs: (songs: Song[]) => void
  onDelete: (deleteExternalServices: boolean) => void
  onUpdateThumbnail: (thumbnailUrl: string | undefined) => void
  onUpdateServiceUrls: (serviceUrls: ServiceUrls | undefined) => void
  onPrepareShare?: () => Promise<string>
  onBack: () => void
  showToast: (text: string) => void
}

type SpotifySearchTrack = {
  id: string
  uri: string
  name: string
  artists: string[]
  albumImage?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getApiErrorMessage(payload: unknown, fallback: string) {
  return isRecord(payload) && typeof payload.error === 'string'
    ? payload.error
    : fallback
}

function isSpotifySearchTrack(value: unknown): value is SpotifySearchTrack {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.uri === 'string' &&
    typeof value.name === 'string' &&
    Array.isArray(value.artists) &&
    value.artists.every((artist) => typeof artist === 'string') &&
    (value.albumImage === undefined || typeof value.albumImage === 'string')
  )
}

export function PlaylistView({
  playlist,
  guestMode = false,
  spotifyConfigured,
  spotifyConnected,
  spotifyLoading,
  spotifyStatusError,
  spotifyMissingEnvironmentVariables,
  onRetrySpotifyStatus,
  skipSongDeleteConfirm,
  defaultSongDeleteExternal,
  onChangeSkipSongDeleteConfirm,
  onRemoveSong,
  onMoveSong,
  onRefreshSongs,
  onAddSpotifySongs,
  onDelete,
  onUpdateThumbnail,
  onUpdateServiceUrls,
  onPrepareShare,
  onBack,
  showToast,
}: Props) {
  const [shareOpen, setShareOpen] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [isPreparingShare, setIsPreparingShare] = useState(false)
  const [requestManagerOpen, setRequestManagerOpen] = useState(false)
  const [requestsCount, setRequestsCount] = useState<number | null>(null)
  const [requestPageUrl, setRequestPageUrl] = useState('')
  const [isPreparingRequestPage, setIsPreparingRequestPage] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteExternal, setDeleteExternal] = useState(true)
  const [removingSong, setRemovingSong] = useState<Song | null>(null)
  const [deleteSongExternal, setDeleteSongExternal] = useState(defaultSongDeleteExternal)
  const [dontShowAgain, setDontShowAgain] = useState(false)
  const [thumbOpen, setThumbOpen] = useState(false)
  const [serviceUrlValues, setServiceUrlValues] = useState<ServiceUrlInputs>(() =>
    getServiceUrlInputs(playlist.serviceUrls),
  )
  const [serviceUrlError, setServiceUrlError] = useState(false)
  const [spotifyQuery, setSpotifyQuery] = useState('')
  const [spotifyTracks, setSpotifyTracks] = useState<SpotifySearchTrack[]>([])
  const [spotifyResultsCollapsed, setSpotifyResultsCollapsed] = useState(false)
  const [spotifyAddFlow, setSpotifyAddFlow] = useState<'search' | 'playlist' | null>(null)
  const [queuedSpotifyTracks, setQueuedSpotifyTracks] = useState<SpotifySearchTrack[]>([])
  const [spotifyContributor, setSpotifyContributor] = useState('')
  const [playlistImportInput, setPlaylistImportInput] = useState('')
  const [importedSpotifyTracks, setImportedSpotifyTracks] = useState<SpotifySearchTrack[]>([])
  const [importedSpotifyPlaylistId, setImportedSpotifyPlaylistId] = useState<string | null>(null)
  const [selectedImportUris, setSelectedImportUris] = useState<Set<string>>(new Set())
  const [spotifySearchError, setSpotifySearchError] = useState<string | null>(null)
  const [spotifyImportError, setSpotifyImportError] = useState<string | null>(null)
  const [isSearchingSpotify, setIsSearchingSpotify] = useState(false)
  const [isImportingSpotifyPlaylist, setIsImportingSpotifyPlaylist] = useState(false)
  const [isAddingSpotifyTracks, setIsAddingSpotifyTracks] = useState(false)
  const [isRefreshingSongs, setIsRefreshingSongs] = useState(false)
  const [songActionPending, setSongActionPending] = useState(false)
  const [refreshFeedback, setRefreshFeedback] = useState<{
    error: boolean
    text: string
  } | null>(null)

  const { title, creator, songs, cover, customThumbnail } = playlist
  const activeArt = songs[0]?.art ?? cover
  const spotifyPlaylistId = getSpotifyPlaylistId(playlist)
  const firstSongImage = songs.find((song) => song.spotifyAlbumImageUrl)
    ?.spotifyAlbumImageUrl
  const createdAtDate = playlist.createdAt ? new Date(playlist.createdAt) : null
  const createdAtLabel =
    createdAtDate && !Number.isNaN(createdAtDate.getTime())
      ? createdAtDate.toLocaleDateString('ja-JP')
      : null
  useEffect(() => {
    setServiceUrlValues(getServiceUrlInputs(playlist.serviceUrls))
  }, [playlist.serviceUrls])

  useEffect(() => {
    setRequestsCount(null)
  }, [playlist.id])

  const handleServiceUrlSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const serviceUrls = normalizeServiceUrls(serviceUrlValues)
    if (serviceUrls === null) {
      setServiceUrlError(true)
      return
    }

    setServiceUrlError(false)
    onUpdateServiceUrls(serviceUrls)
    showToast('サービスのプレイリストURLを保存しました')
  }

  const handleSpotifySearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = spotifyQuery.trim()
    if (!query) {
      setSpotifySearchError('曲名またはアーティスト名を入力してください')
      return
    }

    setIsSearchingSpotify(true)
    setSpotifySearchError(null)
    setSpotifyTracks([])
    setSpotifyResultsCollapsed(false)
    let visitorSafeError: string | null = null
    try {
      const response = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`, {
        cache: 'no-store',
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        const message = getApiErrorMessage(payload, 'Spotifyの曲検索に失敗しました')
        if (response.status === 400 || response.status === 404) {
          visitorSafeError = message
        }
        throw new Error(
          message,
        )
      }
      if (!isRecord(payload) || !Array.isArray(payload.tracks)) {
        throw new Error('Spotify検索結果の形式が正しくありません')
      }
      setSpotifyTracks(payload.tracks.filter(isSpotifySearchTrack))
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Spotifyの曲検索に失敗しました'
      setSpotifySearchError(
        guestMode && !visitorSafeError
          ? 'ただいま検索できません。時間をおいてもう一度お試しください。'
          : visitorSafeError ?? message,
      )
    } finally {
      setIsSearchingSpotify(false)
    }
  }

  const addSpotifyTracksToQueue = (tracks: SpotifySearchTrack[]) => {
    const queuedUris = new Set(queuedSpotifyTracks.map((track) => track.uri))
    const newTracks = tracks.filter((track) => !queuedUris.has(track.uri))
    if (newTracks.length > 0) {
      setQueuedSpotifyTracks((current) => [...current, ...newTracks])
    }
    if (newTracks.length < tracks.length) {
      showToast(`⚠️ ${tracks.length - newTracks.length}曲はすでに追加待ちです`)
    } else if (newTracks.length > 0) {
      showToast(`${newTracks.length}曲を追加待ちに追加しました`)
    }
  }

  const handleSpotifyPlaylistImport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = playlistImportInput.trim()
    if (!input) {
      setSpotifyImportError('SpotifyプレイリストのURLまたはIDを入力してください')
      return
    }

    setIsImportingSpotifyPlaylist(true)
    setSpotifyImportError(null)
    setImportedSpotifyTracks([])
    setImportedSpotifyPlaylistId(null)
    setSelectedImportUris(new Set())
    try {
      const response = await fetch(
        `/api/spotify/import-playlist?playlist=${encodeURIComponent(input)}`,
        { cache: 'no-store' },
      )
      const payload: unknown = await response.json()
      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(payload, 'Spotifyプレイリストを読み込めませんでした'),
        )
      }
      if (
        !isRecord(payload) ||
        typeof payload.sourcePlaylistId !== 'string' ||
        !Array.isArray(payload.tracks)
      ) {
        throw new Error('Spotifyプレイリストの読み込み結果が正しくありません')
      }

      const tracks = Array.from(
        new Map(
          payload.tracks
            .filter(isSpotifySearchTrack)
            .map((track): [string, SpotifySearchTrack] => [track.uri, track]),
        ).values(),
      )
      setImportedSpotifyTracks(tracks)
      setImportedSpotifyPlaylistId(payload.sourcePlaylistId)
      if (tracks.length === 0) {
        setSpotifyImportError('このプレイリストに読み込める曲がありません')
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Spotifyプレイリストを読み込めませんでした'
      setSpotifyImportError(message)
    } finally {
      setIsImportingSpotifyPlaylist(false)
    }
  }

  const handleQueueImportedTracks = (tracks: SpotifySearchTrack[]) => {
    if (tracks.length === 0) {
      showToast('追加待ちに入れる曲を選択してください')
      return
    }
    addSpotifyTracksToQueue(tracks)
    setSelectedImportUris(new Set())
  }

  const handleAddSpotifyTracks = async () => {
    if (!spotifyPlaylistId) {
      showToast(
        guestMode
          ? 'このプレイリストでは曲を追加できません。'
          : 'Spotifyプレイリストが登録されていません',
      )
      return
    }
    if (queuedSpotifyTracks.length === 0) {
      showToast('追加待ち一覧に曲を追加してください')
      return
    }

    const submittedTracks = [...queuedSpotifyTracks]
    setIsAddingSpotifyTracks(true)
    try {
      const response = await fetch('/api/spotify/add-tracks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playlistId: spotifyPlaylistId,
          trackUris: submittedTracks.map((track) => track.uri),
          tracks: submittedTracks.map(({ id, uri, name, artists, albumImage }) => ({
            id,
            uri,
            name,
            artists,
            albumImage,
          })),
          addedBy: spotifyContributor.trim() || '匿名',
        }),
      })
      const payload: unknown = await response.json()
      if (
        response.ok &&
        (!isRecord(payload) ||
          !Array.isArray(payload.addedTrackUris) ||
          !Array.isArray(payload.duplicateTrackUris))
      ) {
        throw new Error('Spotifyへの追加結果の形式が正しくありません')
      }

      const addedUris = isRecord(payload) && Array.isArray(payload.addedTrackUris)
        ? payload.addedTrackUris.filter((uri): uri is string => typeof uri === 'string')
        : []
      const duplicateUris = isRecord(payload) && Array.isArray(payload.duplicateTrackUris)
        ? payload.duplicateTrackUris.filter((uri): uri is string => typeof uri === 'string')
        : []
      const submittedUriSet = new Set(submittedTracks.map((track) => track.uri))
      const addedTrackSet = new Set(addedUris.filter((uri) => submittedUriSet.has(uri)))
      const handledTrackSet = new Set([
        ...addedTrackSet,
        ...duplicateUris.filter((uri) => submittedUriSet.has(uri)),
      ])
      const addedTracks = submittedTracks.filter((track) => addedTrackSet.has(track.uri))
      if (addedTracks.length > 0) {
        const addedBy = spotifyContributor.trim() || '匿名'
        onAddSpotifySongs(
          addedTracks.map((track, index) => ({
            id: `spotify-${track.id}`,
            spotifyTrackId: track.id,
            spotifyTrackUri: track.uri,
            ...(track.albumImage
              ? { spotifyAlbumImageUrl: track.albumImage }
              : {}),
            title: track.name,
            artist: track.artists.join(', ') || '不明なアーティスト',
            addedBy,
            art: COVER_PALETTE[(songs.length + index) % COVER_PALETTE.length],
          })),
        )
      }
      setQueuedSpotifyTracks((current) =>
        current.filter((track) => !handledTrackSet.has(track.uri)),
      )

      if (!response.ok) {
        const message = getApiErrorMessage(payload, 'Spotifyへの曲追加に失敗しました')
        const partialMessage =
          addedTracks.length > 0 ? `（${addedTracks.length}曲は追加済みです）` : ''
        showToast(
          guestMode
            ? `曲を追加できませんでした${partialMessage}。時間をおいてもう一度お試しください。`
            : `Spotifyへの追加に失敗しました${partialMessage}: ${message}`,
        )
      } else if (addedTracks.length === 0 && duplicateUris.length > 0) {
        showToast(`⚠️ すべて重複していたため追加しませんでした（${duplicateUris.length}曲）`)
      } else {
        const duplicateMessage =
          duplicateUris.length > 0 ? `（重複${duplicateUris.length}曲はスキップ）` : ''
        showToast(
          guestMode
            ? `${addedTracks.length}曲を追加しました${duplicateMessage}`
            : `${addedTracks.length}曲をSpotifyに追加しました${duplicateMessage}`,
        )
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Spotifyへの曲追加に失敗しました'
      showToast(
        guestMode
          ? '曲を追加できませんでした。時間をおいてもう一度お試しください。'
          : `Spotify: ${message}`,
      )
    } finally {
      setIsAddingSpotifyTracks(false)
    }
  }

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

  const handlePrepareShare = async () => {
    if (!onPrepareShare || isPreparingShare) return
    setIsPreparingShare(true)
    try {
      const url = await onPrepareShare()
      setShareUrl(url)
      setShareOpen(true)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '共有リンクを作成できませんでした'
      showToast(`共有リンクを作成できませんでした: ${message}`)
    } finally {
      setIsPreparingShare(false)
    }
  }

  const handleOpenRequestManager = async () => {
    if (!onPrepareShare || isPreparingRequestPage) return
    setIsPreparingRequestPage(true)
    try {
      const url = new URL(await onPrepareShare())
      url.pathname = '/guest/request'
      url.searchParams.delete('playlistId')
      url.searchParams.delete('id')
      setRequestPageUrl(url.toString())
      setRequestManagerOpen(true)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'リクエストページを準備できませんでした'
      showToast(`リクエストページを準備できませんでした: ${message}`)
    } finally {
      setIsPreparingRequestPage(false)
    }
  }

  const handleClickRemoveSong = (song: Song) => {
    if (!guestMode && skipSongDeleteConfirm) {
      void runSongAction(() =>
        onRemoveSong(song.id, defaultSongDeleteExternal),
      )
      return
    }
    setDeleteSongExternal(defaultSongDeleteExternal)
    setDontShowAgain(false)
    setRemovingSong(song)
  }

  const runSongAction = async (action: () => void | Promise<void>) => {
    if (songActionPending) return
    setSongActionPending(true)
    try {
      await action()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'プレイリストを更新できませんでした'
      showToast(`操作に失敗しました: ${message}`)
    } finally {
      setSongActionPending(false)
    }
  }

  const handleRefreshSongs = async () => {
    if (isRefreshingSongs || songActionPending) return
    setIsRefreshingSongs(true)
    setRefreshFeedback(null)
    try {
      const refreshedSongs = await onRefreshSongs()
      const text = guestMode
        ? `リストを更新しました（${refreshedSongs.length}曲）`
        : `Spotifyのリストを更新しました（${refreshedSongs.length}曲）`
      setRefreshFeedback({ error: false, text })
      showToast(text)
    } catch (error) {
      const message = guestMode
        ? 'リストを更新できませんでした。時間をおいてもう一度お試しください。'
        : error instanceof Error
          ? error.message
          : 'Spotifyのリストを更新できませんでした'
      setRefreshFeedback({ error: true, text: message })
      showToast(
        guestMode ? message : `リストを更新できませんでした: ${message}`,
      )
    } finally {
      setIsRefreshingSongs(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className={cn(tactile, 'inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-white px-3 py-3 text-center text-sm font-extrabold leading-snug sm:flex-none sm:px-4 sm:text-base md:h-14 md:px-5 md:text-lg')}
        >
          <ArrowLeft className="size-5 md:size-6" strokeWidth={3} aria-hidden="true" />
          {guestMode ? '曲を追加するプレイリストを選択' : '一覧に戻る'}
        </button>

        {!guestMode && (
          <button
            type="button"
            onClick={() => {
              setDeleteExternal(true)
              setDeleteOpen(true)
            }}
            className={cn(
              tactile,
              'inline-flex h-12 shrink-0 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 text-sm font-extrabold text-[#991B1B] md:h-14 md:px-5 md:text-base',
            )}
          >
            <Trash2 className="size-4 md:size-5" aria-hidden="true" />
            削除
          </button>
        )}
      </div>

      <header className="mt-5 flex flex-col gap-4 rounded-3xl border-2 border-ink bg-white p-4 shadow-[0_6px_0_#1E293B] sm:p-5 md:flex-row md:items-start">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <SafeImage
            sources={[customThumbnail, playlist.spotifyThumbnailUrl, firstSongImage]}
            alt={`${title}のサムネイル`}
            className="size-20 shrink-0 rounded-full border-2 border-ink object-cover sm:size-24"
            fallback={
              <AlbumArt
                {...activeArt}
                className="size-20 shrink-0 rounded-full text-3xl sm:size-24"
              />
            }
          />

          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-extrabold leading-tight text-balance [overflow-wrap:anywhere] md:text-3xl">{title}</h1>
            <p className="mt-1 break-words text-base font-bold text-ink/70 [overflow-wrap:anywhere]">作成者：{creator}</p>
            {playlist.description && (
              <p className="mt-1 break-words text-sm font-medium text-ink/70 [overflow-wrap:anywhere]">{playlist.description}</p>
            )}
            {createdAtLabel && (
              <p className="mt-1 text-sm font-bold text-ink/70">作成日：{createdAtLabel}</p>
            )}
            {typeof playlist.isPublic === 'boolean' && (
              <p className="mt-1 text-sm font-bold text-ink/70">
                公開設定：{playlist.isPublic ? '公開' : '非公開'}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Sticker className="text-xs">🎵 {songs.length}曲</Sticker>
              {!guestMode && (
                <button
                  type="button"
                  onClick={() => setThumbOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-[#FFF1C2] px-3 py-1 text-xs font-extrabold text-[#13204A] hover:bg-[#FFE2EF]"
                >
                  <ImagePlus className="size-3.5" aria-hidden="true" />
                  写真を選択
                </button>
              )}
            </div>
          </div>
        </div>
        {!guestMode && (
          <div className="flex w-full min-w-0 flex-col gap-2 md:w-52 md:shrink-0">
            <TactileButton
              tone="sun"
              disabled={isPreparingShare}
              onClick={handlePrepareShare}
              className="h-auto min-h-14 w-full whitespace-normal px-3 py-3 text-center text-sm leading-snug md:text-base"
            >
              {isPreparingShare ? '共有リンクを準備中…' : '🔗 友達に送る'}
            </TactileButton>
          </div>
        )}
      </header>

      {!guestMode && (
        <section
          aria-labelledby="playlist-requests-section"
          className="mt-5 rounded-3xl border-2 border-ink bg-[#F0E9FF] p-4 shadow-[0_4px_0_#1E293B] sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="playlist-requests-section" className="text-lg font-extrabold md:text-xl">
                  📥 追加リクエスト
                </h2>
                {requestsCount !== null && (
                  <Sticker className="text-xs">未確認のリクエスト {requestsCount}件</Sticker>
                )}
              </div>
              <p className="mt-1 break-words text-sm font-bold text-ink/70 [overflow-wrap:anywhere]">
                参加者から届いたURL・追加者名・送信日時をここで確認できます。
              </p>
            </div>
            <TactileButton
              disabled={isPreparingRequestPage}
              onClick={handleOpenRequestManager}
              className="h-auto min-h-12 w-full whitespace-normal px-4 py-3 text-center text-sm leading-snug sm:w-auto sm:shrink-0"
            >
              {isPreparingRequestPage
                ? '準備中…'
                : '📋 リクエスト一覧・募集URLを管理'}
            </TactileButton>
          </div>
        </section>
      )}

      <main>
        <section aria-labelledby="open-apps" className="mt-8">
          <h2 id="open-apps" className="text-xl font-extrabold md:text-2xl">
            🎧 みんなのプレイリストを開く
          </h2>
          <p className="mt-1 text-sm font-bold text-ink/70 md:text-base">
            使いたいアプリを選んでください。基本的にはSpotifyのみ対応しています。
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {SERVICES.map((s) => {
              const serviceUrl = playlist.serviceUrls?.[s.id]
              const className = cn(
                tactile,
                'flex min-h-32 flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center text-ink',
                s.id === 'spotify'
                  ? 'bg-[#DCFCE7]'
                  : s.id === 'apple'
                    ? 'bg-[#FFE2EF]'
                    : 'bg-[#FFF1C2]',
              )

              return (
                serviceUrl ? (
                  <a
                    key={s.id}
                    href={serviceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={className}
                  >
                    <ServiceLogo id={s.id} inverted />
                    <span className="text-xs font-extrabold leading-snug sm:text-sm md:text-base">
                      {s.name}で開く
                    </span>
                  </a>
                ) : (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => showToast('このサブスクには未登録')}
                    className={className}
                  >
                    <ServiceLogo id={s.id} inverted />
                    <span className="text-xs font-extrabold leading-snug sm:text-sm md:text-base">
                      {s.name}で開く
                    </span>
                  </button>
                )
              )
            })}
          </div>
        </section>

        {!guestMode && (
          <section aria-labelledby="service-url-settings" className="mt-8">
          <form
            onSubmit={handleServiceUrlSubmit}
            noValidate
            className="rounded-3xl border-2 border-ink bg-white p-5 shadow-[0_4px_0_#1E293B] md:p-6"
          >
            <h2 id="service-url-settings" className="text-xl font-extrabold md:text-2xl">
              🔗 サービスのプレイリストURLを登録・変更
            </h2>
            <p className="mt-1 text-sm font-bold text-ink/70">
              URLが未登録のサービスは「未登録」と表示されます。
            </p>
            <div className="mt-4">
              <ServiceUrlFields
                values={serviceUrlValues}
                onChange={(serviceId, value) => {
                  setServiceUrlValues((previous) => ({ ...previous, [serviceId]: value }))
                  setServiceUrlError(false)
                }}
              />
            </div>
            {serviceUrlError && (
              <p role="alert" className="mt-3 text-sm font-extrabold text-[#991B1B]">
                ⚠️ http://またはhttps://で始まる有効なURLを入力してください
              </p>
            )}
            <TactileButton type="submit" className="mt-4 w-full justify-center">
              URLを保存
            </TactileButton>
          </form>
          </section>
        )}

        <section aria-labelledby="spotify-track-search" className="mt-8">
          <div className="rounded-3xl border-2 border-ink bg-white p-5 shadow-[0_4px_0_#1E293B] md:p-6">
            <h2 id="spotify-track-search" className="text-xl font-extrabold md:text-2xl">
              🎵 プレイリストに曲を追加
            </h2>
            {!spotifyConnected ? guestMode ? (
              <div className="mt-3 rounded-2xl border-2 border-[#991B1B] bg-[#FEF2F2] p-4">
                <p className="text-sm font-extrabold text-[#991B1B]">
                  {spotifyLoading ? '曲を追加する準備をしています...' : 'ただいま曲の追加を利用できません。時間をおいてもう一度お試しください。'}
                </p>
                {!spotifyLoading && (
                  <button
                    type="button"
                    onClick={onRetrySpotifyStatus}
                    className="mt-3 rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold"
                  >
                    もう一度試す
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-3">
                {spotifyConfigured === true ? (
                  <a
                    href="/api/spotify/auth"
                    className="inline-flex rounded-full border-2 border-ink bg-[#1DB954] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#1E293B]"
                  >
                    Spotifyを接続
                  </a>
                ) : spotifyLoading ? (
                  <p className="text-sm font-bold text-ink/70">
                    Spotify接続状態を確認しています…
                  </p>
                ) : spotifyStatusError ? (
                  <div className="flex flex-col items-start gap-2">
                    <p role="alert" className="text-sm font-bold text-[#991B1B]">
                      Spotify接続状態を取得できませんでした：{spotifyStatusError}
                    </p>
                    <button
                      type="button"
                      onClick={onRetrySpotifyStatus}
                      className="rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold"
                    >
                      もう一度確認
                    </button>
                  </div>
                ) : (
                  <p className="text-sm font-bold text-ink/70">
                    Spotify連携に必要な環境変数が未設定です：
                    {spotifyMissingEnvironmentVariables.join(', ') || '設定値を確認してください'}
                  </p>
                )}
              </div>
            ) : !spotifyPlaylistId ? (
              <p className="mt-2 text-sm font-bold text-ink/70">
                {guestMode ? 'このプレイリストでは曲を追加できません。リンクを共有した人に確認してください。' : 'Spotifyプレイリストが登録されていません。プレイリストをSpotifyで作成するか、SpotifyのプレイリストURLを登録してください。'}
              </p>
            ) : (
              <>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <TactileButton
                    size="lg"
                    className="h-auto min-h-20 w-full flex-col gap-0.5 py-3 text-balance"
                    aria-pressed={spotifyAddFlow === 'search'}
                    onClick={() => setSpotifyAddFlow('search')}
                  >
                    <span>➕ 1曲ずつ探して追加</span>
                    <span className="text-xs font-bold opacity-90 md:text-sm">
                      曲名・アーティスト名・Spotify曲URLから検索
                    </span>
                  </TactileButton>
                  {!guestMode && (
                    <TactileButton
                      tone="sun"
                      size="lg"
                      className="h-auto min-h-20 w-full flex-col gap-0.5 py-3 text-balance"
                      aria-pressed={spotifyAddFlow === 'playlist'}
                      onClick={() => setSpotifyAddFlow('playlist')}
                    >
                      <span>📚 プレイリストごとまとめて追加</span>
                      <span className="text-xs font-bold opacity-85 md:text-sm">
                        SpotifyのURLまたはIDから読み込む
                      </span>
                    </TactileButton>
                  )}
                </div>

                {spotifyAddFlow === null ? (
                  <p className="mt-3 text-sm font-bold text-ink/65">
                    追加待ち：{queuedSpotifyTracks.length}曲。
                    {guestMode
                      ? '追加する曲を検索してください。'
                      : '追加方法を選んでください。'}
                  </p>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setSpotifyAddFlow(null)}
                      className="mt-3 text-xs font-extrabold text-ink/65 underline"
                    >
                      操作を閉じる（検索結果と追加待ちは保持）
                    </button>

                    {spotifyAddFlow === 'search' || guestMode ? (
                      <>
                        <form onSubmit={handleSpotifySearch} className="mt-4 flex gap-2">
                          <input
                            id="spotify-search-query"
                            type="search"
                            value={spotifyQuery}
                            onChange={(event) => setSpotifyQuery(event.target.value)}
                            placeholder="曲名・アーティスト名・Spotify曲URL"
                            aria-label="曲名、アーティスト名またはSpotify曲URLで検索"
                            className="min-w-0 flex-1 rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-sm font-bold text-ink placeholder:text-ink/45 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
                          />
                          <button
                            type="submit"
                            disabled={isSearchingSpotify}
                            className={cn(
                              tactile,
                              'shrink-0 rounded-2xl border-2 border-ink bg-[#1DB954] px-4 py-3 text-sm font-extrabold text-white disabled:pointer-events-none disabled:opacity-50',
                            )}
                          >
                            {isSearchingSpotify ? '検索中…' : '検索'}
                          </button>
                        </form>

                        {spotifySearchError && (
                          <p role="alert" className="mt-3 text-sm font-extrabold text-[#991B1B]">
                            ⚠️ {spotifySearchError}
                          </p>
                        )}

                        {spotifyTracks.length > 0 && (
                          <div className="mt-4">
                            <div className="flex items-center justify-between gap-3">
                              <h3 className="text-base font-extrabold">
                                検索結果（{spotifyTracks.length}曲）
                              </h3>
                              <button
                                type="button"
                                aria-expanded={!spotifyResultsCollapsed}
                                aria-controls="spotify-search-results"
                                onClick={() =>
                                  setSpotifyResultsCollapsed((collapsed) => !collapsed)
                                }
                                className="shrink-0 rounded-full border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold"
                              >
                                {spotifyResultsCollapsed ? '検索結果を開く' : '検索結果を閉じる'}
                              </button>
                            </div>
                            <div
                              id="spotify-search-results"
                              hidden={spotifyResultsCollapsed}
                            >
                              <ul className="mt-2 flex max-h-80 flex-col gap-2 overflow-y-auto">
                                {spotifyTracks.map((track) => (
                                  <li key={track.uri}>
                                    <div className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-[#FFFCF5] p-3">
                                      <SafeImage
                                        sources={[track.albumImage]}
                                        alt=""
                                        className="size-11 shrink-0 rounded-lg object-cover"
                                        fallback={
                                          <span
                                            aria-hidden="true"
                                            className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#FFF1C2] text-xl"
                                          >
                                            🎵
                                          </span>
                                        }
                                      />
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-extrabold">
                                          {track.name}
                                        </span>
                                        <span className="block truncate text-xs font-bold text-ink/65">
                                          {track.artists.join(', ')}
                                        </span>
                                      </span>
                                      <button
                                        type="button"
                                        disabled={queuedSpotifyTracks.some(
                                          (queued) => queued.uri === track.uri,
                                        )}
                                        onClick={() => addSpotifyTracksToQueue([track])}
                                        className="shrink-0 rounded-full border-2 border-ink bg-[#FFE2EF] px-3 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        {queuedSpotifyTracks.some(
                                          (queued) => queued.uri === track.uri,
                                        )
                                          ? '追加待ち済み'
                                          : '追加待ちに追加'}
                                      </button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        {spotifyQuery.trim() &&
                          !isSearchingSpotify &&
                          !spotifySearchError &&
                          spotifyTracks.length === 0 && (
                            <p className="mt-3 text-sm font-bold text-ink/70">
                              曲が見つかりませんでした。別の言葉で検索してください。
                            </p>
                          )}
                      </>
                    ) : (
                      <section
                        aria-labelledby="spotify-playlist-import"
                        className="mt-4 border-t-2 border-ink/15 pt-4"
                      >
                        <h3 id="spotify-playlist-import" className="text-base font-extrabold">
                          プレイリストごとまとめて追加
                        </h3>
                        <p className="mt-1 text-sm font-bold text-ink/65">
                          取り込み元のSpotifyプレイリストを読み込み、曲を確認して追加待ちに入れます。
                        </p>
                        <form onSubmit={handleSpotifyPlaylistImport} className="mt-3 flex gap-2">
                          <input
                            type="text"
                            value={playlistImportInput}
                            onChange={(event) => setPlaylistImportInput(event.target.value)}
                            placeholder="SpotifyプレイリストURLまたはID"
                            aria-label="取り込み元のSpotifyプレイリストURLまたはID"
                            className="min-w-0 flex-1 rounded-2xl border-2 border-ink bg-[#FFFCF5] px-4 py-3 text-sm font-bold placeholder:text-ink/45 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
                          />
                          <button
                            type="submit"
                            disabled={isImportingSpotifyPlaylist}
                            className={cn(
                              tactile,
                              'shrink-0 rounded-2xl border-2 border-ink bg-white px-4 py-3 text-sm font-extrabold disabled:pointer-events-none disabled:opacity-50',
                            )}
                          >
                            {isImportingSpotifyPlaylist ? '読込中…' : '読み込む'}
                          </button>
                        </form>

                        {spotifyImportError && (
                          <p role="alert" className="mt-3 text-sm font-extrabold text-[#991B1B]">
                            ⚠️ {spotifyImportError}
                          </p>
                        )}

                        {importedSpotifyTracks.length > 0 && (
                          <div className="mt-4 rounded-2xl border-2 border-ink bg-white p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-extrabold">
                                読み込み結果：{importedSpotifyTracks.length}曲
                                {importedSpotifyPlaylistId && `（ID: ${importedSpotifyPlaylistId}）`}
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedImportUris(
                                      selectedImportUris.size === importedSpotifyTracks.length
                                        ? new Set()
                                        : new Set(
                                            importedSpotifyTracks.map((track) => track.uri),
                                          ),
                                    )
                                  }
                                  className="rounded-full border-2 border-ink bg-[#FFFCF5] px-3 py-1.5 text-xs font-extrabold"
                                >
                                  {selectedImportUris.size === importedSpotifyTracks.length
                                    ? '選択解除'
                                    : '全曲を選択'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQueueImportedTracks(
                                      importedSpotifyTracks.filter((track) =>
                                        selectedImportUris.has(track.uri),
                                      ),
                                    )
                                  }
                                  className="rounded-full border-2 border-ink bg-[#FFE2EF] px-3 py-1.5 text-xs font-extrabold"
                                >
                                  選んだ曲を追加待ちへ
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleQueueImportedTracks(importedSpotifyTracks)}
                              className="mt-2 w-full rounded-xl border-2 border-ink bg-[#1DB954] px-3 py-2 text-sm font-extrabold text-white"
                            >
                              全曲を追加待ちへ
                            </button>
                            <ul className="mt-3 flex max-h-72 flex-col gap-2 overflow-y-auto">
                              {importedSpotifyTracks.map((track) => (
                                <li key={track.uri}>
                                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink/20 bg-[#FFFCF5] p-2">
                                    <input
                                      type="checkbox"
                                      checked={selectedImportUris.has(track.uri)}
                                      onChange={() =>
                                        setSelectedImportUris((current) => {
                                          const next = new Set(current)
                                          if (next.has(track.uri)) next.delete(track.uri)
                                          else next.add(track.uri)
                                          return next
                                        })
                                      }
                                      className="size-5 shrink-0 accent-[#1DB954]"
                                    />
                                    <SafeImage
                                      sources={[track.albumImage]}
                                      alt=""
                                      className="size-10 shrink-0 rounded-lg object-cover"
                                      fallback={
                                        <span
                                          aria-hidden="true"
                                          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF1C2]"
                                        >
                                          🎵
                                        </span>
                                      }
                                    />
                                    <span className="min-w-0">
                                      <span className="block truncate text-sm font-extrabold">
                                        {track.name}
                                      </span>
                                      <span className="block truncate text-xs font-bold text-ink/65">
                                        {track.artists.join(', ')}
                                      </span>
                                    </span>
                                  </label>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </section>
                    )}

                    <section
                      aria-labelledby="spotify-add-queue"
                      className="mt-5 rounded-2xl border-2 border-ink bg-[#F0E9FF] p-4"
                    >
                      <h3 id="spotify-add-queue" className="font-extrabold">
                        追加待ち一覧（{queuedSpotifyTracks.length}曲）
                      </h3>
                      {queuedSpotifyTracks.length === 0 ? (
                        <p className="mt-2 text-sm font-bold text-ink/65">
                          検索結果または取り込み曲から、追加する曲を選んでください。
                        </p>
                      ) : (
                        <ul className="mt-2 flex flex-col gap-2">
                          {queuedSpotifyTracks.map((track) => (
                            <li
                              key={track.uri}
                              className="flex items-center gap-2 rounded-xl bg-white p-2"
                            >
                              <SafeImage
                                sources={[track.albumImage]}
                                alt=""
                                className="size-10 shrink-0 rounded-lg object-cover"
                                fallback={
                                  <span
                                    aria-hidden="true"
                                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF1C2]"
                                  >
                                    🎵
                                  </span>
                                }
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-extrabold">
                                  {track.name}
                                </span>
                                <span className="block truncate text-xs font-bold text-ink/65">
                                  {track.artists.join(', ')}
                                </span>
                              </span>
                              <button
                                type="button"
                                disabled={isAddingSpotifyTracks}
                                aria-label={`${track.name}を追加待ちから削除`}
                                onClick={() =>
                                  setQueuedSpotifyTracks((current) =>
                                    current.filter((queued) => queued.uri !== track.uri),
                                  )
                                }
                                className="shrink-0 rounded-full border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold text-[#991B1B] disabled:opacity-50"
                              >
                                削除
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <label className="mt-4 block text-sm font-extrabold">
                        追加者名（任意）
                        <input
                          type="text"
                          maxLength={12}
                          value={spotifyContributor}
                          onChange={(event) => setSpotifyContributor(event.target.value)}
                          placeholder="匿名"
                          className="mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2 font-bold focus:outline-none focus:ring-2 focus:ring-[#1DB954]"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={isAddingSpotifyTracks || queuedSpotifyTracks.length === 0}
                        onClick={handleAddSpotifyTracks}
                        className={cn(
                          tactile,
                          'mt-4 w-full rounded-2xl border-2 border-ink bg-[#1DB954] px-4 py-3 text-base font-extrabold text-white disabled:pointer-events-none disabled:opacity-50',
                        )}
                      >
                        {isAddingSpotifyTracks
                          ? '送信中…'
                          : `プレイリストに追加（${queuedSpotifyTracks.length}曲）`}
                      </button>
                    </section>
                  </>
                )}
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="song-list" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="song-list" className="text-xl font-extrabold md:text-2xl">
              💿 入っている曲
            </h2>
            <div className="flex items-center gap-3">
              {!guestMode && skipSongDeleteConfirm && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeSkipSongDeleteConfirm(false)
                    showToast('曲の削除確認を元に戻しました')
                  }}
                  className="text-xs font-extrabold text-[#7354E8] underline underline-offset-2 hover:text-[#5732C7]"
                >
                  削除確認を元に戻す
                </button>
              )}
              <span className="text-base font-bold text-ink/70">{songs.length}曲</span>
              <button
                type="button"
                onClick={() => void handleRefreshSongs()}
                disabled={isRefreshingSongs || songActionPending}
                className={cn(
                  tactile,
                  'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-[#FFF1C2] px-3 text-xs font-extrabold disabled:pointer-events-none disabled:opacity-50 sm:px-4 sm:text-sm',
                )}
              >
                <RefreshCw
                  className={cn('size-4', isRefreshingSongs && 'animate-spin')}
                  aria-hidden="true"
                />
                {isRefreshingSongs ? '更新中…' : 'リスト更新'}
              </button>
            </div>
          </div>

          {refreshFeedback && (
            <p
              role={refreshFeedback.error ? 'alert' : 'status'}
              className={cn(
                'mt-2 text-sm font-bold',
                refreshFeedback.error ? 'text-[#991B1B]' : 'text-[#166534]',
              )}
            >
              {refreshFeedback.text}
            </p>
          )}

          {songs.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-ink bg-white/75 p-8 text-center">
              <span className="text-5xl" aria-hidden="true">
                🎈
              </span>
              <p className="text-lg font-extrabold md:text-xl">曲はまだ入っていません</p>
              <p className="text-sm font-bold text-ink/70 md:text-base">
                上のボタンから最初の1曲を追加してみましょう。
              </p>
            </div>
          ) : (
            <ol className="mt-4 flex flex-col gap-4">
              {songs.map((song, i) => (
                <li
                  key={song.id}
                  aria-busy={songActionPending || undefined}
                  className="flex min-w-0 items-center gap-1.5 sm:gap-2"
                >
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      disabled={i === 0 || songActionPending || isRefreshingSongs}
                      onClick={() =>
                        void runSongAction(() => onMoveSong(i, 'up'))
                      }
                      aria-label={`${song.title}を上に移動`}
                      className={cn(
                        tactile,
                        'inline-flex size-7 items-center justify-center rounded-xl border-2 border-ink bg-white text-ink disabled:pointer-events-none disabled:opacity-35 sm:size-8',
                      )}
                    >
                      <ArrowUp className="size-3.5 sm:size-4" strokeWidth={2.5} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        i === songs.length - 1 ||
                        songActionPending ||
                        isRefreshingSongs
                      }
                      onClick={() =>
                        void runSongAction(() => onMoveSong(i, 'down'))
                      }
                      aria-label={`${song.title}を下に移動`}
                      className={cn(
                        tactile,
                        'inline-flex size-7 items-center justify-center rounded-xl border-2 border-ink bg-white text-ink disabled:pointer-events-none disabled:opacity-35 sm:size-8',
                      )}
                    >
                      <ArrowDown className="size-3.5 sm:size-4" strokeWidth={2.5} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <SongCard song={song} index={i} />
                  </div>

                  <button
                    type="button"
                    disabled={songActionPending || isRefreshingSongs}
                    onClick={() => handleClickRemoveSong(song)}
                    aria-label={`${song.title}をプレイリストから削除`}
                    className={cn(
                      tactile,
                      'inline-flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl border-2 border-ink bg-[#FFE2EF] p-2 text-xs font-extrabold text-[#991B1B] hover:bg-[#FFD4E5] disabled:pointer-events-none disabled:opacity-50 sm:h-12 sm:w-auto sm:px-3.5 sm:py-2 sm:text-sm',
                    )}
                  >
                    <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">削除</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>

      {!guestMode && thumbOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="サムネイルの写真を選択"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 shadow-[0_6px_0_#1E293B]">
            <h2 className="text-xl font-extrabold">🖼️ サムネイルの写真を選択</h2>
            <p className="mt-1 text-sm font-bold text-ink/70">
              選択しない場合は1曲目のアートワークが使われます。
            </p>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-[#FFF1C2] px-4 py-3 text-sm font-extrabold text-[#13204A] hover:bg-[#FFE2EF]">
                <ImagePlus className="size-4" aria-hidden="true" />
                <span>端末から写真・画像を選択</span>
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
                    className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-ink bg-white p-2 text-xs font-extrabold hover:bg-[#FFF7E5]"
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
                  className="rounded-2xl border-2 border-ink bg-white px-4 py-2.5 text-sm font-extrabold text-ink/80 hover:bg-[#FFF7E5]"
                >
                  1曲目のアートワークに戻す
                </button>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <TactileButton type="button" onClick={() => setThumbOpen(false)}>
                閉じる
              </TactileButton>
            </div>
          </div>
        </div>
      )}

      {!guestMode && deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="プレイリスト削除の確認"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 shadow-[0_6px_0_#1E293B]">
            <h2 className="text-xl font-extrabold text-[#991B1B]">⚠️ このプレイリストを削除しますか？</h2>
            <p className="mt-2 text-sm font-bold leading-relaxed text-ink/80 md:text-base">
              「{title}」を削除すると元に戻せません。本当に削除しますか？
            </p>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink bg-[#FFE2EF] p-3.5">
              <input
                type="checkbox"
                checked={deleteExternal}
                onChange={(e) => setDeleteExternal(e.target.checked)}
                className="mt-1 size-4 shrink-0 accent-[#7354E8]"
              />
              <span className="text-xs font-extrabold leading-relaxed text-[#1E293B] md:text-sm">
                Spotifyの公開プレイリストも一緒に削除
                <span className="mt-0.5 block font-bold text-ink/70">
                  チェックを外すと、このページからのみ削除します。
                </span>
              </span>
            </label>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-[#FFF7E5]"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteOpen(false)
                  onDelete(deleteExternal)
                }}
                className="rounded-full border-2 border-ink bg-[#DC2626] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#B91C1C]"
              >
                削除
              </button>
            </div>
          </div>
        </div>
      )}

      {removingSong && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="曲削除の確認"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 shadow-[0_6px_0_#1E293B]">
            <h2 className="text-xl font-extrabold text-[#991B1B]">
              ⚠️ この曲を削除しますか？
            </h2>
            <p className="mt-2 text-sm font-bold leading-relaxed text-ink/80 md:text-base">
              {guestMode
                ? `「${removingSong.title}」をこのプレイリストから削除します。本当に削除しますか？`
                : `「${removingSong.title}」をプレイリストから削除します。本当に削除しますか？`}
            </p>

            {!guestMode && (
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink bg-[#FFE2EF] p-3.5">
                <input
                  type="checkbox"
                  checked={deleteSongExternal}
                  onChange={(e) => setDeleteSongExternal(e.target.checked)}
                  className="mt-1 size-4 shrink-0 accent-[#7354E8]"
                />
                <span className="text-xs font-extrabold leading-relaxed text-[#1E293B] md:text-sm">
                  Spotifyの公開プレイリストからも削除
                  <span className="mt-0.5 block font-bold text-ink/70">
                    チェックを外すと、このページからのみ削除します。
                  </span>
                </span>
              </label>
            )}

            {!guestMode && (
              <label className="mt-3 flex cursor-pointer items-center gap-2.5 px-1">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => setDontShowAgain(e.target.checked)}
                  className="size-4 shrink-0 accent-[#7354E8]"
                />
                <span className="text-xs font-extrabold text-ink/80 md:text-sm">
                  今後このメッセージを表示しない
                </span>
              </label>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={songActionPending}
                onClick={() => setRemovingSong(null)}
                className="rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-[#FFF7E5] disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={songActionPending}
                onClick={() => {
                  const targetId = removingSong.id
                  const shouldDeleteExternal = guestMode || deleteSongExternal
                  if (!guestMode && dontShowAgain) {
                    onChangeSkipSongDeleteConfirm(true)
                  }
                  setRemovingSong(null)
                  void runSongAction(() =>
                    onRemoveSong(targetId, shouldDeleteExternal),
                  )
                }}
                className="rounded-full border-2 border-ink bg-[#DC2626] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#B91C1C] disabled:opacity-50"
              >
                {songActionPending ? '処理中…' : '削除'}
              </button>
            </div>
          </div>
        </div>
      )}

      {!guestMode && (
        <ShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title={title}
          shareUrl={shareUrl}
          showToast={showToast}
        />
      )}
      {!guestMode && (
        <PlaylistRequestsModal
          open={requestManagerOpen}
          onClose={() => setRequestManagerOpen(false)}
          playlistId={playlist.id}
          title={title}
          requestUrl={requestPageUrl}
          showToast={showToast}
          onRequestsCountChange={setRequestsCount}
        />
      )}
    </div>
  )
}