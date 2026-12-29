import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function Sheet({
  open,
  onClose,
  title,
  children,
  wide = false,
  testId
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  wide?: boolean
  testId?: string
}) {
  const dragControls = useDragControls()
  const panelRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 720px)').matches
  )

  useEffect(() => {
    const media = window.matchMedia('(min-width: 720px)')
    const onChange = () => setIsDesktop(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  // Move focus into the dialog on open and give it back to the trigger on close.
  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panelRef.current?.focus({ preventScroll: true })
    return () => {
      const previous = previousFocusRef.current
      previousFocusRef.current = null
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null)
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!panel.contains(active)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    // Android hardware back (forwarded by App): close this sheet instead of leaving the screen.
    const onNativeBack = (event: Event) => {
      event.preventDefault()
      onClose()
    }
    document.addEventListener('keydown', onKey)
    window.addEventListener('favo:back', onNativeBack)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('favo:back', onNativeBack)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  // Swipe the handle or the header down to dismiss on touch layouts (Kites gesture-physics).
  const startDrag = (event: ReactPointerEvent) => {
    if (isDesktop) return
    if ((event.target as HTMLElement).closest('button, input, textarea, select, a')) return
    dragControls.start(event)
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
          data-testid="sheet-backdrop"
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            className={`sheet-panel ${wide ? 'sheet-wide' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            drag={isDesktop ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 700) onClose()
            }}
            initial={{ opacity: 0, y: 64 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 48, transition: { duration: 0.2, ease: [0.7, 0, 0.84, 0] } }}
            transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 1 }}
            data-testid={testId ?? 'sheet-panel'}
          >
            <div className="sheet-handle" onPointerDown={startDrag}>
              <span />
            </div>
            <div className="sheet-head" onPointerDown={startDrag}>
              <h2 className="sheet-title" id={titleId}>
                {title}
              </h2>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
                <X size={20} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
