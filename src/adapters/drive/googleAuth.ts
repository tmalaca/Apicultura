import { AuthRequiredError } from '../../core/ports'

export const DRIVE_SCOPE = 'openid email https://www.googleapis.com/auth/drive.file'
const GIS_SRC = 'https://accounts.google.com/gsi/client'
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo'

export interface GoogleToken {
  accessToken: string
  expiresAt: number
  email: string | null
}

interface TokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}

interface GisError {
  type?: string
  message?: string
}

interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string; login_hint?: string }): void
}

interface GoogleOauth2 {
  initTokenClient(config: {
    client_id: string
    scope: string
    callback: (response: TokenResponse) => void
    error_callback?: (error: GisError) => void
  }): TokenClient
}

function oauth2(): GoogleOauth2 | undefined {
  const w = window as unknown as { google?: { accounts?: { oauth2?: GoogleOauth2 } } }
  return w.google?.accounts?.oauth2
}

function loadGisScript(): Promise<void> {
  if (oauth2()) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.defer = true
    const timer = window.setTimeout(() => reject(new AuthRequiredError('O Google Identity não respondeu. Verifica a ligação à internet.')), 12000)
    script.onload = () => {
      window.clearTimeout(timer)
      if (oauth2()) resolve()
      else reject(new AuthRequiredError('Não foi possível carregar o login do Google.'))
    }
    script.onerror = () => {
      window.clearTimeout(timer)
      reject(new AuthRequiredError('Não foi possível carregar o login do Google. Verifica a ligação à internet.'))
    }
    document.head.appendChild(script)
  })
}

/**
 * Google Identity Services token flow for a static PWA.
 * Tokens live only in memory (never in storage) and are renewed silently when possible.
 */
export class GoogleAuth {
  private token: GoogleToken | null = null
  private client: TokenClient | null = null
  private pending: { resolve: (t: GoogleToken) => void; reject: (e: Error) => void; timer: number } | null = null
  private inFlight: Promise<GoogleToken> | null = null

  constructor(
    private readonly clientId: string,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args)
  ) {}

  get email(): string | null {
    return this.token?.email ?? null
  }

  hasFreshToken(): boolean {
    return this.token !== null && this.token.expiresAt > Date.now() + 60_000
  }

  forget(): void {
    this.token = null
  }

  private async ensureClient(): Promise<TokenClient> {
    await loadGisScript()
    if (!this.client) {
      const api = oauth2()
      if (!api) throw new AuthRequiredError('O login do Google não está disponível neste browser.')
      this.client = api.initTokenClient({
        client_id: this.clientId,
        scope: DRIVE_SCOPE,
        callback: (response) => void this.onToken(response),
        error_callback: (error) => this.onError(error)
      })
    }
    return this.client
  }

  private settleError(error: Error): void {
    const pending = this.pending
    this.pending = null
    if (!pending) return
    window.clearTimeout(pending.timer)
    pending.reject(error)
  }

  private async fetchEmail(accessToken: string): Promise<string | null> {
    try {
      const response = await this.fetchImpl(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` } })
      if (!response.ok) return null
      const data = (await response.json()) as { email?: string }
      return data.email ?? null
    } catch {
      return null
    }
  }

  private async onToken(response: TokenResponse): Promise<void> {
    if (!response || response.error || !response.access_token) {
      const detail = response?.error === 'access_denied' ? 'O acesso ao Google Drive foi recusado.' : 'Não foi possível entrar com o Google.'
      this.settleError(new AuthRequiredError(detail))
      return
    }
    const accessToken = response.access_token
    const email = await this.fetchEmail(accessToken)
    const token: GoogleToken = {
      accessToken,
      expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000,
      email
    }
    this.token = token
    const pending = this.pending
    this.pending = null
    if (pending) {
      window.clearTimeout(pending.timer)
      pending.resolve(token)
    }
  }

  private onError(error: GisError): void {
    const type = error?.type ?? ''
    if (type === 'popup_closed') this.settleError(new AuthRequiredError('O pedido de acesso ao Google foi fechado.'))
    else if (type === 'access_denied') this.settleError(new AuthRequiredError('O acesso ao Google Drive foi recusado.'))
    else this.settleError(new AuthRequiredError('Não foi possível entrar com o Google. Tenta novamente.'))
  }

  private obtain(prompt: string, loginHint?: string): Promise<GoogleToken> {
    if (this.inFlight) return this.inFlight
    const promise = new Promise<GoogleToken>((resolve, reject) => {
      const timeoutMs = prompt === '' ? 10_000 : 180_000
      const timer = window.setTimeout(() => {
        this.settleError(new AuthRequiredError())
      }, timeoutMs)
      this.pending = { resolve, reject, timer }
      void this.ensureClient()
        .then((client) => {
          client.requestAccessToken({ prompt, ...(loginHint ? { login_hint: loginHint } : {}) })
        })
        .catch((error: unknown) => {
          this.settleError(error instanceof Error ? error : new AuthRequiredError())
        })
    })
    this.inFlight = promise.finally(() => {
      this.inFlight = null
    })
    return this.inFlight
  }

  /** User-initiated connection. Shows the Google account chooser when there is no hint. */
  async connect(loginHint?: string): Promise<GoogleToken> {
    if (loginHint) {
      try {
        return await this.obtain('', loginHint)
      } catch {
        // Silent renewal failed: ask the person to pick the account again.
      }
    }
    return this.obtain('select_account')
  }

  /** Returns a valid token, trying a silent renewal. Throws AuthRequiredError when the person must act. */
  async getToken(): Promise<GoogleToken> {
    if (this.hasFreshToken()) return this.token as GoogleToken
    try {
      return await this.obtain('', this.token?.email ?? undefined)
    } catch {
      this.token = null
      throw new AuthRequiredError()
    }
  }

  async forceRefresh(): Promise<GoogleToken> {
    this.token = null
    try {
      return await this.obtain('', undefined)
    } catch {
      throw new AuthRequiredError()
    }
  }
}
