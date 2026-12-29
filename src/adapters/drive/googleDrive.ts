import { AuthRequiredError, DriveApiError, type DriveFileMeta, type DriveGateway } from '../../core/ports'
import type { GoogleAuth } from './googleAuth'

const FILES_URL = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files'
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const META_FIELDS = 'id,name,modifiedTime'

/** Builds the multipart/related body Drive expects for uploadType=multipart. */
export function buildMultipartBody(metadata: Record<string, unknown>, bytes: Uint8Array, boundary: string): Blob {
  const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${XLSX_MIME}\r\n\r\n`
  const tail = `\r\n--${boundary}--`
  return new Blob([head, bytes as unknown as BlobPart, tail], { type: `multipart/related; boundary=${boundary}` })
}

function escapeQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

async function toDriveError(response: Response): Promise<Error> {
  if (response.status === 401) return new AuthRequiredError()
  let message = `O Google Drive respondeu com o erro ${response.status}.`
  try {
    const data = (await response.json()) as { error?: { message?: string } }
    if (data?.error?.message) message = data.error.message
  } catch {
    // Keep the generic message.
  }
  return new DriveApiError(response.status, message)
}

function parseMeta(data: unknown): DriveFileMeta {
  const obj = data as { id?: string; name?: string; modifiedTime?: string }
  if (!obj || typeof obj.id !== 'string' || typeof obj.name !== 'string' || typeof obj.modifiedTime !== 'string') {
    throw new DriveApiError(502, 'O Google Drive devolveu uma resposta inesperada.')
  }
  return { id: obj.id, name: obj.name, modifiedTime: obj.modifiedTime }
}

/** Thin Google Drive v3 REST adapter scoped to app-created files (drive.file). */
export class GoogleDriveGateway implements DriveGateway {
  constructor(
    private readonly auth: GoogleAuth,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args)
  ) {}

  private async request(url: string, init: RequestInit, allowRetry = true): Promise<Response> {
    const token = await this.auth.getToken()
    let response: Response
    try {
      response = await this.fetchImpl(url, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token.accessToken}` }
      })
    } catch {
      throw new DriveApiError(0, 'Sem ligação ao Google Drive. Verifica a internet e tenta novamente.')
    }
    if (response.status === 401 && allowRetry) {
      await this.auth.forceRefresh().catch(() => null)
      return this.request(url, init, false)
    }
    if (!response.ok) throw await toDriveError(response)
    return response
  }

  async findFile(name: string): Promise<DriveFileMeta | null> {
    const q = `name='${escapeQueryValue(name)}' and trashed=false`
    const params = new URLSearchParams({
      q,
      spaces: 'drive',
      fields: `files(${META_FIELDS})`,
      orderBy: 'modifiedTime desc',
      pageSize: '5'
    })
    const response = await this.request(`${FILES_URL}?${params.toString()}`, { method: 'GET' })
    const data = (await response.json()) as { files?: unknown[] }
    const first = data.files?.[0]
    return first ? parseMeta(first) : null
  }

  async getMeta(id: string): Promise<DriveFileMeta> {
    const params = new URLSearchParams({ fields: META_FIELDS })
    const response = await this.request(`${FILES_URL}/${encodeURIComponent(id)}?${params.toString()}`, { method: 'GET' })
    return parseMeta(await response.json())
  }

  async download(id: string): Promise<Uint8Array> {
    const params = new URLSearchParams({ alt: 'media' })
    const response = await this.request(`${FILES_URL}/${encodeURIComponent(id)}?${params.toString()}`, { method: 'GET' })
    return new Uint8Array(await response.arrayBuffer())
  }

  private upload(url: string, method: 'POST' | 'PATCH', metadata: Record<string, unknown>, bytes: Uint8Array): Promise<DriveFileMeta> {
    const boundary = `favo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`
    const body = buildMultipartBody(metadata, bytes, boundary)
    return this.request(url, {
      method,
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    }).then(async (response) => parseMeta(await response.json()))
  }

  async create(name: string, bytes: Uint8Array): Promise<DriveFileMeta> {
    const params = new URLSearchParams({ uploadType: 'multipart', fields: META_FIELDS })
    return this.upload(`${UPLOAD_URL}?${params.toString()}`, 'POST', {
      name,
      mimeType: XLSX_MIME,
      appProperties: { app: 'favo', schema: '1' }
    }, bytes)
  }

  async update(id: string, bytes: Uint8Array): Promise<DriveFileMeta> {
    const params = new URLSearchParams({ uploadType: 'multipart', fields: META_FIELDS })
    return this.upload(`${UPLOAD_URL}/${encodeURIComponent(id)}?${params.toString()}`, 'PATCH', { mimeType: XLSX_MIME }, bytes)
  }
}
