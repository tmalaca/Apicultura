export interface DriveFileMeta {
  id: string
  name: string
  modifiedTime: string
}

/** The Drive token is missing or expired and cannot be renewed silently. */
export class AuthRequiredError extends Error {
  constructor(message = 'A ligação ao Google Drive precisa de ser renovada.') {
    super(message)
    this.name = 'AuthRequiredError'
  }
}

export class DriveApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'DriveApiError'
    this.status = status
  }
}

/** Port the sync engine talks to. The Google adapter and the e2e mock both implement it. */
export interface DriveGateway {
  findFile(name: string): Promise<DriveFileMeta | null>
  getMeta(id: string): Promise<DriveFileMeta>
  download(id: string): Promise<Uint8Array>
  create(name: string, bytes: Uint8Array): Promise<DriveFileMeta>
  update(id: string, bytes: Uint8Array): Promise<DriveFileMeta>
}
