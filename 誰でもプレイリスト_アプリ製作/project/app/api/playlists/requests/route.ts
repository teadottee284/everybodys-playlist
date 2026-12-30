import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getStoredPlaylists } from '@/lib/playlist-store'
import {
  deletePlaylistAdditionRequest,
  getPlaylistAdditionRequests,
  savePlaylistAdditionRequest,
  updatePlaylistAdditionRequest,
  type PlaylistAdditionRequest,
  type PlaylistRequestStatus,
} from '@/lib/playlist-request-store'
import {
  isSameOriginRequest,
  isSpotifyOwnerConnected,
} from '@/lib/spotify-auth'

export const runtime = 'nodejs'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isRequestId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{32}$/i.test(value)
}

function normalizeRequestUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null
  try {
    const url = new URL(value.trim())
    if (
      (url.protocol !== 'https:' && url.protocol !== 'http:') ||
      url.username ||
      url.password
    ) {
      return null
    }
    return url.toString()
  } catch {
    return null
  }
}

function errorResponse(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json({ error: message }, { status: 500 })
}

export async function GET(request: NextRequest) {
  const shareToken = request.nextUrl.searchParams.get('share')
  if (shareToken !== null) {
    if (!/^[A-Fa-f0-9]{48}$/.test(shareToken)) {
      return NextResponse.json(
        { error: 'このリンクは正しくありません' },
        { status: 400 },
      )
    }

    try {
      const playlist = (await getStoredPlaylists()).find(
        (item) => item.guestShareToken === shareToken,
      )
      if (!playlist) {
        return NextResponse.json(
          { error: '対象のプレイリストが見つかりません' },
          { status: 404 },
        )
      }
      return NextResponse.json(
        {
          playlist: {
            id: playlist.id,
            title: playlist.title,
            creator: playlist.creator,
          },
        },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    } catch (error) {
      return errorResponse(error, 'プレイリストを読み込めませんでした')
    }
  }

  if (!(await isSpotifyOwnerConnected(request))) {
    return NextResponse.json(
      { error: 'リクエスト一覧を確認するには管理者として接続してください' },
      { status: 401 },
    )
  }

  const playlistId = request.nextUrl.searchParams.get('playlistId') ?? ''
  if (!playlistId || playlistId.length > 160) {
    return NextResponse.json(
      { error: 'プレイリストIDが正しくありません' },
      { status: 400 },
    )
  }

  try {
    const playlist = (await getStoredPlaylists()).find(
      (item) => item.id === playlistId,
    )
    if (!playlist) {
      return NextResponse.json(
        { error: 'プレイリストが見つかりません' },
        { status: 404 },
      )
    }
    const requests = await getPlaylistAdditionRequests(playlistId)
    return NextResponse.json(
      { requests },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    return errorResponse(error, 'リクエスト一覧を読み込めませんでした')
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: 'この操作は許可されていません' },
      { status: 403 },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json(
      { error: '入力内容を読み取れませんでした' },
      { status: 400 },
    )
  }
  if (
    !isRecord(payload) ||
    typeof payload.share !== 'string' ||
    !/^[A-Fa-f0-9]{48}$/.test(payload.share) ||
    (payload.contributorName !== undefined &&
      (typeof payload.contributorName !== 'string' ||
        payload.contributorName.trim().length > 80))
  ) {
    return NextResponse.json(
      { error: '入力内容を確認してください' },
      { status: 400 },
    )
  }

  const playlistUrl = normalizeRequestUrl(payload.playlistUrl)
  const contributorName =
    typeof payload.contributorName === 'string'
      ? payload.contributorName.trim()
      : ''
  if (!playlistUrl) {
    return NextResponse.json(
      { error: 'http:// または https:// から始まる有効なURLを入力してください' },
      { status: 400 },
    )
  }

  try {
    const playlist = (await getStoredPlaylists()).find(
      (item) => item.guestShareToken === payload.share,
    )
    if (!playlist) {
      return NextResponse.json(
        { error: '対象のプレイリストが見つかりません' },
        { status: 404 },
      )
    }

    const additionRequest: PlaylistAdditionRequest = {
      id: randomBytes(16).toString('hex'),
      playlistId: playlist.id,
      playlistTitle: playlist.title,
      playlistUrl,
      contributorName,
      createdAt: new Date().toISOString(),
      status: 'pending',
    }
    await savePlaylistAdditionRequest(additionRequest)
    return NextResponse.json(
      { request: additionRequest },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    return errorResponse(error, 'リクエストを保存できませんでした')
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: 'この操作は許可されていません' },
      { status: 403 },
    )
  }
  if (!(await isSpotifyOwnerConnected(request))) {
    return NextResponse.json(
      { error: 'リクエストを管理するには管理者として接続してください' },
      { status: 401 },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json(
      { error: '入力内容を読み取れませんでした' },
      { status: 400 },
    )
  }
  if (
    !isRecord(payload) ||
    !isRequestId(payload.id) ||
    typeof payload.playlistId !== 'string' ||
    payload.playlistId.length === 0 ||
    payload.playlistId.length > 160 ||
    (payload.status !== 'pending' && payload.status !== 'done')
  ) {
    return NextResponse.json(
      { error: '更新内容を確認してください' },
      { status: 400 },
    )
  }

  try {
    const status: PlaylistRequestStatus = payload.status
    const updated = await updatePlaylistAdditionRequest(
      payload.playlistId,
      payload.id,
      status,
    )
    if (!updated) {
      return NextResponse.json(
        { error: 'リクエストが見つかりません' },
        { status: 404 },
      )
    }
    return NextResponse.json(
      { request: updated },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    return errorResponse(error, 'リクエストを更新できませんでした')
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: 'この操作は許可されていません' },
      { status: 403 },
    )
  }
  if (!(await isSpotifyOwnerConnected(request))) {
    return NextResponse.json(
      { error: 'リクエストを管理するには管理者として接続してください' },
      { status: 401 },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json(
      { error: '入力内容を読み取れませんでした' },
      { status: 400 },
    )
  }
  if (
    !isRecord(payload) ||
    !isRequestId(payload.id) ||
    typeof payload.playlistId !== 'string' ||
    payload.playlistId.length === 0 ||
    payload.playlistId.length > 160
  ) {
    return NextResponse.json(
      { error: '削除対象を確認してください' },
      { status: 400 },
    )
  }

  try {
    const deleted = await deletePlaylistAdditionRequest(
      payload.playlistId,
      payload.id,
    )
    if (!deleted) {
      return NextResponse.json(
        { error: 'リクエストが見つかりません' },
        { status: 404 },
      )
    }
    return NextResponse.json({ deleted: true })
  } catch (error) {
    return errorResponse(error, 'リクエストを削除できませんでした')
  }
}
