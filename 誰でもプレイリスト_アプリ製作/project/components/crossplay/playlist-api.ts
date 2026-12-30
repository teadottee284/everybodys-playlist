import type { Song } from './data'

export type PlaylistItemAction =
  | { action: 'refresh' }
  | { action: 'remove'; songId: string; syncSpotify: boolean }
  | { action: 'move'; songId: string; direction: 'up' | 'down' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isSong(value: unknown): value is Song {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.artist === 'string' &&
    typeof value.addedBy === 'string' &&
    isRecord(value.art) &&
    typeof value.art.from === 'string' &&
    typeof value.art.to === 'string' &&
    typeof value.art.emoji === 'string' &&
    (value.spotifyTrackId === undefined ||
      typeof value.spotifyTrackId === 'string') &&
    (value.spotifyTrackUri === undefined ||
      typeof value.spotifyTrackUri === 'string') &&
    (value.spotifyAlbumImageUrl === undefined ||
      typeof value.spotifyAlbumImageUrl === 'string')
  )
}

export async function requestPlaylistItemAction(
  playlistId: string,
  action: PlaylistItemAction,
): Promise<Song[]> {
  const response = await fetch('/api/spotify/playlist-items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playlistId, ...action }),
  })
  const payload: unknown = await response.json()
  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === 'string'
        ? payload.error
        : 'プレイリストを更新できませんでした'
    throw new Error(message)
  }
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.songs) ||
    !payload.songs.every(isSong)
  ) {
    throw new Error('プレイリストの更新結果の形式が正しくありません')
  }
  return payload.songs
}
