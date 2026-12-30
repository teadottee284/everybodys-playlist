import { NextRequest, NextResponse } from 'next/server'
import {
  COVER_PALETTE,
  getSpotifyPlaylistId,
  type Playlist,
  type Song,
} from '@/components/crossplay/data'
import {
  getSpotifyAccessToken,
  isSameOriginRequest,
  isSpotifyOwnerConnected,
  isSpotifyServerConnected,
} from '@/lib/spotify-auth'
import {
  fetchSpotifyPlaylistItems,
  fetchSpotifyPlaylistSnapshot,
  SpotifyPlaylistApiError,
  type SpotifyPlaylistItem,
} from '@/lib/spotify-playlists'
import {
  getStoredPlaylists,
  moveStoredPlaylistSong,
  removeStoredPlaylistSong,
  replaceStoredSpotifySongs,
} from '@/lib/playlist-store'

export const runtime = 'nodejs'

type Action = 'refresh' | 'remove' | 'move'

type PlaylistItemPayload = {
  action: Action
  playlistId: string
  songId?: string
  direction?: 'up' | 'down'
  syncSpotify?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readPayload(value: unknown): PlaylistItemPayload | null {
  if (
    !isRecord(value) ||
    (value.action !== 'refresh' &&
      value.action !== 'remove' &&
      value.action !== 'move') ||
    typeof value.playlistId !== 'string' ||
    value.playlistId.trim().length === 0 ||
    value.playlistId.length > 160 ||
    (value.songId !== undefined &&
      (typeof value.songId !== 'string' || value.songId.length > 200)) ||
    (value.direction !== undefined &&
      value.direction !== 'up' &&
      value.direction !== 'down') ||
    (value.syncSpotify !== undefined && typeof value.syncSpotify !== 'boolean')
  ) {
    return null
  }
  if (
    (value.action === 'remove' && typeof value.songId !== 'string') ||
    (value.action === 'move' &&
      (typeof value.songId !== 'string' ||
        (value.direction !== 'up' && value.direction !== 'down')))
  ) {
    return null
  }

  return {
    action: value.action,
    playlistId: value.playlistId,
    ...(typeof value.songId === 'string' ? { songId: value.songId } : {}),
    ...(value.direction === 'up' || value.direction === 'down'
      ? { direction: value.direction }
      : {}),
    ...(typeof value.syncSpotify === 'boolean'
      ? { syncSpotify: value.syncSpotify }
      : {}),
  }
}

function getMatchingOccurrence(
  items: SpotifyPlaylistItem[],
  uri: string,
  occurrence: number,
) {
  const matches = items.filter((item) => item.track.uri === uri)
  return matches[occurrence] ?? matches[0] ?? null
}

function getSongOccurrence(songs: Song[], songIndex: number, uri: string) {
  return songs
    .slice(0, songIndex)
    .filter((song) => song.spotifyTrackUri === uri).length
}

function toStoredSpotifySongs(items: SpotifyPlaylistItem[], playlist: Playlist) {
  const existingByUri = new Map<string, Song[]>()
  for (const song of playlist.songs) {
    if (!song.spotifyTrackUri) continue
    const matches = existingByUri.get(song.spotifyTrackUri) ?? []
    matches.push(song)
    existingByUri.set(song.spotifyTrackUri, matches)
  }

  const occurrences = new Map<string, number>()
  return items.map(({ track }, index) => {
    const occurrence = occurrences.get(track.uri) ?? 0
    occurrences.set(track.uri, occurrence + 1)
    const existing = existingByUri.get(track.uri)?.[occurrence]
    return {
      id: occurrence === 0
        ? `spotify-${track.id}`
        : `spotify-${track.id}-${occurrence + 1}`,
      spotifyTrackId: track.id,
      spotifyTrackUri: track.uri,
      title: track.name,
      artist: track.artists.join(', ') || '不明なアーティスト',
      addedBy: existing?.addedBy ?? '匿名',
      art: COVER_PALETTE[index % COVER_PALETTE.length],
      ...(track.albumImage ? { spotifyAlbumImageUrl: track.albumImage } : {}),
    }
  })
}

async function saveSpotifyItems(playlist: Playlist, items: SpotifyPlaylistItem[]) {
  const updated = await replaceStoredSpotifySongs(
    playlist.id,
    toStoredSpotifySongs(items, playlist),
  )
  if (!updated) throw new Error('プレイリストの保存先が見つかりません')
  return updated
}

async function refreshSpotifyItems(playlist: Playlist, accessToken: string) {
  const items = await fetchSpotifyPlaylistItems(
    getSpotifyPlaylistId(playlist)!,
    accessToken,
  )
  return saveSpotifyItems(playlist, items)
}

async function removeSpotifyItem(
  playlist: Playlist,
  song: Song,
  accessToken: string,
) {
  const spotifyPlaylistId = getSpotifyPlaylistId(playlist)
  if (!spotifyPlaylistId || !song.spotifyTrackUri) {
    throw new Error('Spotifyプレイリストまたは曲のSpotify URIがありません')
  }

  const items = await fetchSpotifyPlaylistItems(spotifyPlaylistId, accessToken)
  const songIndex = playlist.songs.findIndex((item) => item.id === song.id)
  const occurrence = getSongOccurrence(
    playlist.songs,
    songIndex,
    song.spotifyTrackUri,
  )
  const target = getMatchingOccurrence(items, song.spotifyTrackUri, occurrence)
  if (target) {
    const snapshotId = await fetchSpotifyPlaylistSnapshot(
      spotifyPlaylistId,
      accessToken,
    )
    const response = await fetch(
      `https://api.spotify.com/v1/playlists/${encodeURIComponent(spotifyPlaylistId)}/items`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [{ uri: target.track.uri, positions: [target.position] }],
          snapshot_id: snapshotId,
        }),
        cache: 'no-store',
      },
    )
    if (!response.ok) {
      throw new SpotifyPlaylistApiError(
        'Spotifyプレイリストから曲を削除できませんでした',
        response.status,
        await response.text(),
      )
    }
  }

  const refreshedItems = await fetchSpotifyPlaylistItems(
    spotifyPlaylistId,
    accessToken,
  )
  return saveSpotifyItems(playlist, refreshedItems)
}

