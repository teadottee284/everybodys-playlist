export type ServiceId = 'spotify' | 'apple' | 'youtube'
export type ServiceUrls = Partial<Record<ServiceId, string>>
export type ServiceUrlInputs = Record<ServiceId, string>

export function getServiceUrlInputs(serviceUrls?: ServiceUrls): ServiceUrlInputs {
  return {
    spotify: serviceUrls?.spotify ?? '',
    apple: serviceUrls?.apple ?? '',
    youtube: serviceUrls?.youtube ?? '',
  }
}

export type Service = {
  id: ServiceId
  name: string
  color: string
}

export const SERVICES: Service[] = [
  { id: 'spotify', name: 'Spotify', color: '#1DB954' },
  { id: 'apple', name: 'Apple Music', color: '#FA2D48' },
  { id: 'youtube', name: 'YouTube Music', color: '#FF0000' },
]

export function getService(id: ServiceId) {
  return SERVICES.find((s) => s.id === id)!
}

export type Art = { from: string; to: string; emoji: string }

export type Song = {
  id: string
  title: string
  artist: string
  addedBy: string
  art: Art
  spotifyTrackId?: string
  spotifyTrackUri?: string
  spotifyAlbumImageUrl?: string
}

export type PlaylistCreateInput = {
  title: string
  description: string
  isPublic: boolean
  creator: string
}

export type Playlist = {
  id: string
  title: string
  creator: string
  cover: Art
  description?: string
  isPublic?: boolean
  createdAt?: string
  spotifyThumbnailUrl?: string
  customThumbnail?: string
  serviceUrls?: ServiceUrls
  spotifyPlaylistId?: string
  guestShareToken?: string
  songs: Song[]
}

export function getSpotifyPlaylistId(playlist: Pick<Playlist, 'spotifyPlaylistId' | 'serviceUrls'>) {
  if (playlist.spotifyPlaylistId && /^[A-Za-z0-9]+$/.test(playlist.spotifyPlaylistId)) {
    return playlist.spotifyPlaylistId
  }

  const serviceUrl = playlist.serviceUrls?.spotify
  if (!serviceUrl) return undefined

  try {
    const url = new URL(serviceUrl)
    if (!['open.spotify.com', 'www.open.spotify.com'].includes(url.hostname)) {
      return undefined
    }
    const segments = url.pathname.split('/').filter(Boolean)
    const playlistIndex = segments.indexOf('playlist')
    const playlistId = playlistIndex >= 0 ? segments[playlistIndex + 1] : undefined
    return playlistId && /^[A-Za-z0-9]+$/.test(playlistId) ? playlistId : undefined
  } catch {
    return undefined
  }
}

