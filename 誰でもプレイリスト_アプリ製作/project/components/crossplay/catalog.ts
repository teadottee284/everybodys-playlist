import type { Art, ServiceId, Song } from './data'

export type CatalogSong = { key: string; title: string; artist: string; art: Art }

export const CATALOG: CatalogSong[] = [
  { key: 'doraemon', title: 'ドラえもんのうた', artist: '大杉久美子', art: { from: '#3FA9F5', to: '#B8E3FF', emoji: '🔔' } },
  { key: 'doraemon-gen', title: 'ドラえもん', artist: '星野源', art: { from: '#06B6D4', to: '#BAE6FD', emoji: '🔔' } },
  { key: 'paprika', title: 'パプリカ', artist: 'Foorin', art: { from: '#2563EB', to: '#FFD3DC', emoji: '🫑' } },
  { key: 'marigold', title: 'マリーゴールド', artist: 'あいみょん', art: { from: '#BAE6FD', to: '#1D9BF0', emoji: '🌼' } },
  { key: 'idol', title: 'アイドル', artist: 'YOASOBI', art: { from: '#7B5CFF', to: '#06B6D4', emoji: '⭐' } },
  { key: 'yoru', title: '夜に駆ける', artist: 'YOASOBI', art: { from: '#1E293B', to: '#7B5CFF', emoji: '🌃' } },
  { key: 'sanpo', title: 'さんぽ', artist: '井上あずみ', art: { from: '#06B6D4', to: '#C8F5EF', emoji: '🚶' } },
  { key: 'totoro', title: 'となりのトトロ', artist: '井上あずみ', art: { from: '#06B6D4', to: '#7ED957', emoji: '🌳' } },
  { key: 'mixnuts', title: 'ミックスナッツ', artist: 'Official髭男dism', art: { from: '#1E293B', to: '#5B5F97', emoji: '🥜' } },
  { key: 'yuuki', title: '勇気100%', artist: '光GENJI', art: { from: '#2563EB', to: '#06B6D4', emoji: '💪' } },
  { key: 'niji', title: 'にじ', artist: '新沢としひこ', art: { from: '#2563EB', to: '#BAE6FD', emoji: '🌈' } },
  { key: 'bbb', title: 'Bling-Bang-Bang-Born', artist: 'Creepy Nuts', art: { from: '#1E293B', to: '#2563EB', emoji: '🔥' } },
  { key: 'hanamizuki', title: 'ハナミズキ', artist: '一青窈', art: { from: '#FFD3DC', to: '#2563EB', emoji: '🌺' } },
  { key: 'kirakira', title: 'きらきらぼし', artist: 'どうよう', art: { from: '#1E293B', to: '#BAE6FD', emoji: '✨' } },
  { key: 'birthday', title: 'ハッピーバースデー', artist: 'みんなのうた', art: { from: '#BAE6FD', to: '#2563EB', emoji: '🎂' } },
  { key: 'jenka', title: 'ジェンカ', artist: 'みんなのうた', art: { from: '#BAE6FD', to: '#06B6D4', emoji: '💃' } },
]

const RESULT_LABEL: Record<ServiceId, string> = {
  spotify: 'シングル',
  apple: 'アルバム',
  youtube: 'ミュージックビデオ',
}

export type SearchResult = CatalogSong & { service: ServiceId; label: string }

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, '')

export function searchCatalog(service: ServiceId, title: string, artist: string): SearchResult[] {
  const t = normalize(title)
  const a = normalize(artist)
  const matches = CATALOG.filter((song) => {
    const okTitle = !t || normalize(song.title).includes(t)
    const okArtist = !a || normalize(song.artist).includes(a)
    return okTitle && okArtist
  })
  const ordered = service === 'apple' ? [...matches].reverse() : service === 'youtube' ? [...matches.slice(1), ...matches.slice(0, 1)] : matches
  return ordered.map((song) => ({ ...song, service, label: RESULT_LABEL[service] }))
}

export type StreamingPlaylist = {
  id: string
  service: ServiceId
  title: string
  owner: string
  url: string
  art: Art
  songKeys: string[]
}

export const STREAMING_PLAYLISTS: StreamingPlaylist[] = [
  {
    id: 'sp1',
    service: 'spotify',
    title: 'げんきが でる こどもきょく',
    owner: 'Spotify',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXkids01',
    art: { from: '#1DB954', to: '#BAE6FD', emoji: '🌞' },
    songKeys: ['paprika', 'yuuki', 'doraemon-gen', 'niji', 'jenka', 'birthday'],
  },
  {
    id: 'sp2',
    service: 'spotify',
    title: 'ドライブ ファミリートップス',
    owner: 'Spotify',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXdrive02',
    art: { from: '#1DB954', to: '#06B6D4', emoji: '🚗' },
    songKeys: ['marigold', 'idol', 'mixnuts', 'bbb', 'hanamizuki'],
  },
  {
    id: 'am1',
    service: 'apple',
    title: 'ジブリ と どうよう',
    owner: 'Apple Music',
    url: 'https://music.apple.com/jp/playlist/pl.kids-ghibli',
    art: { from: '#FA2D48', to: '#FFD3DC', emoji: '🌳' },
    songKeys: ['sanpo', 'totoro', 'kirakira', 'doraemon'],
  },
  {
    id: 'am2',
    service: 'apple',
    title: 'いま にんきの J-POP',
    owner: 'Apple Music',
    url: 'https://music.apple.com/jp/playlist/pl.jpop-now',
    art: { from: '#FA2D48', to: '#7B5CFF', emoji: '⭐' },
    songKeys: ['idol', 'yoru', 'bbb', 'mixnuts', 'marigold'],
  },
  {
    id: 'yt1',
    service: 'youtube',
    title: 'みんなで おどろう ダンスきょく',
    owner: 'YouTube Music',
    url: 'https://music.youtube.com/playlist?list=PLdance03',
    art: { from: '#FF0000', to: '#BAE6FD', emoji: '🕺' },
    songKeys: ['paprika', 'jenka', 'bbb', 'yuuki', 'idol', 'doraemon-gen'],
  },
  {
    id: 'yt2',
    service: 'youtube',
    title: 'おやすみ まえの やさしい きょく',
    owner: 'YouTube Music',
    url: 'https://music.youtube.com/playlist?list=PLsleep04',
    art: { from: '#FF0000', to: '#1E293B', emoji: '🌙' },
    songKeys: ['kirakira', 'hanamizuki', 'totoro', 'sanpo'],
  },
]

export function playlistSongs(playlist: StreamingPlaylist): CatalogSong[] {
  return playlist.songKeys.map((k) => CATALOG.find((s) => s.key === k)!).filter(Boolean)
}

export function detectServiceFromUrl(url: string): ServiceId | null {
  if (/spotify\.com/.test(url)) return 'spotify'
  if (/music\.apple\.com/.test(url)) return 'apple'
  if (/youtube\.com|youtu\.be/.test(url)) return 'youtube'
  return null
}

export function toSong(song: CatalogSong, addedBy: string, suffix: string | number): Song {
  return { id: `s-${Date.now()}-${suffix}`, title: song.title, artist: song.artist, addedBy, art: song.art }
}
