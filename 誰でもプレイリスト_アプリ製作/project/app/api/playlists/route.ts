import { NextRequest, NextResponse } from 'next/server'
import { deleteStoredPlaylist, getStoredPlaylists } from '@/lib/playlist-store'
import {
  isSameOriginRequest,
  isSpotifyOwnerConnected,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function GET(request: NextRequest) {
  try {
    const storedPlaylists = await getStoredPlaylists()
    const guestView =
      request.nextUrl.searchParams.get('audience') === 'guest'
    const ownerConnected =
      !guestView && (await isSpotifyOwnerConnected(request))
    const playlists = ownerConnected && !guestView
      ? storedPlaylists
      : storedPlaylists.filter((playlist) => playlist.isPublic !== false)
    return NextResponse.json(
      { playlists },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'プレイリストを読み込めませんでした'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: '同じサイトからのリクエストのみ許可されています' },
      { status: 403 },
    )
  }
  if (!(await isSpotifyOwnerConnected(request))) {
    return NextResponse.json(
      { error: 'プレイリストの管理にはオーナー接続が必要です' },
      { status: 401 },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'リクエストのJSONが正しくありません' }, { status: 400 })
  }
  if (!isRecord(payload) || typeof payload.id !== 'string' || !payload.id.trim()) {
    return NextResponse.json({ error: 'プレイリストIDが必要です' }, { status: 400 })
  }

  try {
    const deleted = await deleteStoredPlaylist(payload.id)
    return NextResponse.json({ deleted })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'プレイリストを削除できませんでした'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
