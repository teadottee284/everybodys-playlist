import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyAccessToken,
  getSpotifyCanonicalOrigin,
  getSpotifyMissingEnvironmentVariables,
  isSpotifyConfigured,
  isSpotifyOwnerConnected,
  isSpotifyServerConnected,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const missingEnvironmentVariables = getSpotifyMissingEnvironmentVariables()
    const configured = isSpotifyConfigured()
    const canonicalOrigin = configured ? getSpotifyCanonicalOrigin() : null
    let connected = false
    let connectionError: string | null = null

    if (!configured) {
      connectionError = `Spotify環境変数が設定されていません: ${missingEnvironmentVariables.join(', ')}`
    } else {
      try {
        if (await isSpotifyServerConnected()) {
          await getSpotifyAccessToken()
          connected = true
        } else {
          connectionError = 'ホスト側でSpotifyを接続してください。'
        }
      } catch (error) {
        connectionError =
          error instanceof Error
            ? error.message
            : 'ホスト側のSpotify連携を確認できませんでした。'
      }
    }
    const ownerConnected =
      configured && connected && (await isSpotifyOwnerConnected(request))

    return NextResponse.json(
      {
        configured,
        connected,
        ownerConnected,
        error: connectionError,
        canonicalOrigin,
        missingEnvironmentVariables,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Spotify接続状態を確認できませんでした'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
