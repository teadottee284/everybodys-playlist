'use client'

import { useCallback, useEffect, useState } from 'react'
import { CreateView } from './create-view'
import { PlaylistView } from './playlist-view'
import { SyncCelebration, type SyncMessage } from './sync-celebration'
import { COVER_PALETTE, SAMPLE_PLAYLISTS, type Playlist, type Song } from './data'

const STORAGE_KEY_PLAYLISTS = 'crossplay_playlists_v1'
const STORAGE_KEY_SKIP_SONG_CONFIRM = 'crossplay_skip_song_delete_confirm_v1'
const STORAGE_KEY_DEFAULT_DELETE_EXTERNAL = 'crossplay_default_song_delete_external_v1'

function normalizeSongKey(song: Pick<Song, 'title' | 'artist'>) {
  return `${song.title.trim().toLowerCase()}::${song.artist.trim().toLowerCase()}`
}

export function CrossPlayApp() {
  const [playlists, setPlaylists] = useState<Playlist[]>(SAMPLE_PLAYLISTS)
  const [isHydrated, setIsHydrated] = useState(false)
  const [skipSongDeleteConfirm, setSkipSongDeleteConfirm] = useState(false)
  const [defaultSongDeleteExternal, setDefaultSongDeleteExternal] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [sync, setSync] = useState<SyncMessage | null>(null)

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text })
  }, [])

  const closeSync = useCallback(() => setSync(null), [])

  // 初回マウント時に localStorage から復元
  useEffect(() => {
    try {
      const savedPlaylists = window.localStorage.getItem(STORAGE_KEY_PLAYLISTS)
      if (savedPlaylists) {
        const parsed = JSON.parse(savedPlaylists)
        if (Array.isArray(parsed)) {
          setPlaylists(parsed)
        }
      }
      const savedSkip = window.localStorage.getItem(STORAGE_KEY_SKIP_SONG_CONFIRM)
      if (savedSkip === 'true') {
        setSkipSongDeleteConfirm(true)
      }
      const savedExternal = window.localStorage.getItem(STORAGE_KEY_DEFAULT_DELETE_EXTERNAL)
      if (savedExternal === 'false') {
        setDefaultSongDeleteExternal(false)
      }
    } catch {
      // localStorage が使えない環境では初期状態のまま動作
    } finally {
      setIsHydrated(true)
    }
  }, [])

  // プレイリスト変更時に localStorage へ自動保存
  useEffect(() => {
    if (!isHydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(playlists))
    } catch {
      // 容量超過などの場合は無視
    }
  }, [playlists, isHydrated])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const updateSkipSongDeleteConfirm = (skip: boolean) => {
    setSkipSongDeleteConfirm(skip)
    try {
      window.localStorage.setItem(STORAGE_KEY_SKIP_SONG_CONFIRM, String(skip))
    } catch {
      // ignore
    }
  }

  const updateDefaultSongDeleteExternal = (value: boolean) => {
    setDefaultSongDeleteExternal(value)
    try {
      window.localStorage.setItem(STORAGE_KEY_DEFAULT_DELETE_EXTERNAL, String(value))
    } catch {
      // ignore
    }
  }

  const selected = playlists.find((p) => p.id === selectedId) ?? null

  const openPlaylist = (id: string) => {
    setSelectedId(id)
    window.scrollTo({ top: 0 })
  }

  const createPlaylist = (title: string, creator: string) => {
    const playlist: Playlist = {
      id: `p-${Date.now()}`,
      title,
      creator,
      cover: COVER_PALETTE[playlists.length % COVER_PALETTE.length],
      songs: [],
    }
    setPlaylists((prev) => [playlist, ...prev])
    setSync({
      id: Date.now(),
      title: `「${title}」が できました`,
      detail: '3つの こうかい プレイリストも じゅんび できました',
    })
    openPlaylist(playlist.id)
  }

  const deletePlaylist = (playlistId: string, deleteExternalServices: boolean) => {
    const target = playlists.find((p) => p.id === playlistId)
    if (!target) return

    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId))
    if (selectedId === playlistId) {
      setSelectedId(null)
      window.scrollTo({ top: 0 })
    }

    showToast(
      deleteExternalServices
        ? `「${target.title}」と 3つの アプリの プレイリストを けしました`
        : `「${target.title}」を いちらんから けしました`,
    )
  }

  const updateThumbnail = (playlistId: string, customThumbnail: string | undefined) => {
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? { ...p, customThumbnail } : p)))
    showToast(customThumbnail ? 'サムネイルの しゃしんを かえました' : '1きょくめの アートワークに もどしました')
  }

  const addSong = (playlistId: string, song: Song) => {
    const targetPlaylist = playlists.find((p) => p.id === playlistId)
    if (!targetPlaylist) return

    const newKey = normalizeSongKey(song)
    const isDuplicate = targetPlaylist.songs.some((s) => normalizeSongKey(s) === newKey)
    if (isDuplicate) {
      showToast(`⚠️「${song.title}」は すでに はいっています`)
      return
    }

    const normalizedSong: Song = {
      ...song,
      addedBy: song.addedBy.trim() || 'ななしさん',
    }
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, songs: [normalizedSong, ...p.songs] } : p)),
    )
    setSync({
      id: Date.now(),
      title: `「${normalizedSong.title}」を ついかしました`,
      detail: 'Spotify・Apple Music・YouTube Music にも 反映されます',
    })
  }

  const removeSong = (
    playlistId: string,
    songId: string,
    deleteExternalServices: boolean,
  ) => {
    const targetPlaylist = playlists.find((p) => p.id === playlistId)
    const targetSong = targetPlaylist?.songs.find((s) => s.id === songId)

    updateDefaultSongDeleteExternal(deleteExternalServices)

    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              songs: p.songs.filter((s) => s.id !== songId),
            }
          : p,
      ),
    )

    if (targetSong) {
      showToast(
        deleteExternalServices
          ? `「${targetSong.title}」を プレイリストと 3つの アプリから けしました`
          : `「${targetSong.title}」を この プレイリストから けしました`,
      )
    }
  }

  const moveSong = (playlistId: string, index: number, direction: 'up' | 'down') => {
    setPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p
        const targetIndex = direction === 'up' ? index - 1 : index + 1
        if (targetIndex < 0 || targetIndex >= p.songs.length) return p

        const nextSongs = [...p.songs]
        const [moved] = nextSongs.splice(index, 1)
        nextSongs.splice(targetIndex, 0, moved)
        return { ...p, songs: nextSongs }
      }),
    )
  }

  const importSongs = (playlistId: string, songs: Song[], sourceTitle: string) => {
    const targetPlaylist = playlists.find((p) => p.id === playlistId)
    if (!targetPlaylist) return

    const existingKeys = new Set(targetPlaylist.songs.map((s) => normalizeSongKey(s)))
    const uniqueNewSongs: Song[] = []
    let skippedCount = 0

    for (const s of songs) {
      const key = normalizeSongKey(s)
      if (existingKeys.has(key)) {
        skippedCount += 1
        continue
      }
      existingKeys.add(key)
      uniqueNewSongs.push({
        ...s,
        addedBy: s.addedBy.trim() || 'ななしさん',
      })
    }

    if (uniqueNewSongs.length === 0) {
      showToast('⚠️ すべての きょくが すでに はいっています')
      return
    }

    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, songs: [...uniqueNewSongs, ...p.songs] } : p)),
    )
    setSync({
      id: Date.now(),
      title: `「${sourceTitle}」の ${uniqueNewSongs.length}きょくを ついかしました`,
      detail:
        skippedCount > 0
          ? `すでにある ${skippedCount}きょくは スキップしました`
          : '3つの アプリの プレイリストにも まとめて はいります',
    })
  }

  return (
    <div className="bg-dots min-h-dvh overflow-x-clip bg-cream text-ink">
      {selected ? (
        <PlaylistView
          playlist={selected}
          skipSongDeleteConfirm={skipSongDeleteConfirm}
          defaultSongDeleteExternal={defaultSongDeleteExternal}
          onChangeSkipSongDeleteConfirm={updateSkipSongDeleteConfirm}
          onAddSong={(song) => addSong(selected.id, song)}
          onRemoveSong={(songId, deleteExternal) =>
            removeSong(selected.id, songId, deleteExternal)
          }
          onMoveSong={(index, direction) => moveSong(selected.id, index, direction)}
          onImportSongs={(songs, sourceTitle) => importSongs(selected.id, songs, sourceTitle)}
          onDelete={(deleteExternal) => deletePlaylist(selected.id, deleteExternal)}
          onUpdateThumbnail={(thumbnailUrl) => updateThumbnail(selected.id, thumbnailUrl)}
          onBack={() => {
            setSelectedId(null)
            window.scrollTo({ top: 0 })
          }}
          showToast={showToast}
        />
      ) : (
        <CreateView playlists={playlists} onCreate={createPlaylist} onOpen={openPlaylist} />
      )}

      {sync && <SyncCelebration key={sync.id} message={sync} onClose={closeSync} />}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        {toast && (
          <div
            key={toast.id}
            className="animate-pop rounded-full border-2 border-ink bg-sun px-6 py-4 text-center text-base font-extrabold shadow-[0_4px_0_#1E293B] md:text-lg"
          >
            {toast.text}
          </div>
        )}
      </div>
    </div>
  )
}