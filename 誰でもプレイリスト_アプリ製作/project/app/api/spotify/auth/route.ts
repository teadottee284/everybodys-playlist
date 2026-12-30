import { NextRequest, NextResponse } from 'next/server'
import {
  createSpotifyOAuthState,
  getSpotifyCanonicalOrigin,
  getSpotifyConfig,
  SPOTIFY_STATE_COOKIE,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const config = getSpotifyConfig()
    const canonicalOrigin = getSpotifyCanonicalOrigin()
    if (!canonicalOrigin) {
      throw new Error('SPOTIFY_REDIRECT_URIが設定されていません')
    }
    const requestHost = request.headers.get('host')
    const requestOrigin = requestHost
      ? new URL(`${request.nextUrl.protocol}//${requestHost}`).origin
      : request.nextUrl.origin
    if (requestOrigin !== canonicalOrigin) {
      return NextResponse.redirect(new URL('/api/spotify/auth', canonicalOrigin))
    }

    const state = createSpotifyOAuthState()
    const authorizeUrl = new URL('https://accounts.spotify.com/authorize')
    authorizeUrl.search = new URLSearchParams({
      client_id: config.clientId,
      response_type: 'code',
      redirect_uri: config.redirectUri,
      scope:
        'playlist-modify-public playlist-modify-private playlist-read-private playlist-read-collaborative',
      state,
      show_dialog: 'true',
    }).toString()

    const response = NextResponse.redirect(authorizeUrl)
    response.cookies.set(SPOTIFY_STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/spotify/callback',
      maxAge: 600,
    })
    return response
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Spotify認証を開始できませんでした'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
