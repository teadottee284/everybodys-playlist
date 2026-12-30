import { NextRequest, NextResponse } from 'next/server'
import {
  createSpotifyOwnerSessionToken,
  getSpotifyConfig,
  matchesSpotifyOAuthState,
  saveSpotifyTokenStore,
  SPOTIFY_OWNER_COOKIE,
  SPOTIFY_STATE_COOKIE,
  type SpotifyTokenStore,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

function redirectToApp(request: NextRequest, result: string, reason?: string) {
  const destination = new URL('/', request.url)
  destination.searchParams.set('spotify', result)
  if (reason) destination.searchParams.set('reason', reason)

  const response = NextResponse.redirect(destination)
  response.cookies.set(SPOTIFY_STATE_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/spotify/callback',
    maxAge: 0,
  })
  return response
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const state = params.get('state')
  const cookieState = request.cookies.get(SPOTIFY_STATE_COOKIE)?.value
  if (!state || !cookieState || !matchesSpotifyOAuthState(state, cookieState)) {
    return redirectToApp(request, 'error', 'invalid_state')
  }
  if (params.has('error')) {
    return redirectToApp(request, 'error', 'authorization_denied')
  }

  const code = params.get('code')
  if (!code) return redirectToApp(request, 'error', 'missing_code')

  try {
    const config = getSpotifyConfig()
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${config.clientId}:${config.clientSecret}`,
        ).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: config.redirectUri,
      }),
      cache: 'no-store',
    })
    const tokenPayload: unknown = await tokenResponse.json()
    if (!tokenResponse.ok) {
      const reason =
        isRecord(tokenPayload) && typeof tokenPayload.error_description === 'string'
          ? tokenPayload.error_description
          : `HTTP ${tokenResponse.status}`
      console.error('Spotify token exchange failed:', reason)
      return redirectToApp(request, 'error', 'token_exchange')
    }

    if (
      !isRecord(tokenPayload) ||
      typeof tokenPayload.access_token !== 'string' ||
      typeof tokenPayload.refresh_token !== 'string' ||
      typeof tokenPayload.expires_in !== 'number'
    ) {
      console.error('Spotify token exchange returned an invalid response')
      return redirectToApp(request, 'error', 'invalid_token_response')
    }

    const ownerSessionToken = createSpotifyOwnerSessionToken()
    const tokenStore: SpotifyTokenStore = {
      accessToken: tokenPayload.access_token,
      refreshToken: tokenPayload.refresh_token,
      expiresAt: Date.now() + tokenPayload.expires_in * 1000,
      ownerSessionToken,
    }
    await saveSpotifyTokenStore(tokenStore)

    const response = redirectToApp(request, 'connected')
    response.cookies.set(SPOTIFY_OWNER_COOKIE, ownerSessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })
    return response
  } catch (error) {
    console.error('Spotify OAuth callback failed:', error)
    return redirectToApp(
      request,
      'error',
      error instanceof Error && error.message.includes('環境変数')
        ? 'configuration'
        : 'callback_failed',
    )
  }
}
