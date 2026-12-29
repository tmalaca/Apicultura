import { CircleAlert, CloudCheck, CloudOff, CloudUpload, HardDrive, LoaderCircle, WifiOff } from 'lucide-react'
import { pendingCount } from '../../core/expenses'
import { deriveSyncChip, type SyncChipKind } from '../../core/syncStatus'
import { useAppStore } from '../../state/store'
import { navigate } from '../router'

export function useSyncChipState() {
  const online = useAppStore((s) => s.online)
  const sync = useAppStore((s) => s.sync)
  const settings = useAppStore((s) => s.settings)
  const base = useAppStore((s) => s.base)
  const expenses = useAppStore((s) => s.expenses)
  const tombstones = useAppStore((s) => s.tombstones)
  const pending = pendingCount(base, expenses, tombstones)
  return deriveSyncChip({
    connected: settings.drive !== null,
    online,
    phase: sync.phase,
    needsReconnect: sync.needsReconnect,
    pending,
    error: sync.error,
    lastSyncedAt: settings.drive?.lastSyncedAt ?? null
  })
}

function ChipIcon({ kind }: { kind: SyncChipKind }) {
  const size = 15
  switch (kind) {
    case 'local':
      return <HardDrive size={size} aria-hidden="true" />
    case 'reconnect':
      return <CloudOff size={size} aria-hidden="true" />
    case 'offline':
      return <WifiOff size={size} aria-hidden="true" />
    case 'syncing':
      return <LoaderCircle size={size} className="sync-spin" aria-hidden="true" />
    case 'error':
      return <CircleAlert size={size} aria-hidden="true" />
    case 'pending':
      return <CloudUpload size={size} aria-hidden="true" />
    case 'synced':
      return <CloudCheck size={size} aria-hidden="true" />
  }
}

export function SyncChip({ variant = 'compact' }: { variant?: 'compact' | 'card' }) {
  const chip = useSyncChipState()
  const syncNow = useAppStore((s) => s.syncNow)
  const connectDrive = useAppStore((s) => s.connectDrive)

  const handleClick = () => {
    if (chip.kind === 'reconnect') {
      void connectDrive()
    } else if (chip.kind === 'local') {
      navigate('settings')
    } else if (chip.kind !== 'syncing') {
      void syncNow()
    }
  }

  const toneClass = `tone-${chip.kind}`

  if (variant === 'card') {
    return (
      <button type="button" className={`sync-card ${toneClass}`} onClick={handleClick} title={chip.detail} data-testid="sync-card">
        <span className="sync-card-top">
          <ChipIcon kind={chip.kind} />
          {chip.label}
        </span>
        <span className="sync-card-detail">{chip.detail}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      className={`sync-chip ${toneClass}`}
      onClick={handleClick}
      title={chip.detail}
      aria-label={`${chip.label}. ${chip.detail}`}
      data-testid="sync-chip"
      data-sync-kind={chip.kind}
    >
      <span className="sync-dot" aria-hidden="true" />
      <span className="sync-chip-label">{chip.label}</span>
    </button>
  )
}
