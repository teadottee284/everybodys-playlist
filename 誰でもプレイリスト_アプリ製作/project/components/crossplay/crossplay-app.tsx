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
    const t = setTimeout(() => setToast(null), 2600)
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
      title: `「${title}」が できたよ！`,
      detail: '誰でもプレイリスト と、3つの アプリの こうかい プレイリストを つくったよ',
    })
    openPlaylist(playlist.id)
  }

  const addSong = (playlistId: string, song: Song) => {
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? { ...p, songs: [song, ...p.songs] } : p)))
    setSync({
      id: Date.now(),
      title: `「${song.title}」を ついかしたよ！`,
      detail: 'Spotify・Apple Music・YouTube Music の プレイリストにも はいったよ',
    })
  }

  const importSongs = (playlistId: string, songs: Song[], sourceTitle: string) => {
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? { ...p, songs: [...songs, ...p.songs] } : p)))
    setSync({
      id: Date.now(),
      title: `「${sourceTitle}」の ${songs.length}きょくを ついかしたよ！`,
      detail: 'Spotify・Apple Music・YouTube Music の プレイリストにも まとめて はいったよ',
    })
  }

  return (
    <div className="bg-dots min-h-dvh bg-cream text-ink">
      {selected ? (
        <PlaylistView
          playlist={selected}
          onAddSong={(song) => addSong(selected.id, song)}
          onImportSongs={(songs, sourceTitle) => importSongs(selected.id, songs, sourceTitle)}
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
            className="animate-pop rounded-full border-2 border-ink bg-sun px-6 py-4 text-center text-lg font-extrabold shadow-[0_4px_0_#1E293B]"
          >
            {toast.text}
          </div>
        )}
      </div>
    </div>
  )
}
