import { motion, useReducedMotion } from 'motion/react'

/** One small bee that lands on the ledger after a dotted flight trail draws in. */
export function BeeFlight() {
  const reduce = useReducedMotion()
  return (
    <svg className="bee-flight" viewBox="0 0 110 64" aria-hidden="true" focusable="false">
      <motion.path
        d="M2 56 C 20 56, 22 18, 44 19 C 60 20, 64 38, 84 33"
        fill="none"
        stroke="rgba(255,246,222,.55)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="0.5 6.5"
        initial={reduce ? undefined : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.25 }}
      />
      <g transform="translate(86 30) rotate(14)">
        <motion.g
          initial={reduce ? undefined : { opacity: 0, x: -14, y: 10, scale: 0.5 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 16, delay: 0.55 }}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        >
          <ellipse cx="-1" cy="-9" rx="7.5" ry="4.6" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" transform="rotate(-28 -1 -9)" />
          <ellipse cx="7" cy="-10" rx="6.4" ry="4" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" transform="rotate(16 7 -10)" />
          <ellipse cx="2" cy="0" rx="10.5" ry="7" fill="var(--honey)" stroke="var(--ink)" strokeWidth="2.2" />
          <path d="M-1 -6.5 V 6.5 M 5 -6 V 6" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="-8.5" cy="-0.5" r="3.8" fill="var(--ink)" />
        </motion.g>
      </g>
    </svg>
  )
}