async function moveSpotifyItem(
  playlist: Playlist,
  song: Song,
  direction: 'up' | 'down',
  accessToken: string,
) {
  const spotifyPlaylistId = getSpotifyPlaylistId(playlist)
  if (!spotifyPlaylistId || !song.spotifyTrackUri) {
    throw new Error('Spotifyプレイリストまたは曲のSpotify URIがありません')
  }

  const items = await fetchSpotifyPlaylistItems(spotifyPlaylistId, accessToken)
  const songIndex = playlist.songs.findIndex((item) => item.id === song.id)
  const occurrence = getSongOccurrence(
    playlist.songs,
    songIndex,
    song.spotifyTrackUri,
  )
  const source = getMatchingOccurrence(items, song.spotifyTrackUri, occurrence)
  if (!source) {
    throw new Error('Spotifyプレイリストで対象の曲が見つかりません。リストを更新してください。')
  }
  const sourceIndex = items.findIndex((item) => item.position === source.position)
  const target = items[sourceIndex + (direction === 'up' ? -1 : 1)]
  if (!target) {
    throw new Error('この曲はこれ以上移動できません')
  }

  const snapshotId = await fetchSpotifyPlaylistSnapshot(
    spotifyPlaylistId,
    accessToken,
  )
  const insertBefore =
    direction === 'up' ? target.position : target.position + 1
  const response = await fetch(
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(spotifyPlaylistId)}/items`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range_start: source.position,
        range_length: 1,
        insert_before: insertBefore,
        snapshot_id: snapshotId,
      }),
      cache: 'no-store',
    },
  )
  if (!response.ok) {
    throw new SpotifyPlaylistApiError(
      'Spotifyプレイリストの曲順を変更できませんでした',
      response.status,
      await response.text(),
    )
  }

  const refreshedItems = await fetchSpotifyPlaylistItems(
    spotifyPlaylistId,
    accessToken,
  )
  return saveSpotifyItems(playlist, refreshedItems)
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: '同じサイトからのリクエストのみ許可されています' },
      { status: 403 },
    )
  }

  let rawPayload: unknown
  try {
    rawPayload = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'リクエストのJSONが正しくありません' },
      { status: 400 },
    )
  }
  const payload = readPayload(rawPayload)
  if (!payload) {
    return NextResponse.json(
      { error: 'プレイリスト操作の情報が正しくありません' },
      { status: 400 },
    )
  }

  try {
    const playlist = (await getStoredPlaylists()).find(
      (item) => item.id === payload.playlistId,
    )
    if (!playlist) {
      return NextResponse.json(
        { error: 'プレイリストが見つかりません' },
        { status: 404 },
      )
    }

    if (payload.action === 'refresh') {
      if (!getSpotifyPlaylistId(playlist)) {
        return NextResponse.json(
          { error: 'このプレイリストにSpotifyの追加先が登録されていません' },
          { status: 409 },
        )
      }
      if (!(await isSpotifyServerConnected())) {
        return NextResponse.json(
          { error: 'サービス管理者がSpotifyを接続してください' },
          { status: 401 },
        )
      }
      const updated = await refreshSpotifyItems(
        playlist,
        await getSpotifyAccessToken(),
      )
      return NextResponse.json(
        { songs: updated.songs },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    }

    if (
      payload.action === 'remove' &&
      payload.syncSpotify === false
    ) {
      if (!(await isSpotifyOwnerConnected(request))) {
        return NextResponse.json(
          { error: 'Spotifyを同期しない削除にはオーナー接続が必要です' },
          { status: 401 },
        )
      }
      const updated = await removeStoredPlaylistSong(
        playlist.id,
        payload.songId!,
      )
      return NextResponse.json({ songs: updated?.songs ?? [] })
    }

    const song =
      payload.action === 'remove' || payload.action === 'move'
        ? playlist.songs.find((item) => item.id === payload.songId)
        : undefined
    if (
      (payload.action === 'remove' || payload.action === 'move') &&
      !song
    ) {
      return NextResponse.json(
        { error: '対象の曲が見つかりません' },
        { status: 404 },
      )
    }

    if (!song?.spotifyTrackUri) {
      const updated =
        payload.action === 'remove'
          ? await removeStoredPlaylistSong(playlist.id, payload.songId!)
          : payload.action === 'move'
            ? await moveStoredPlaylistSong(
                playlist.id,
                payload.songId!,
                payload.direction!,
              )
            : null
      return NextResponse.json({ songs: updated?.songs ?? playlist.songs })
    }

    const spotifyPlaylistId = getSpotifyPlaylistId(playlist)
    if (!spotifyPlaylistId) {
      return NextResponse.json(
        { error: 'このプレイリストにSpotifyの追加先が登録されていません' },
        { status: 409 },
      )
    }
    if (!(await isSpotifyServerConnected())) {
      return NextResponse.json(
        { error: 'サービス管理者がSpotifyを接続してください' },
        { status: 401 },
      )
    }

    const accessToken = await getSpotifyAccessToken()
    const updated =
      payload.action === 'remove'
        ? await removeSpotifyItem(playlist, song!, accessToken)
        : await moveSpotifyItem(
            playlist,
            song!,
            payload.direction!,
            accessToken,
          )
    return NextResponse.json(
      { songs: updated.songs },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const status =
      error instanceof SpotifyPlaylistApiError
        ? error.responseStatus
        : 500
    const message =
      error instanceof Error
        ? error.message
        : 'Spotifyプレイリストを更新できませんでした'
    return NextResponse.json({ error: message }, { status })
  }
}
