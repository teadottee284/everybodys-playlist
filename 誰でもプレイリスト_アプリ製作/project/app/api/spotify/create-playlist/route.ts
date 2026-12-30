import { NextRequest, NextResponse } from 'next/server'
import {
  getSpotifyOwnerAccessToken,
  isSameOriginRequest,
  isSpotifyConfigured,
} from '@/lib/spotify-auth'
import { saveStoredPlaylist, getStoredPlaylists } from '@/lib/playlist-store'
import { COVER_PALETTE, type Playlist } from '@/components/crossplay/data'

export const runtime = 'nodejs'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: '同じサイトからのリクエストのみ許可されています' }, { status: 403 })
  }
  if (!isSpotifyConfigured()) {
    return NextResponse.json(
      { error: 'Spotify環境変数を設定してから連携してください' },
      { status: 503 },
    )
  }

  try {
    const accessToken = await getSpotifyOwnerAccessToken(request)
    if (!accessToken) {
      return NextResponse.json(
        { error: 'Spotifyオーナー認証が必要です。先にSpotifyを接続してください' },
        { status: 401 },
      )
    }

    let payload: unknown
    try {
      payload = await request.json()
    } catch {
      return NextResponse.json({ error: 'リクエストのJSONが正しくありません' }, { status: 400 })
    }
    if (
      !isRecord(payload) ||
      typeof payload.title !== 'string' ||
      typeof payload.description !== 'string' ||
      typeof payload.isPublic !== 'boolean' ||
      typeof payload.creator !== 'string'
    ) {
      return NextResponse.json(
        { error: 'プレイリスト名、説明文、公開設定、作成者名が必要です' },
        { status: 400 },
      )
    }

    const title = payload.title.trim()
    const description = payload.description.trim()
    const creator = payload.creator.trim()
    if (!title || title.length > 100) {
      return NextResponse.json(
        { error: 'プレイリスト名は1〜100文字で入力してください' },
        { status: 400 },
      )
    }
    if (!creator || creator.length > 80) {
      return NextResponse.json(
        { error: '作成者名は1〜80文字で入力してください' },
        { status: 400 },
      )
    }
    if (description.length > 300) {
      return NextResponse.json(
        { error: '説明文は300文字以内で入力してください' },
        { status: 400 },
      )
    }

    const storedPlaylists = await getStoredPlaylists()

    const spotifyResponse = await fetch('https://api.spotify.com/v1/me/playlists', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: title,
        description,
        public: payload.isPublic,
      }),
      cache: 'no-store',
    })
    const responseText = await spotifyResponse.text()

    if (!spotifyResponse.ok) {
      return NextResponse.json(
        {
          error: `Spotifyでプレイリストを作成できませんでした (${spotifyResponse.status}): ${responseText.slice(0, 300)}`,
        },
        { status: 502 },
      )
    }

    let spotifyPlaylist: unknown
    try {
      spotifyPlaylist = JSON.parse(responseText)
    } catch {
      return NextResponse.json(
        { error: 'Spotifyから正しいプレイリスト情報を受け取れませんでした' },
        { status: 502 },
      )
    }

    if (
      !isRecord(spotifyPlaylist) ||
      typeof spotifyPlaylist.id !== 'string' ||
      !/^[A-Za-z0-9]+$/.test(spotifyPlaylist.id)
    ) {
      return NextResponse.json(
        { error: 'SpotifyのプレイリストIDを取得できませんでした' },
        { status: 502 },
      )
    }
    const externalUrls = spotifyPlaylist.external_urls
    const spotifyUrl =
      isRecord(externalUrls) && typeof externalUrls.spotify === 'string'
        ? externalUrls.spotify
        : null
    if (!spotifyUrl || !/^https:\/\//i.test(spotifyUrl)) {
      return NextResponse.json(
        { error: 'SpotifyのプレイリストURLを取得できませんでした' },
        { status: 502 },
      )
    }

    const images = Array.isArray(spotifyPlaylist.images) ? spotifyPlaylist.images : []
    const firstImage = images.find(
      (image) => isRecord(image) && typeof image.url === 'string',
    )
    const thumbnailUrl =
      isRecord(firstImage) && typeof firstImage.url === 'string'
        ? firstImage.url
        : undefined
    const playlist: Playlist = {
      id: `spotify-${spotifyPlaylist.id}`,
      title,
      description,
      isPublic: payload.isPublic,
      creator,
      createdAt: new Date().toISOString(),
      cover: COVER_PALETTE[storedPlaylists.length % COVER_PALETTE.length],
      spotifyThumbnailUrl: thumbnailUrl,
      serviceUrls: { spotify: spotifyUrl },
      spotifyPlaylistId: spotifyPlaylist.id,
      songs: [],
    }
    await saveStoredPlaylist(playlist)

    return NextResponse.json({ playlist }, { status: 201 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Spotifyプレイリストの作成に失敗しました'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
