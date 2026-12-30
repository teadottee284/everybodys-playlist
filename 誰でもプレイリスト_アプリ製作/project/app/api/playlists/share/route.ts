import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyPlaylistId,
  type Art,
  type Playlist,
  type ServiceUrls,
  type Song,
} from '@/components/crossplay/data'
import {
  ensureStoredPlaylist,
  getStoredPlaylists,
} from '@/lib/playlist-store'
import {
  isSameOriginRequest,
  isSpotifyOwnerConnected,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isArt(value: unknown): value is Art {
  return (
    isRecord(value) &&
    typeof value.from === 'string' &&
    typeof value.to === 'string' &&
    typeof value.emoji === 'string'
  )
}

function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString()
    }
  } catch {
    return undefined
  }
  return undefined
}

function isSong(value: unknown): value is Song {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.artist === 'string' &&
    typeof value.addedBy === 'string' &&
    isArt(value.art) &&
    (value.spotifyTrackId === undefined ||
      typeof value.spotifyTrackId === 'string') &&
    (value.spotifyTrackUri === undefined ||
      typeof value.spotifyTrackUri === 'string') &&
    (value.spotifyAlbumImageUrl === undefined ||
      safeHttpUrl(value.spotifyAlbumImageUrl) !== undefined)
  )
}

function normalizeServiceUrls(value: unknown): ServiceUrls | undefined {
  if (!isRecord(value)) return undefined
  const serviceUrls: ServiceUrls = {}
  for (const service of ['spotify', 'apple', 'youtube'] as const) {
    const url = safeHttpUrl(value[service])
    if (url) serviceUrls[service] = url
  }
  return Object.keys(serviceUrls).length > 0 ? serviceUrls : undefined
}

function readPlaylist(value: unknown): Playlist | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    value.id.trim().length === 0 ||
    value.id.length > 160 ||
    typeof value.title !== 'string' ||
    value.title.trim().length === 0 ||
    value.title.length > 100 ||
    typeof value.creator !== 'string' ||
    value.creator.trim().length === 0 ||
    value.creator.length > 80 ||
    !isArt(value.cover) ||
    !Array.isArray(value.songs) ||
    value.songs.length > 10_000 ||
    !value.songs.every(isSong)
  ) {
    return null
  }

  const serviceUrls = normalizeServiceUrls(value.serviceUrls)
  const providedSpotifyId =
    typeof value.spotifyPlaylistId === 'string' &&
    /^[A-Za-z0-9]+$/.test(value.spotifyPlaylistId)
      ? value.spotifyPlaylistId
      : undefined
  const spotifyPlaylistId =
    providedSpotifyId ??
    getSpotifyPlaylistId({ spotifyPlaylistId: undefined, serviceUrls })
  const createdAt =
    typeof value.createdAt === 'string' &&
    Number.isFinite(Date.parse(value.createdAt))
      ? value.createdAt
      : new Date().toISOString()
  const spotifyThumbnailUrl = safeHttpUrl(value.spotifyThumbnailUrl)
  const customThumbnail =
    typeof value.customThumbnail === 'string' &&
    value.customThumbnail.length <= 300_000 &&
    (/^https?:\/\//i.test(value.customThumbnail) ||
      /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value.customThumbnail))
      ? value.customThumbnail
      : undefined

  return {
    id: value.id.trim(),
    title: value.title.trim(),
    creator: value.creator.trim(),
    cover: value.cover,
    description:
      typeof value.description === 'string'
        ? value.description.trim().slice(0, 300)
        : '',
    isPublic: typeof value.isPublic === 'boolean' ? value.isPublic : true,
    createdAt,
    ...(spotifyThumbnailUrl ? { spotifyThumbnailUrl } : {}),
    ...(customThumbnail ? { customThumbnail } : {}),
    ...(serviceUrls ? { serviceUrls } : {}),
    ...(spotifyPlaylistId ? { spotifyPlaylistId } : {}),
    songs: value.songs,
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: '同じサイトからのリクエストのみ許可されています' },
      { status: 403 },
    )
  }
  if (!(await isSpotifyOwnerConnected(request))) {
    return NextResponse.json(
      { error: '共有リンクはオーナー画面から作成してください' },
      { status: 401 },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'リクエストのJSONが正しくありません' },
      { status: 400 },
    )
  }

  const playlist = isRecord(payload) ? readPlaylist(payload.playlist) : null
  if (!playlist) {
    return NextResponse.json(
      { error: '共有するプレイリストの情報が正しくありません' },
      { status: 400 },
    )
  }

  try {
    const guestShareToken =
      (await getStoredPlaylists()).find(
        (stored) =>
          stored.id === playlist.id ||
          (playlist.spotifyPlaylistId !== undefined &&
            stored.spotifyPlaylistId === playlist.spotifyPlaylistId),
      )?.guestShareToken ?? randomBytes(24).toString('hex')
    const playlistId = await ensureStoredPlaylist({
      ...playlist,
      guestShareToken,
    })
    const savedShareToken = (await getStoredPlaylists()).find(
      (stored) => stored.id === playlistId,
    )?.guestShareToken
    if (!savedShareToken) {
      throw new Error('共有トークンを保存できませんでした')
    }

    const shareUrl = new URL(
      `/guest?share=${encodeURIComponent(savedShareToken)}`,
      request.nextUrl.origin,
    ).toString()
    return NextResponse.json(
      { playlistId, shareUrl },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '共有リンクを作成できませんでした'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
