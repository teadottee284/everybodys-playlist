import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyAccessToken,
  isSpotifyServerConnected,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

type SearchTrack = {
  id: string
  uri: string
  name: string
  artists: string[]
  albumImage?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readTrack(item: unknown): SearchTrack | null {
  if (
    !isRecord(item) ||
    typeof item.id !== 'string' ||
    typeof item.uri !== 'string' ||
    typeof item.name !== 'string' ||
    !Array.isArray(item.artists)
  ) {
    return null
  }

  const artists = item.artists.flatMap((artist): string[] =>
    isRecord(artist) && typeof artist.name === 'string' ? [artist.name] : [],
  )
  const album = isRecord(item.album) ? item.album : null
  const images = album && Array.isArray(album.images) ? album.images : []
  const firstImage = images.find(
    (image) => isRecord(image) && typeof image.url === 'string',
  )
  const albumImage =
    isRecord(firstImage) && typeof firstImage.url === 'string' ? firstImage.url : undefined

  return { id: item.id, uri: item.uri, name: item.name, artists, albumImage }
}

function readTracks(payload: unknown): SearchTrack[] | null {
  if (!isRecord(payload) || !isRecord(payload.tracks) || !Array.isArray(payload.tracks.items)) {
    return null
  }

  return payload.tracks.items.flatMap((item): SearchTrack[] => {
    const track = readTrack(item)
    return track ? [track] : []
  })
}

function extractSpotifyTrackId(input: string): string | null {
  const uriMatch = input.match(/^spotify:track:([a-zA-Z0-9]{22})$/i)
  if (uriMatch) return uriMatch[1]

  let url: URL
  try {
    url = new URL(input)
  } catch {
    return null
  }
  if (
    (url.protocol !== 'https:' && url.protocol !== 'http:') ||
    url.hostname !== 'open.spotify.com'
  ) {
    return null
  }

  const segments = url.pathname.split('/').filter(Boolean)
  if (segments[0]?.startsWith('intl-')) segments.shift()
  if (segments.length !== 2 || segments[0] !== 'track') return null

  const id = segments[1]
  return /^[a-zA-Z0-9]{22}$/.test(id) ? id : null
}

function looksLikeSpotifyReference(input: string) {
  return /^spotify:/i.test(input) || /spotify\.com/i.test(input)
}

export async function GET(request: NextRequest) {
  try {
    if (!(await isSpotifyServerConnected())) {
      return NextResponse.json(
        { error: 'サービス管理者がSpotifyを接続してください' },
        { status: 401 },
      )
    }
    const accessToken = await getSpotifyAccessToken()

    const query = request.nextUrl.searchParams.get('q')?.trim() ?? ''
    if (!query || query.length > 200) {
      return NextResponse.json(
        { error: '曲名、アーティスト名またはSpotifyの曲URLを1〜200文字で入力してください' },
        { status: 400 },
      )
    }

    if (looksLikeSpotifyReference(query)) {
      const trackId = extractSpotifyTrackId(query)
      if (!trackId) {
        return NextResponse.json(
          {
            error:
              '有効なSpotifyトラックURLまたはURIを入力してください（例：https://open.spotify.com/track/...）',
          },
          { status: 400 },
        )
      }

      const spotifyResponse = await fetch(
        `https://api.spotify.com/v1/tracks/${encodeURIComponent(trackId)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        },
      )
      if (!spotifyResponse.ok) {
        if (spotifyResponse.status === 404) {
          return NextResponse.json(
            { error: '指定されたSpotifyの曲が見つかりませんでした。URLまたはIDを確認してください。' },
            { status: 404 },
          )
        }
        const details = await spotifyResponse.text()
        return NextResponse.json(
          {
            error: `Spotifyから曲の詳細を取得できませんでした (${spotifyResponse.status}): ${details.slice(0, 300)}`,
          },
          { status: 502 },
        )
      }

      const track = readTrack(await spotifyResponse.json())
      if (!track) {
        return NextResponse.json(
          { error: 'Spotifyから正しい曲情報を受け取れませんでした' },
          { status: 502 },
        )
      }

      return NextResponse.json(
        { tracks: [track] },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    }

    const searchUrl = new URL('https://api.spotify.com/v1/search')
    searchUrl.search = new URLSearchParams({
      q: query,
      type: 'track',
      limit: '10',
    }).toString()
    const spotifyResponse = await fetch(searchUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!spotifyResponse.ok) {
      const details = await spotifyResponse.text()
      return NextResponse.json(
        {
          error: `Spotifyの曲検索に失敗しました (${spotifyResponse.status}): ${details.slice(0, 300)}`,
        },
        { status: 502 },
      )
    }

    const payload: unknown = await spotifyResponse.json()
    const tracks = readTracks(payload)
    if (!tracks) {
      return NextResponse.json(
        { error: 'Spotifyから正しい検索結果を受け取れませんでした' },
        { status: 502 },
      )
    }

    return NextResponse.json({ tracks }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spotifyの曲検索に失敗しました'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
