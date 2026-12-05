import type { ServiceId, Song } from './data'

export function buildServiceSearchUrl(
  serviceId: ServiceId | string,
  query: string,
): string {
  const encoded = encodeURIComponent(query.trim())

  switch (serviceId) {
    case 'spotify':
      return `https://open.spotify.com/search/${encoded}`
    case 'apple-music':
    case 'apple':
      return `https://music.apple.com/search?term=${encoded}`
    case 'youtube-music':
    case 'youtube':
      return `https://music.youtube.com/search?q=${encoded}`
    default:
      return `https://www.google.com/search?q=${encoded}`
  }
}

export function buildPlaylistLaunchUrl(
  serviceId: ServiceId | string,
  playlistTitle: string,
  songs: Song[],
): string {
  const trimmedTitle = playlistTitle.trim()
  if (trimmedTitle) {
    return buildServiceSearchUrl(serviceId, trimmedTitle)
  }

  const leadSong = songs[0]
  const fallbackQuery = leadSong
    ? `${leadSong.title} ${leadSong.artist}`
    : ''

  return buildServiceSearchUrl(serviceId, fallbackQuery)
}