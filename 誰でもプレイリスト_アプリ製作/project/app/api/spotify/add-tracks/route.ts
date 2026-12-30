import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyAccessToken,
  isSameOriginRequest,
  isSpotifyServerConnected,
} from '@/lib/spotify-auth'
import { appendStoredSpotifySongs } from '@/lib/playlist-store'
import { COVER_PALETTE, type Song } from '@/components/crossplay/data'
import {
  fetchSpotifyPlaylistTracks,
  SpotifyPlaylistApiError,
} from '@/lib/spotify-playlists'

export const runtime = 'nodejs'

const MAX_TRACKS_PER_BATCH = 10_000
const SPOTIFY_REQUEST_LIMIT = 100

type TrackMetadata = {
  id: string
  uri: string
  name: string
  artists: string[]
  albumImage?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getTrackId(uri: string) {
  const match = /^spotify:track:([A-Za-z0-9]+)$/.exec(uri)
  return match?.[1]
}

function readTrackMetadata(value: unknown): TrackMetadata | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.uri !== 'string' ||
    typeof value.name !== 'string' ||
    !Array.isArray(value.artists) ||
    !value.artists.every((artist) => typeof artist === 'string') ||
    (value.albumImage !== undefined && typeof value.albumImage !== 'string')
  ) {
    return null
  }

  const trackId = getTrackId(value.uri)
  if (!trackId || trackId !== value.id || value.name.trim().length === 0) return null
  if (typeof value.albumImage === 'string') {
    try {
      const imageUrl = new URL(value.albumImage)
      if (imageUrl.protocol !== 'https:' && imageUrl.protocol !== 'http:') return null
    } catch {
      return null
    }
  }

  return {
    id: value.id,
    uri: value.uri,
    name: value.name.trim(),
    artists: value.artists,
    ...(typeof value.albumImage === 'string' ? { albumImage: value.albumImage } : {}),
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: '同じサイトからのリクエストのみ許可されています' },
      { status: 403 },
    )
  }

  try {
    if (!(await isSpotifyServerConnected())) {
      return NextResponse.json(
        { error: 'サービス管理者がSpotifyを接続してください' },
        { status: 401 },
      )
    }

    let payload: unknown
    try {
      payload = await request.json()
    } catch {
      return NextResponse.json({ error: 'リクエストのJSONが正しくありません' }, { status: 400 })
    }
    if (
      !isRecord(payload) ||
      typeof payload.playlistId !== 'string' ||
      !/^[A-Za-z0-9]+$/.test(payload.playlistId) ||
      !Array.isArray(payload.trackUris) ||
      payload.trackUris.length === 0 ||
      payload.trackUris.length > MAX_TRACKS_PER_BATCH ||
      !payload.trackUris.every(
        (uri) => typeof uri === 'string' && getTrackId(uri) !== undefined,
      )
    ) {
      return NextResponse.json(
        { error: 'プレイリストIDまたは曲のSpotify URIが正しくありません' },
        { status: 400 },
      )
    }
    if (payload.addedBy !== undefined && typeof payload.addedBy !== 'string') {
      return NextResponse.json({ error: '追加者名が正しくありません' }, { status: 400 })
    }
    const addedBy =
      typeof payload.addedBy === 'string' ? payload.addedBy.trim() || '匿名' : '匿名'
    if (addedBy.length > 12) {
      return NextResponse.json(
        { error: '追加者名は12文字以内で入力してください' },
        { status: 400 },
      )
    }

    const requestedUris = payload.trackUris as string[]
    const uniqueUris = [...new Set(requestedUris)]
    const metadataByUri = new Map<string, TrackMetadata>()
    if (payload.tracks !== undefined) {
      if (!Array.isArray(payload.tracks)) {
        return NextResponse.json({ error: '曲情報の形式が正しくありません' }, { status: 400 })
      }
      for (const value of payload.tracks) {
        const metadata = readTrackMetadata(value)
        if (!metadata || !uniqueUris.includes(metadata.uri) || metadataByUri.has(metadata.uri)) {
          return NextResponse.json(
            { error: '追加する曲の情報が正しくありません' },
            { status: 400 },
          )
        }
        metadataByUri.set(metadata.uri, metadata)
      }
      if (metadataByUri.size !== uniqueUris.length) {
        return NextResponse.json(
          { error: '追加する曲の情報が不足しています' },
          { status: 400 },
        )
      }
    }

    const accessToken = await getSpotifyAccessToken()
    const existingTracks = await fetchSpotifyPlaylistTracks(
      payload.playlistId,
      accessToken,
    )
    const existingUris = new Set(existingTracks.map((track) => track.uri))
    const existingIds = new Set(existingTracks.map((track) => track.id))
    const duplicateTrackUris = uniqueUris.filter((uri) => {
      const trackId = getTrackId(uri)
      return existingUris.has(uri) || (trackId !== undefined && existingIds.has(trackId))
    })
    const duplicateUriSet = new Set(duplicateTrackUris)
    const tracksToAdd = uniqueUris.filter((uri) => !duplicateUriSet.has(uri))
    const addedTrackUris: string[] = []
    let addFailure: string | null = null

    for (let index = 0; index < tracksToAdd.length; index += SPOTIFY_REQUEST_LIMIT) {
      const batch = tracksToAdd.slice(index, index + SPOTIFY_REQUEST_LIMIT)
      const response = await fetch(
        `https://api.spotify.com/v1/playlists/${encodeURIComponent(payload.playlistId)}/items`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ uris: batch }),
          cache: 'no-store',
        },
      )
      if (!response.ok) {
        addFailure = `Spotifyへの曲追加に失敗しました (${response.status}): ${(await response.text()).slice(0, 300)}`
        break
      }
      addedTrackUris.push(...batch)
    }

    const newSongs: Song[] = addedTrackUris.flatMap((uri, index) => {
      const metadata = metadataByUri.get(uri)
      if (!metadata) return []
      return [{
        id: `spotify-${metadata.id}`,
        spotifyTrackId: metadata.id,
        spotifyTrackUri: metadata.uri,
        title: metadata.name,
        artist: metadata.artists.join(', ') || '不明なアーティスト',
        addedBy,
        art: COVER_PALETTE[index % COVER_PALETTE.length],
        ...(metadata.albumImage
          ? { spotifyAlbumImageUrl: metadata.albumImage }
          : {}),
      }]
    })
    try {
      await appendStoredSpotifySongs(payload.playlistId, newSongs)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '本サービスの曲情報を保存できませんでした'
      return NextResponse.json(
        {
          error: `Spotifyへの追加後、本サービスの曲情報を保存できませんでした: ${message}`,
          addedTrackUris,
          duplicateTrackUris,
        },
        { status: 500 },
      )
    }

    const result = {
      addedTrackUris,
      duplicateTrackUris,
      addedCount: addedTrackUris.length,
      duplicateCount: duplicateTrackUris.length,
    }
    if (addFailure) {
      return NextResponse.json({ ...result, error: addFailure }, { status: 502 })
    }
    return NextResponse.json(result)
  } catch (error) {
    const status = error instanceof SpotifyPlaylistApiError
      ? error.responseStatus
      : 500
    const message =
      error instanceof Error ? error.message : 'Spotifyへの曲追加に失敗しました'
    return NextResponse.json(
      {
        error: message,
        ...(error instanceof SpotifyPlaylistApiError
          ? { spotifyStatus: error.spotifyStatus }
          : {}),
      },
      { status },
    )
  }
}
