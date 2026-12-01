import type { Song } from './data'
import { AlbumArt } from './primitives'

const tilt = ['-rotate-[0.6deg]', 'rotate-[0.5deg]', '-rotate-[0.3deg]', 'rotate-[0.7deg]']

export function SongCard({ song, index }: { song: Song; index: number }) {
  return (
    <article
      className={`flex items-center gap-3 rounded-3xl border-2 border-ink bg-white p-3 shadow-[0_4px_0_#1E293B] sm:gap-4 sm:p-4 ${tilt[index % tilt.length]}`}
    >
      <AlbumArt {...song.art} className="size-20 text-2xl sm:size-24 sm:text-3xl" />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-xl font-extrabold leading-tight sm:text-2xl">{song.title}</h3>
        <p className="mt-0.5 truncate text-base font-bold text-ink/70">{song.artist}</p>
        <p className="mt-2 inline-flex max-w-full items-center gap-1 truncate whitespace-nowrap rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-sm font-extrabold">
          <span aria-hidden="true">🙋</span>ついかしたひと：{song.addedBy}
        </p>
      </div>
      <span className="hidden shrink-0 self-start text-sm font-extrabold text-ink/40 sm:block">#{index + 1}</span>
    </article>
  )
}
