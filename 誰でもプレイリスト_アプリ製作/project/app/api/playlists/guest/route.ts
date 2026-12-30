import { NextRequest, NextResponse } from 'next/server'
import { getStoredPlaylists } from '@/lib/playlist-store'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const shareToken = request.nextUrl.searchParams.get('share') ?? ''
  if (!/^[A-Fa-f0-9]{48}$/.test(shareToken)) {
    return NextResponse.json(
      { error: '共有リンクが正しくありません' },
      { status: 400 },
    )
  }

  try {
    const playlist = (await getStoredPlaylists()).find(
      (item) => item.guestShareToken === shareToken,
    )
    if (!playlist) {
      return NextResponse.json(
        { error: '共有プレイリストが見つかりません。リンクを確認してください。' },
        { status: 404 },
      )
    }
    return NextResponse.json(
      { playlist },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '共有プレイリストを読み込めませんでした'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