export function normalizeServiceUrls(
  values: ServiceUrlInputs,
): ServiceUrls | null | undefined {
  const serviceUrls: ServiceUrls = {}

  for (const service of SERVICES) {
    const value = values[service.id].trim()
    if (!value) continue

    if (!/^https?:\/\//i.test(value)) return null

    try {
      const url = new URL(value)
      if (!url.hostname || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
        return null
      }
    } catch {
      return null
    }

    serviceUrls[service.id] = value
  }

  return Object.keys(serviceUrls).length > 0 ? serviceUrls : undefined
}

export const PRESET_THUMBNAILS: { id: string; label: string; url: string }[] = [
  {
    id: 'preset-blue-wave',
    label: 'あおの なみ',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%25" stop-color="%232563EB"/><stop offset="100%25" stop-color="%2306B6D4"/></linearGradient></defs><rect width="240" height="240" rx="120" fill="url(%23g)"/><path d="M20 145 Q70 110 120 145 T220 145 L220 240 L20 240 Z" fill="%23EFF6FF" fill-opacity="0.35"/><circle cx="120" cy="120" r="14" fill="%23FFFFFF"/></svg>',
  },
  {
    id: 'preset-sky-ring',
    label: 'そらの リング',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" rx="120" fill="%23EFF6FF"/><circle cx="120" cy="120" r="78" fill="none" stroke="%232563EB" stroke-width="18"/><circle cx="120" cy="120" r="42" fill="none" stroke="%2306B6D4" stroke-width="12"/><circle cx="120" cy="120" r="12" fill="%231E293B"/></svg>',
  },
  {
    id: 'preset-night-cyan',
    label: 'よるの シアン',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" rx="120" fill="%231E293B"/><circle cx="120" cy="120" r="70" fill="none" stroke="%2306B6D4" stroke-width="10" stroke-dasharray="18 12"/><circle cx="120" cy="120" r="22" fill="%232563EB"/><circle cx="120" cy="120" r="8" fill="%23FFFFFF"/></svg>',
  },
]

export const SAMPLE_PLAYLISTS: Playlist[] = [
  {
    id: 'p1',
    title: 'かぞくの ドライブ きょく',
    creator: 'はるくん',
    cover: { from: '#2563EB', to: '#BAE6FD', emoji: '🚗' },
    songs: [
      { id: 's1', title: 'マリーゴールド', artist: 'あいみょん', addedBy: 'ママ', art: { from: '#BAE6FD', to: '#1D9BF0', emoji: '🌼' } },
      { id: 's2', title: 'パプリカ', artist: 'Foorin', addedBy: 'そうた', art: { from: '#2563EB', to: '#DBEAFE', emoji: '🫑' } },
      { id: 's3', title: 'アイドル', artist: 'YOASOBI', addedBy: 'パパ', art: { from: '#3B82F6', to: '#06B6D4', emoji: '⭐' } },
      { id: 's4', title: 'さんぽ', artist: '井上あずみ', addedBy: 'はるくん', art: { from: '#06B6D4', to: '#CFFAFE', emoji: '🚶' } },
      { id: 's5', title: 'ミックスナッツ', artist: 'Official髭男dism', addedBy: 'おねえちゃん', art: { from: '#1E293B', to: '#1E40AF', emoji: '🥜' } },
    ],
  },
  {
    id: 'p2',
    title: '1ねん2くみ うんどうかい',
    creator: 'せんせい',
    cover: { from: '#06B6D4', to: '#BAE6FD', emoji: '🏃' },
    songs: [
      { id: 's6', title: 'ジェンカ', artist: 'みんなのうた', addedBy: 'せんせい', art: { from: '#BAE6FD', to: '#06B6D4', emoji: '💃' } },
      { id: 's7', title: '勇気100%', artist: '光GENJI', addedBy: 'ゆいちゃん', art: { from: '#1E40AF', to: '#06B6D4', emoji: '💪' } },
      { id: 's8', title: 'ドラえもん', artist: '星野源', addedBy: 'りく', art: { from: '#3FA9F5', to: '#B8E3FF', emoji: '🔔' } },
      { id: 's9', title: 'からだ☆ダンダン', artist: 'NHK', addedBy: 'あおい', art: { from: '#2563EB', to: '#BAE6FD', emoji: '🕺' } },
    ],
  },
  {
    id: 'p3',
    title: 'おやすみ まえの きょく',
    creator: 'ママ',
    cover: { from: '#1E293B', to: '#3B82F6', emoji: '🌙' },
    songs: [
      { id: 's10', title: 'きらきらぼし', artist: 'どうよう', addedBy: 'ママ', art: { from: '#1E293B', to: '#BAE6FD', emoji: '✨' } },
      { id: 's11', title: 'ゆりかごのうた', artist: 'どうよう', addedBy: 'おばあちゃん', art: { from: '#B8E3FF', to: '#3B82F6', emoji: '🧸' } },
      { id: 's12', title: 'さよならぼくたちのほいくえん', artist: 'みんなのうた', addedBy: 'はるくん', art: { from: '#DBEAFE', to: '#BAE6FD', emoji: '🌸' } },
    ],
  },
  {
    id: 'p4',
    title: 'なつやすみ キャンプ',
    creator: 'パパ',
    cover: { from: '#06B6D4', to: '#3FA9F5', emoji: '⛺' },
    songs: [
      { id: 's13', title: 'にじ', artist: '新沢としひこ', addedBy: 'パパ', art: { from: '#2563EB', to: '#BAE6FD', emoji: '🌈' } },
      { id: 's14', title: 'となりのトトロ', artist: '井上あずみ', addedBy: 'そうた', art: { from: '#06B6D4', to: '#0EA5E9', emoji: '🌳' } },
      { id: 's15', title: 'ハナミズキ', artist: '一青窈', addedBy: 'ママ', art: { from: '#DBEAFE', to: '#2563EB', emoji: '🌺' } },
      { id: 's16', title: 'Bling-Bang-Bang-Born', artist: 'Creepy Nuts', addedBy: 'おにいちゃん', art: { from: '#1E293B', to: '#2563EB', emoji: '🔥' } },
    ],
  },
]

export const COVER_PALETTE: Art[] = [
  { from: '#2563EB', to: '#BAE6FD', emoji: '🎶' },
  { from: '#06B6D4', to: '#BAE6FD', emoji: '🎸' },
  { from: '#3B82F6', to: '#2563EB', emoji: '🎤' },
  { from: '#1E293B', to: '#06B6D4', emoji: '🎹' },
  { from: '#BAE6FD', to: '#06B6D4', emoji: '🥁' },
]

export const SAMPLE_URLS = [
  'https://open.spotify.com/track/3n3Ppam7vgaVa1iaRUc9Lp',
  'https://music.apple.com/jp/album/1234567890?i=987654',
  'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
]