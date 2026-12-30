import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyAccessToken,
  isSpotifyServerConnected,
} from '@/lib/spotify-auth'
import {
  fetchSpotifyPlaylistTracks,
  parseSpotifyPlaylistId,
  SpotifyPlaylistApiError,
} from '@/lib/spotify-playlists'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const input = request.nextUrl.searchParams.get('playlist') ?? ''
  const playlistId = parseSpotifyPlaylistId(input)
  if (!playlistId) {
    return NextResponse.json(
      { error: 'SpotifyプレイリストのURLまたはIDを確認してください' },
      { status: 400 },
    )
  }

  try {
    if (!(await isSpotifyServerConnected())) {
      return NextResponse.json(
        { error: 'サービス管理者がSpotifyを接続してください' },
        { status: 401 },
      )
    }
    const accessToken = await getSpotifyAccessToken()
    const tracks = await fetchSpotifyPlaylistTracks(playlistId, accessToken)
    return NextResponse.json(
      { sourcePlaylistId: playlistId, tracks },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const status = error instanceof SpotifyPlaylistApiError
      ? error.responseStatus
      : 500
    const message =
      error instanceof Error ? error.message : 'Spotifyプレイリストを読み込めませんでした'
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
