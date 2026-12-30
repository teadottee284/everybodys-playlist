export type SpotifyPlaylistTrack = {
  id: string
  uri: string
  name: string
  artists: string[]
  albumImage?: string
}

export type SpotifyPlaylistItem = {
  position: number
  track: SpotifyPlaylistTrack
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getSpotifyErrorDetail(details: string) {
  try {
    const payload: unknown = JSON.parse(details)
    if (isRecord(payload) && isRecord(payload.error)) {
      if (typeof payload.error.message === 'string') {
        return payload.error.message.slice(0, 200)
      }
    }
  } catch {
    return details.trim().replace(/\s+/g, ' ').slice(0, 200)
  }
  return ''
}

function getSpotifyErrorGuidance(status: number) {
  if (status === 401) {
    return 'Spotifyの認証が無効です。オーナーアカウントを再接続してください。'
  }
  if (status === 403) {
    return 'Spotify Web APIはプレイリストの曲一覧を所有者または共同編集者に制限しています。公開URLだけでは取得できません。オーナーがそのプレイリストの共同編集者として参加しているか確認してください。'
  }
  if (status === 404) {
    return 'プレイリストが見つからないか、Spotify Web APIから取得できません。URL・公開設定を確認してください。Spotify公式やアルゴリズム生成のプレイリストにはAPI制限がある場合があります。'
  }
  if (status === 429) {
    return 'Spotify APIの利用が集中しています。少し待ってから再試行してください。'
  }
  if (status === 400) {
    return 'Spotifyがリクエストを受け付けませんでした。プレイリストIDと市場・コンテンツの利用可否を確認してください。'
  }
  return ''
}

export class SpotifyPlaylistApiError extends Error {
  readonly spotifyStatus: number
  readonly responseStatus: number

  constructor(operation: string, status: number, details: string) {
    const guidance = getSpotifyErrorGuidance(status)
    const detail = getSpotifyErrorDetail(details)
    super(
      `${operation} (${status}): ${guidance || 'Spotify APIからエラーが返されました'}${
        detail ? ` Spotifyの詳細: ${detail}` : ''
      }`,
    )
    this.name = 'SpotifyPlaylistApiError'
    this.spotifyStatus = status
    this.responseStatus = [400, 401, 403, 404, 429].includes(status) ? status : 502
  }
}

export function parseSpotifyTrack(value: unknown): SpotifyPlaylistTrack | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.uri !== 'string' ||
    typeof value.name !== 'string' ||
    !Array.isArray(value.artists) ||
    value.is_local === true ||
    (value.type !== undefined && value.type !== 'track')
  ) {
    return null
  }
  const uriTrackId = /^spotify:track:([A-Za-z0-9]+)$/.exec(value.uri)?.[1]
  if (!uriTrackId || uriTrackId !== value.id) return null

  const artists = value.artists.flatMap((artist): string[] =>
    isRecord(artist) && typeof artist.name === 'string' ? [artist.name] : [],
  )
  const album = isRecord(value.album) ? value.album : null
  const images = album && Array.isArray(album.images) ? album.images : []
  const image = images.find(
    (candidate) => isRecord(candidate) && typeof candidate.url === 'string',
  )
  const albumImage =
    isRecord(image) && typeof image.url === 'string' ? image.url : undefined

  return { id: value.id, uri: value.uri, name: value.name, artists, albumImage }
}

export function parseSpotifyPlaylistId(input: string): string | null {
  const value = input.trim()
  if (/^[A-Za-z0-9]+$/.test(value)) return value

  const spotifyUri = /^spotify:playlist:([A-Za-z0-9]+)(?:\?[^\s]*)?$/.exec(value)
  if (spotifyUri) {
    return spotifyUri[1]
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    !['open.spotify.com', 'www.open.spotify.com'].includes(url.hostname)
  ) {
    return null
  }

  const segments = url.pathname.split('/').filter(Boolean)
  const playlistIndex = segments.indexOf('playlist')
  const id = playlistIndex >= 0 ? segments[playlistIndex + 1] : undefined
  return id && /^[A-Za-z0-9]+$/.test(id) ? id : null
}

export async function fetchSpotifyPlaylistTracks(
  playlistId: string,
  accessToken: string,
): Promise<SpotifyPlaylistTrack[]> {
  const items = await fetchSpotifyPlaylistItems(playlistId, accessToken)
  return items.map(({ track }) => track)
}

export async function fetchSpotifyPlaylistItems(
  playlistId: string,
  accessToken: string,
): Promise<SpotifyPlaylistItem[]> {
  const pageSize = 50
  const playlistItems: SpotifyPlaylistItem[] = []
  let offset = 0

  while (true) {
    const url = new URL(
      `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/items`,
    )
    url.search = new URLSearchParams({
      limit: String(pageSize),
      offset: String(offset),
      market: 'JP',
      additional_types: 'track',
    }).toString()

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!response.ok) {
      throw new SpotifyPlaylistApiError(
        'Spotifyプレイリストの曲を取得できませんでした',
        response.status,
        await response.text(),
      )
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      throw new Error('Spotifyプレイリストのレスポンスを読み取れません')
    }
    if (!isRecord(payload) || !Array.isArray(payload.items)) {
      throw new Error('Spotifyプレイリストの曲一覧の形式が正しくありません')
    }

    for (const [index, entry] of payload.items.entries()) {
      if (!isRecord(entry)) continue
      const track =
        (isRecord(entry.item) && entry.item) ||
        (isRecord(entry.track) && entry.track) ||
        entry
      const parsed = parseSpotifyTrack(track)
      if (parsed) {
        playlistItems.push({ position: offset + index, track: parsed })
      }
    }

    if (payload.items.length === 0) break
    offset += payload.items.length
    if (payload.next === null) break
    if (typeof payload.next !== 'string' && payload.items.length < pageSize) break
  }

  return playlistItems
}

export async function fetchSpotifyPlaylistSnapshot(
  playlistId: string,
  accessToken: string,
): Promise<string> {
  const url = new URL(
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}`,
  )
  url.searchParams.set('fields', 'snapshot_id')
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })
  if (!response.ok) {
    throw new SpotifyPlaylistApiError(
      'Spotifyプレイリストの状態を取得できませんでした',
      response.status,
      await response.text(),
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('Spotifyプレイリストの状態を読み取れません')
  }
  if (!isRecord(payload) || typeof payload.snapshot_id !== 'string') {
    throw new Error('Spotifyプレイリストの状態の形式が正しくありません')
  }
  return payload.snapshot_id
}

export async function fetchSpotifyPlaylistImage(
  playlistId: string,
  accessToken: string,
): Promise<string | null> {
  const url = new URL(
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}`,
  )
  url.searchParams.set('fields', 'images')
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })
  if (response.status === 404) return null
  if (!response.ok) {
    throw new SpotifyPlaylistApiError(
      'Spotifyプレイリストの画像を取得できませんでした',
      response.status,
      await response.text(),
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('Spotifyプレイリスト画像のレスポンスを読み取れません')
  }
  if (!isRecord(payload)) {
    throw new Error('Spotifyプレイリスト画像の形式が正しくありません')
  }
  if (!Array.isArray(payload.images)) return null

  for (const image of payload.images) {
    if (!isRecord(image) || typeof image.url !== 'string') continue
    try {
      const imageUrl = new URL(image.url)
      if (imageUrl.protocol === 'https:' || imageUrl.protocol === 'http:') {
        return imageUrl.toString()
      }
    } catch {
      continue
    }
  }
  return null
}
