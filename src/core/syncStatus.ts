import type { SyncPhase } from './types'

export type SyncChipKind = 'local' | 'reconnect' | 'offline' | 'syncing' | 'error' | 'pending' | 'synced'

export interface SyncChipState {
  kind: SyncChipKind
  label: string
  detail: string
  /** True when tapping the chip should start a sync. */
  synced: boolean
}

export function deriveSyncChip(args: {
  connected: boolean
  online: boolean
  phase: SyncPhase
  needsReconnect: boolean
  pending: number
  error: string | null
  lastSyncedAt: string | null
}): SyncChipState {
  const { connected, online, phase, needsReconnect, pending, error, lastSyncedAt } = args
  if (!connected) {
    return { kind: 'local', label: 'Só neste dispositivo', detail: 'Liga o Google Drive em Ajustes para guardar no teu Excel.', synced: false }
  }
  if (needsReconnect) {
    return { kind: 'reconnect', label: 'Reconectar Google Drive', detail: 'A sessão do Google expirou. Toca para renovar a ligação.', synced: false }
  }
  if (!online) {
    return {
      kind: 'offline',
      label: pending > 0 ? `Sem rede · ${pending} por sincronizar` : 'Sem rede · tudo guardado aqui',
      detail: 'As alterações ficam neste dispositivo e seguem para o Excel quando houver rede.',
      synced: false
    }
  }
  if (phase === 'syncing') {
    return { kind: 'syncing', label: 'A sincronizar…', detail: 'A comparar o teu Excel com as alterações deste dispositivo.', synced: false }
  }
  if (phase === 'error') {
    return { kind: 'error', label: 'Erro ao sincronizar', detail: error ?? 'Não foi possível sincronizar. Toca para tentar de novo.', synced: false }
  }
  if (pending > 0) {
    return {
      kind: 'pending',
      label: pending === 1 ? '1 alteração por sincronizar' : `${pending} alterações por sincronizar`,
      detail: 'Toca para sincronizar agora com o Excel no Google Drive.',
      synced: false
    }
  }
  return {
    kind: 'synced',
    label: 'Em dia',
    detail: lastSyncedAt ? `Sincronizado com o Excel às ${lastSyncedAt.slice(11, 16)} UTC.` : 'O teu Excel está em dia.',
    synced: true
  }
}
