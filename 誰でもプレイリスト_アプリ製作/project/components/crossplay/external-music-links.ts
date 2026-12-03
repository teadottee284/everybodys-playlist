import type { ServiceId, Song } from './data'

export function buildServiceSearchUrl(
  serviceId: ServiceId,
  query: string,
): string {
  const encoded = encodeURIComponent(query.trim())

  switch (serviceId) {
    case 'spotify':
      return `https://open.spotify.com/search/${encoded}`
    case 'apple-music':
      return `https://music.apple.com/jp/search?term=${encoded}`
    case 'youtube-music':
      return `https://music.youtube.com/search?q=${encoded}`
  }
}

export function buildPlaylistLaunchUrl(
  serviceId: ServiceId,
  playlistTitle: string,
  songs: Song[],
): string {
  const leadSong = songs[0]
  const query = leadSong
    ? `${leadSong.title} ${leadSong.artist}`
    : playlistTitle

  return buildServiceSearchUrl(serviceId, query)
}