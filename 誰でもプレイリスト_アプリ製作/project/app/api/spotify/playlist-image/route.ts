import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyAccessToken,
  isSpotifyServerConnected,
} from '@/lib/spotify-auth'
import { updateStoredPlaylistThumbnail } from '@/lib/playlist-store'
import {
  fetchSpotifyPlaylistImage,
  SpotifyPlaylistApiError,
} from '@/lib/spotify-playlists'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const playlistId = request.nextUrl.searchParams.get('playlistId') ?? ''
  if (!/^[A-Za-z0-9]+$/.test(playlistId)) {
    return NextResponse.json(
      { error: 'SpotifyプレイリストIDが正しくありません' },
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
    const imageUrl = await fetchSpotifyPlaylistImage(playlistId, accessToken)
    if (imageUrl) {
      await updateStoredPlaylistThumbnail(playlistId, imageUrl)
    }
    return NextResponse.json(
      { playlistId, imageUrl },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const status = error instanceof SpotifyPlaylistApiError ? 502 : 500
    const message =
      error instanceof Error ? error.message : 'Spotifyプレイリスト画像を取得できませんでした'
    return NextResponse.json({ error: message }, { status })
  }
}
