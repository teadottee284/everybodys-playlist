import { randomBytes, timingSafeEqual } from 'node:crypto'
import { chmod, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { NextRequest } from 'next/server'

export const SPOTIFY_STATE_COOKIE = 'spotify_oauth_state'
export const SPOTIFY_OWNER_COOKIE = 'spotify_owner_session'

type SpotifyConfig = {
  clientId: string
  clientSecret: string
  redirectUri: string
}

export type SpotifyTokenStore = {
  accessToken: string
  refreshToken: string
  expiresAt: number
  ownerSessionToken: string
}

const TOKEN_FILE = path.join(process.cwd(), '.spotify-token.json')

let accessTokenOperation: Promise<string> | null = null

export function getSpotifyMissingEnvironmentVariables() {
  const variables: Record<string, string | undefined> = {
    SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
    SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,
    SPOTIFY_REDIRECT_URI: process.env.SPOTIFY_REDIRECT_URI,
  }
  return Object.entries(variables)
    .filter(([, value]) => typeof value !== 'string' || value.trim().length === 0)
    .map(([name]) => name)
}

export function isSpotifyConfigured() {
  return getSpotifyMissingEnvironmentVariables().length === 0
}

export function getSpotifyCanonicalOrigin() {
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI
  if (!redirectUri?.trim()) return null

  let url: URL
  try {
    url = new URL(redirectUri)
  } catch {
    throw new Error('SPOTIFY_REDIRECT_URIは有効な絶対URLで指定してください')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('SPOTIFY_REDIRECT_URIはhttpまたはhttpsで指定してください')
  }

  return url.origin
}

export function getSpotifyConfig(): SpotifyConfig {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI } = process.env
  const missing = getSpotifyMissingEnvironmentVariables()

  if (missing.length > 0) {
    throw new Error(`Spotify環境変数が不足しています: ${missing.join(', ')}`)
  }

  return {
    clientId: SPOTIFY_CLIENT_ID!,
    clientSecret: SPOTIFY_CLIENT_SECRET!,
    redirectUri: SPOTIFY_REDIRECT_URI!,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isTokenStore(value: unknown): value is SpotifyTokenStore {
  return (
    isRecord(value) &&
    typeof value.accessToken === 'string' &&
    typeof value.refreshToken === 'string' &&
    typeof value.expiresAt === 'number' &&
    typeof value.ownerSessionToken === 'string'
  )
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && 'code' in error
}

async function readTokenStore(): Promise<SpotifyTokenStore | null> {
  let contents: string
  try {
    contents = await readFile(TOKEN_FILE, 'utf8')
  } catch (error) {
    if (isNodeError(error) && error.code === 'ENOENT') return null
    throw error
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(contents)
  } catch {
    throw new Error('SpotifyトークンファイルのJSONを読み取れません')
  }

  if (!isTokenStore(parsed)) {
    throw new Error('Spotifyトークンファイルの形式が正しくありません')
  }

  return parsed
}

async function writeTokenStore(store: SpotifyTokenStore) {
  const temporaryFile = `${TOKEN_FILE}.tmp`
  await writeFile(temporaryFile, JSON.stringify(store, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  })
  await chmod(temporaryFile, 0o600)
  await rename(temporaryFile, TOKEN_FILE)
}

function constantTimeEqual(first: string, second: string) {
  const firstBuffer = Buffer.from(first)
  const secondBuffer = Buffer.from(second)
  return (
    firstBuffer.length === secondBuffer.length &&
    timingSafeEqual(firstBuffer, secondBuffer)
  )
}

export async function isSpotifyOwnerConnected(request: NextRequest) {
  const store = await readTokenStore()
  const cookie = request.cookies.get(SPOTIFY_OWNER_COOKIE)?.value
  return Boolean(
    store &&
      cookie &&
      store.ownerSessionToken &&
      constantTimeEqual(cookie, store.ownerSessionToken),
  )
}

export async function isSpotifyServerConnected() {
  const store = await readTokenStore()
  return Boolean(store?.accessToken && store.refreshToken)
}

export async function getSpotifyOwnerAccessToken(request: NextRequest) {
  if (!(await isSpotifyOwnerConnected(request))) return null
  return getSpotifyAccessToken()
}

export function createSpotifyOAuthState() {
  return randomBytes(32).toString('hex')
}

export function createSpotifyOwnerSessionToken() {
  return randomBytes(32).toString('hex')
}

export function matchesSpotifyOAuthState(state: string, cookieState: string) {
  return constantTimeEqual(state, cookieState)
}

export function isSameOriginRequest(request: NextRequest) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (!origin || !host) return false

  const forwardedProtocol = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
  const protocol = forwardedProtocol || request.nextUrl.protocol.replace(/:$/, '')
  try {
    return origin === new URL(`${protocol}://${host}`).origin
  } catch {
    return false
  }
}

export async function saveSpotifyTokenStore(store: SpotifyTokenStore) {
  await writeTokenStore(store)
}

export async function getSpotifyAccessToken(): Promise<string> {
  if (!accessTokenOperation) {
    accessTokenOperation = loadOrRefreshAccessToken()
  }

  const operation = accessTokenOperation
  try {
    return await operation
  } finally {
    if (accessTokenOperation === operation) accessTokenOperation = null
  }
}

async function loadOrRefreshAccessToken() {
  const store = await readTokenStore()
  if (!store) {
    throw new Error('Spotifyオーナー認証がありません。Spotifyを接続してください')
  }
  if (store.expiresAt > Date.now() + 30_000) return store.accessToken

  const config = getSpotifyConfig()
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(
        `${config.clientId}:${config.clientSecret}`,
      ).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: store.refreshToken,
    }),
    cache: 'no-store',
  })
  const payload: unknown = await response.json()

  if (!response.ok) {
    const detail =
      isRecord(payload) && typeof payload.error_description === 'string'
        ? `: ${payload.error_description}`
        : ''
    throw new Error(`Spotifyトークンを更新できませんでした (${response.status})${detail}`)
  }

  if (
    !isRecord(payload) ||
    typeof payload.access_token !== 'string' ||
    typeof payload.expires_in !== 'number'
  ) {
    throw new Error('Spotifyトークン更新レスポンスの形式が正しくありません')
  }

  const refreshedStore: SpotifyTokenStore = {
    ...store,
    accessToken: payload.access_token,
    refreshToken:
      typeof payload.refresh_token === 'string' ? payload.refresh_token : store.refreshToken,
    expiresAt: Date.now() + payload.expires_in * 1000,
  }
  await writeTokenStore(refreshedStore)
  return refreshedStore.accessToken
}
