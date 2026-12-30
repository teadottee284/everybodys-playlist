import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Art, Playlist, Song } from '@/components/crossplay/data'

const PLAYLIST_STORE_FILE = path.join(process.cwd(), '.playlist-store.json')
const TEMP_PLAYLIST_STORE_FILE = `${PLAYLIST_STORE_FILE}.tmp`

let storeQueue: Promise<void> = Promise.resolve()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isArt(value: unknown): value is Art {
  return (
    isRecord(value) &&
    typeof value.from === 'string' &&
    typeof value.to === 'string' &&
    typeof value.emoji === 'string'
  )
}

function isSong(value: unknown): value is Song {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.artist === 'string' &&
    typeof value.addedBy === 'string' &&
    isArt(value.art) &&
    (value.spotifyTrackId === undefined ||
      typeof value.spotifyTrackId === 'string') &&
    (value.spotifyTrackUri === undefined ||
      typeof value.spotifyTrackUri === 'string') &&
    (value.spotifyAlbumImageUrl === undefined ||
      typeof value.spotifyAlbumImageUrl === 'string')
  )
}

function isServiceUrls(value: unknown) {
  return (
    isRecord(value) &&
    ['spotify', 'apple', 'youtube'].every(
      (key) => value[key] === undefined || typeof value[key] === 'string',
    )
  )
}

function isStoredPlaylist(value: unknown): value is Playlist {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.creator === 'string' &&
    isArt(value.cover) &&
    (value.description === undefined || typeof value.description === 'string') &&
    (value.isPublic === undefined || typeof value.isPublic === 'boolean') &&
    (value.createdAt === undefined ||
      (typeof value.createdAt === 'string' &&
        Number.isFinite(Date.parse(value.createdAt)))) &&
    (value.spotifyPlaylistId === undefined ||
      (typeof value.spotifyPlaylistId === 'string' &&
        /^[A-Za-z0-9]+$/.test(value.spotifyPlaylistId))) &&
    (value.serviceUrls === undefined || isServiceUrls(value.serviceUrls)) &&
    (value.spotifyThumbnailUrl === undefined ||
      typeof value.spotifyThumbnailUrl === 'string') &&
    (value.customThumbnail === undefined ||
      typeof value.customThumbnail === 'string') &&
    (value.guestShareToken === undefined ||
      (typeof value.guestShareToken === 'string' &&
        /^[A-Fa-f0-9]{48}$/.test(value.guestShareToken))) &&
    Array.isArray(value.songs) &&
    value.songs.every(isSong)
  )
}

function withStoreLock<T>(operation: () => Promise<T>): Promise<T> {
  const result = storeQueue.then(operation)
  storeQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

async function readPlaylistFile(): Promise<Playlist[]> {
  let contents: string
  try {
    contents = await readFile(PLAYLIST_STORE_FILE, 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return []
    }
    throw error
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(contents)
  } catch {
    throw new Error('プレイリスト保存ファイルのJSONを読み取れません')
  }
  if (!Array.isArray(parsed) || !parsed.every(isStoredPlaylist)) {
    throw new Error('プレイリスト保存ファイルの形式が正しくありません')
  }

  return parsed
}

async function writePlaylistFile(playlists: Playlist[]) {
  await writeFile(TEMP_PLAYLIST_STORE_FILE, JSON.stringify(playlists, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  })
  await rename(TEMP_PLAYLIST_STORE_FILE, PLAYLIST_STORE_FILE)
}

export function getStoredPlaylists() {
  return withStoreLock(readPlaylistFile)
}

export function saveStoredPlaylist(playlist: Playlist) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    if (
      playlists.some(
        (existing) =>
          existing.id === playlist.id ||
          (playlist.spotifyPlaylistId !== undefined &&
            existing.spotifyPlaylistId === playlist.spotifyPlaylistId),
      )
    ) {
      throw new Error('このSpotifyプレイリストはすでに保存されています')
    }

    await writePlaylistFile([playlist, ...playlists])
  })
}

export function ensureStoredPlaylist(playlist: Playlist) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const existingIndex = playlists.findIndex(
      (existing) =>
        existing.id === playlist.id ||
        (playlist.spotifyPlaylistId !== undefined &&
          existing.spotifyPlaylistId === playlist.spotifyPlaylistId),
    )

    if (existingIndex < 0) {
      await writePlaylistFile([playlist, ...playlists])
      return playlist.id
    }

    const existing = playlists[existingIndex]
    const updated: Playlist = {
      ...existing,
      description: existing.description ?? playlist.description,
      isPublic: existing.isPublic ?? playlist.isPublic,
      createdAt: existing.createdAt ?? playlist.createdAt,
      spotifyPlaylistId: existing.spotifyPlaylistId ?? playlist.spotifyPlaylistId,
      spotifyThumbnailUrl:
        existing.spotifyThumbnailUrl ?? playlist.spotifyThumbnailUrl,
      serviceUrls: existing.serviceUrls ?? playlist.serviceUrls,
      guestShareToken: existing.guestShareToken ?? playlist.guestShareToken,
      songs: existing.songs.length > 0 ? existing.songs : playlist.songs,
    }
    const updatedPlaylists = [...playlists]
    updatedPlaylists[existingIndex] = updated
    await writePlaylistFile(updatedPlaylists)
    return existing.id
  })
}

