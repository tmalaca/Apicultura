import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useAppStore } from '../../state/store'

export function Toasts() {
  const toasts = useAppStore((s) => s.toasts)
  const dismiss = useAppStore((s) => s.dismissToast)

  return createPortal(
    <div className="toasts" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            className="toast"
            initial={{ opacity: 0, y: 14, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95, transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            data-testid="toast"
          >
            {toast.tone === 'success' && <CircleCheck size={18} aria-hidden="true" />}
            {toast.tone === 'error' && <CircleAlert size={18} aria-hidden="true" />}
            {toast.tone === 'info' && <Info size={18} aria-hidden="true" />}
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
