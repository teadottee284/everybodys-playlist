'use client'

import { useCallback, useEffect, useState } from 'react'
import { CreateView } from './create-view'
import { PlaylistView } from './playlist-view'
import { SyncCelebration, type SyncMessage } from './sync-celebration'
import { COVER_PALETTE, SAMPLE_PLAYLISTS, type Playlist, type Song } from './data'

export function CrossPlayApp() {
  const [playlists, setPlaylists] = useState<Playlist[]>(SAMPLE_PLAYLISTS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [sync, setSync] = useState<SyncMessage | null>(null)

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text })
  }, [])

  const closeSync = useCallback(() => setSync(null), [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(t)
  }, [toast])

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

  const importSongs = (playlistId: string, songs: Song[], sourceTitle: string) => {
    const normalizedSongs: Song[] = songs.map((s) => ({
      ...s,
      addedBy: s.addedBy.trim() || 'ななしさん',
    }))
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, songs: [...normalizedSongs, ...p.songs] } : p)),
    )
    setSync({
      id: Date.now(),
      title: `「${sourceTitle}」の ${normalizedSongs.length}きょくを ついかしました`,
      detail: '3つの アプリの プレイリストにも まとめて はいります',
    })
  }

  return (
    <div className="bg-dots min-h-dvh overflow-x-clip bg-cream text-ink">
      {selected ? (
        <PlaylistView
          playlist={selected}
          onAddSong={(song) => addSong(selected.id, song)}
          onRemoveSong={(songId, deleteExternal) =>
            removeSong(selected.id, songId, deleteExternal)
          }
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