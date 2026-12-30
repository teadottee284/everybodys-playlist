import { chmod, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

export type PlaylistRequestStatus = 'pending' | 'done'

export type PlaylistAdditionRequest = {
  id: string
  playlistId: string
  playlistTitle: string
  playlistUrl: string
  contributorName: string
  createdAt: string
  status: PlaylistRequestStatus
}

const REQUESTS_FILE = path.join(process.cwd(), '.playlist-requests.json')
const TEMP_REQUESTS_FILE = `${REQUESTS_FILE}.tmp`

let requestQueue: Promise<void> = Promise.resolve()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

function isPlaylistAdditionRequest(
  value: unknown,
): value is PlaylistAdditionRequest {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    /^[a-f0-9]{32}$/i.test(value.id) &&
    typeof value.playlistId === 'string' &&
    value.playlistId.length > 0 &&
    typeof value.playlistTitle === 'string' &&
    isHttpUrl(value.playlistUrl) &&
    typeof value.contributorName === 'string' &&
    typeof value.createdAt === 'string' &&
    Number.isFinite(Date.parse(value.createdAt)) &&
    (value.status === 'pending' || value.status === 'done')
  )
}

function withRequestLock<T>(operation: () => Promise<T>): Promise<T> {
  const result = requestQueue.then(operation)
  requestQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

async function readRequests(): Promise<PlaylistAdditionRequest[]> {
  let contents: string
  try {
    contents = await readFile(REQUESTS_FILE, 'utf8')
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
    throw new Error('プレイリスト追加リクエストの保存JSONを読み取れません')
  }
  if (!Array.isArray(parsed) || !parsed.every(isPlaylistAdditionRequest)) {
    throw new Error('プレイリスト追加リクエストの保存形式が正しくありません')
  }
  return parsed
}

async function writeRequests(requests: PlaylistAdditionRequest[]) {
  await writeFile(TEMP_REQUESTS_FILE, JSON.stringify(requests, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  })
  await chmod(TEMP_REQUESTS_FILE, 0o600)
  await rename(TEMP_REQUESTS_FILE, REQUESTS_FILE)
}

export function getPlaylistAdditionRequests(playlistId: string) {
  return withRequestLock(async () =>
    (await readRequests())
      .filter((request) => request.playlistId === playlistId)
      .sort((first, second) =>
        second.createdAt.localeCompare(first.createdAt),
      ),
  )
}

export function savePlaylistAdditionRequest(
  request: PlaylistAdditionRequest,
) {
  return withRequestLock(async () => {
    const requests = await readRequests()
    await writeRequests([request, ...requests])
  })
}

export function updatePlaylistAdditionRequest(
  playlistId: string,
  requestId: string,
  status: PlaylistRequestStatus,
) {
  return withRequestLock(async () => {
    const requests = await readRequests()
    const index = requests.findIndex(
      (request) =>
        request.id === requestId && request.playlistId === playlistId,
    )
    if (index < 0) return null

    const updatedRequest = { ...requests[index], status }
    const updatedRequests = [...requests]
    updatedRequests[index] = updatedRequest
    await writeRequests(updatedRequests)
    return updatedRequest
  })
}

export function deletePlaylistAdditionRequest(
  playlistId: string,
  requestId: string,
) {
  return withRequestLock(async () => {
    const requests = await readRequests()
    const updatedRequests = requests.filter(
      (request) =>
        request.id !== requestId || request.playlistId !== playlistId,
    )
    if (updatedRequests.length === requests.length) return false
    await writeRequests(updatedRequests)
    return true
  })
}