export function appendStoredSpotifySongs(spotifyPlaylistId: string, songs: Song[]) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const playlistIndex = playlists.findIndex(
      (playlist) => playlist.spotifyPlaylistId === spotifyPlaylistId,
    )
    if (playlistIndex < 0) return 0

    const playlist = playlists[playlistIndex]
    const existingUris = new Set(
      playlist.songs.flatMap((song) =>
        song.spotifyTrackUri ? [song.spotifyTrackUri] : [],
      ),
    )
    const newSongs = songs.filter(
      (song) => song.spotifyTrackUri && !existingUris.has(song.spotifyTrackUri),
    )
    if (newSongs.length === 0) return 0

    const updatedPlaylists = [...playlists]
    updatedPlaylists[playlistIndex] = {
      ...playlist,
      songs: [...playlist.songs, ...newSongs],
    }
    await writePlaylistFile(updatedPlaylists)
    return newSongs.length
  })
}

export function updateStoredPlaylistThumbnail(
  spotifyPlaylistId: string,
  thumbnailUrl: string,
) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const playlistIndex = playlists.findIndex(
      (playlist) => playlist.spotifyPlaylistId === spotifyPlaylistId,
    )
    if (playlistIndex < 0) return false

    const playlist = playlists[playlistIndex]
    if (playlist.spotifyThumbnailUrl === thumbnailUrl) return false

    const updatedPlaylists = [...playlists]
    updatedPlaylists[playlistIndex] = {
      ...playlist,
      spotifyThumbnailUrl: thumbnailUrl,
    }
    await writePlaylistFile(updatedPlaylists)
    return true
  })
}

export function replaceStoredSpotifySongs(playlistId: string, songs: Song[]) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const playlistIndex = playlists.findIndex(
      (playlist) =>
        playlist.id === playlistId ||
        playlist.spotifyPlaylistId === playlistId,
    )
    if (playlistIndex < 0) return null

    const playlist = playlists[playlistIndex]
    const localOnlySongs = playlist.songs.filter(
      (song) => !song.spotifyTrackUri,
    )
    const updated: Playlist = {
      ...playlist,
      songs: [...songs, ...localOnlySongs],
    }
    const updatedPlaylists = [...playlists]
    updatedPlaylists[playlistIndex] = updated
    await writePlaylistFile(updatedPlaylists)
    return updated
  })
}

export function removeStoredPlaylistSong(playlistId: string, songId: string) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const playlistIndex = playlists.findIndex(
      (playlist) => playlist.id === playlistId,
    )
    if (playlistIndex < 0) return null

    const playlist = playlists[playlistIndex]
    const songIndex = playlist.songs.findIndex((song) => song.id === songId)
    if (songIndex < 0) return playlist

    const songs = [...playlist.songs]
    songs.splice(songIndex, 1)
    const updated: Playlist = { ...playlist, songs }
    const updatedPlaylists = [...playlists]
    updatedPlaylists[playlistIndex] = updated
    await writePlaylistFile(updatedPlaylists)
    return updated
  })
}

export function moveStoredPlaylistSong(
  playlistId: string,
  songId: string,
  direction: 'up' | 'down',
) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const playlistIndex = playlists.findIndex(
      (playlist) => playlist.id === playlistId,
    )
    if (playlistIndex < 0) return null

    const playlist = playlists[playlistIndex]
    const songIndex = playlist.songs.findIndex((song) => song.id === songId)
    if (songIndex < 0) return playlist
    const targetIndex = direction === 'up' ? songIndex - 1 : songIndex + 1
    if (targetIndex < 0 || targetIndex >= playlist.songs.length) return playlist

    const songs = [...playlist.songs]
    const [song] = songs.splice(songIndex, 1)
    songs.splice(targetIndex, 0, song)
    const updated: Playlist = { ...playlist, songs }
    const updatedPlaylists = [...playlists]
    updatedPlaylists[playlistIndex] = updated
    await writePlaylistFile(updatedPlaylists)
    return updated
  })
}

export function deleteStoredPlaylist(id: string) {
  return withStoreLock(async () => {
    const playlists = await readPlaylistFile()
    const remaining = playlists.filter((playlist) => playlist.id !== id)
    if (remaining.length === playlists.length) return false

    await writePlaylistFile(remaining)
    return true
  })
}
