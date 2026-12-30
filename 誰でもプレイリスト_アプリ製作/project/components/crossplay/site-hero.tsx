'use client'

import { Sticker, Vinyl } from './primitives'

type OwnerHeroProps = {
  mode: 'owner'
  spotifyConnected: boolean
  spotifyConfigured: boolean | null
  spotifyLoading: boolean
  spotifyStatusError: string | null
  spotifyMissingEnvironmentVariables: string[]
  onRetrySpotifyStatus: () => void
}

type GuestHeroProps = {
  mode: 'guest'
}

export function SiteHero(props: OwnerHeroProps | GuestHeroProps) {
  const isOwner = props.mode === 'owner'

  return (
    <header className="relative isolate mt-3 flex flex-col items-center overflow-hidden rounded-[2rem] border-2 border-ink bg-[#FFFCF5] px-4 pb-14 pt-5 text-center shadow-[0_6px_0_#1E293B] md:mt-0 md:pb-16 md:pt-6">
      <div aria-hidden="true" className="hero-dots absolute inset-0 -z-10 opacity-70" />
      <div aria-hidden="true" className="absolute -left-10 -top-14 size-36 rotate-12 rounded-[2.5rem] bg-[#FF72A8] md:size-48" />
      <div aria-hidden="true" className="absolute -right-8 -top-12 size-36 -rotate-12 rounded-[2.5rem] bg-[#FFD95A] md:size-48" />
      <div aria-hidden="true" className="absolute -right-12 top-1/3 size-24 rounded-full bg-[#46C9F0] md:size-32" />
      <div aria-hidden="true" className="absolute -left-12 top-1/2 size-20 rounded-full bg-[#B8A7FF] md:size-28" />

      <span aria-hidden="true" className="absolute left-[8%] top-[36%] rotate-[-18deg] text-3xl text-[#F45191] md:text-5xl">♫</span>
      <span aria-hidden="true" className="absolute left-[19%] top-[17%] rotate-[12deg] text-3xl text-[#126BFF] md:text-4xl">♪</span>
      <span aria-hidden="true" className="absolute right-[18%] top-[36%] rotate-[12deg] text-3xl text-[#FFB627] md:text-5xl">♫</span>
      <span aria-hidden="true" className="absolute right-[8%] top-[59%] rotate-[-14deg] text-3xl text-[#9747FF] md:text-4xl">♪</span>
      <span aria-hidden="true" className="absolute left-[30%] top-[48%] size-2 rounded-full bg-[#42C7E8] md:size-3" />
      <span aria-hidden="true" className="absolute right-[34%] top-[18%] size-2.5 rounded-full bg-[#F45191] md:size-3" />

      <div className="relative z-10 flex size-24 items-center justify-center md:size-32">
        <Vinyl className="size-[5.25rem] border-0 shadow-[0_5px_0_#13204A] md:size-28" label="#126BFF" />
        <Sticker className="absolute -right-16 top-0 rotate-6 border-2 bg-white px-2.5 py-1 text-[11px] shadow-[0_3px_0_#13204A] md:-right-20 md:px-3 md:text-sm">
          🎵 みんなで！
        </Sticker>
      </div>

      <h1 className="relative z-10 mt-2 flex items-baseline justify-center gap-1.5 text-[1.65rem] font-extrabold tracking-tight text-ink sm:text-4xl md:text-5xl">
        <span className="whitespace-nowrap">誰でも</span>
        <span className="whitespace-nowrap bg-gradient-to-r from-[#4E4FEA] to-[#A33FE8] bg-clip-text text-transparent">
          プレイリスト
        </span>
      </h1>

      <span className="relative z-10 mt-2 inline-block rounded-full border-2 border-ink bg-white px-4 py-1 text-sm font-extrabold text-ink shadow-[0_3px_0_#13204A] md:text-base">
        everybody&apos;s playlist
      </span>

      <p className="relative z-10 mt-3 max-w-xl text-xs font-extrabold leading-relaxed text-ink md:text-sm">
        {isOwner
          ? 'Spotifyに接続して、みんなのプレイリストを作成できます。'
          : 'お気に入りの曲をみんなで集めよう。'}
      </p>

      {isOwner && (
        <>
          <a
            href="/guest"
            className="relative z-10 mt-3 rounded-full border-2 border-ink bg-[#FFE2EF] px-4 py-2 text-xs font-extrabold text-ink shadow-[0_3px_0_#13204A] transition hover:-translate-y-0.5 md:text-sm"
          >
            参加者ページを開く
          </a>
          <div className="relative z-10 mt-3">
            {props.spotifyConnected ? (
              <div className="flex flex-col items-center gap-2">
                <p className="rounded-full border-2 border-ink bg-[#DCFCE7] px-4 py-2 text-sm font-extrabold text-[#166534]">
                  Spotifyオーナー接続済み（サーバー連携中）
                </p>
                <a
                  href="/api/spotify/auth"
                  className="text-xs font-extrabold text-[#166534] underline"
                >
                  Spotifyの権限を更新・再接続
                </a>
              </div>
            ) : props.spotifyConfigured === true ? (
              <a
                href="/api/spotify/auth"
                className="inline-flex rounded-full border-2 border-ink bg-[#1DB954] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#1E293B]"
              >
                Spotifyを接続
              </a>
            ) : props.spotifyLoading ? (
              <p className="text-xs font-bold text-ink/65">
                Spotify接続状態を確認しています…
              </p>
            ) : props.spotifyStatusError ? (
              <div className="flex flex-col items-center gap-2">
                <p role="alert" className="text-xs font-bold text-[#991B1B]">
                  Spotify接続状態を取得できませんでした：
                  {props.spotifyStatusError}
                </p>
                <button
                  type="button"
                  onClick={props.onRetrySpotifyStatus}
                  className="rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold"
                >
                  もう一度確認
                </button>
              </div>
            ) : (
              <p className="text-xs font-bold text-ink/65">
                Spotify連携に必要な環境変数が未設定です：
                {props.spotifyMissingEnvironmentVariables.join(', ') ||
                  '設定値を確認してください'}
              </p>
            )}
          </div>
        </>
      )}

      <a
        href="/share"
        className="relative z-10 mt-3 inline-flex rounded-full border-2 border-ink bg-white px-4 py-2 text-xs font-extrabold text-ink shadow-[0_3px_0_#13204A] transition hover:-translate-y-0.5 md:text-sm"
      >
        🔗 このサイトをシェア
      </a>

      <svg
        aria-hidden="true"
        viewBox="0 0 540 74"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-12 w-full md:h-16"
      >
        {Array.from({ length: 19 }, (_, index) => {
          const x = index * 30 - 2
          const headY = 49 + (index % 3) * 3
          const color = ['#FF72A8', '#714FE8', '#126BFF'][index % 3]
          return (
            <g key={index} transform={`translate(${x} 0)`} fill={color}>
              <circle cx="12" cy={headY} r={6 + (index % 3)} />
              <path d="M0 74v-8c0-8 5-13 12-13s12 5 12 13v8z" />
              {index % 2 === 0 && (
                <path d="M2 68 0 55l3-1 6 12m14 2 2-15 3 1-1 14" />
              )}
            </g>
          )
        })}
      </svg>
    </header>
  )
}
