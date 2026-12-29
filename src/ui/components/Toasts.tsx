import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, Info } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useAppStore, type ToastItem } from '../../state/store'

function ToastIcon({ tone }: { tone: ToastItem['tone'] }) {
  if (tone === 'success') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="toast-check">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.35" />
        <motion.path
          d="M7 12.5 10.5 16 17 8.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1], delay: 0.06 }}
        />
      </svg>
    )
  }
  if (tone === 'error') return <CircleAlert size={18} aria-hidden="true" />
  return <Info size={18} aria-hidden="true" />
}

export function Toasts() {
  const toasts = useAppStore((s) => s.toasts)
  const sheetOpen = useAppStore((s) => s.sheet.open)
  const dismiss = useAppStore((s) => s.dismissToast)

  return createPortal(
    <div className={`toasts ${sheetOpen ? 'is-raised' : ''}`} role="status" aria-live="polite" data-testid="toasts">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            className="toast"
            initial={{ opacity: 0, y: sheetOpen ? -14 : 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95, transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] } }}
            transition={{ type: 'spring', stiffness: 430, damping: 30 }}
            data-testid="toast"
          >
            <ToastIcon tone={toast.tone} />
            <span>{toast.message}</span>
            {toast.actionLabel && toast.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  toast.action?.()
                  dismiss(toast.id)
                }}
              >
                {toast.actionLabel}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  )
}
