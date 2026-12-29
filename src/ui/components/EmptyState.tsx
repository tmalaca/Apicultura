import { motion } from 'motion/react'

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 90)
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`)
  }
  return pts.join(' ')
}

export function EmptyArt() {
  return (
    <motion.svg
      width="188"
      height="128"
      viewBox="0 0 188 128"
      role="img"
      aria-label="Favo de mel com uma abelha"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <path
        d="M118 66 C 128 50, 140 44, 152 44"
        fill="none"
        stroke="var(--ink-3)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="1 7"
      />
      <polygon points={hexPoints(64, 38, 24)} fill="var(--honey-soft)" stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round" />
      <polygon points={hexPoints(104.6, 38, 24)} fill="var(--honey)" stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round" />
      <polygon points={hexPoints(84.3, 73, 24)} fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round" />
      <g transform="translate(148 42) rotate(16)">
        <ellipse cx="0" cy="-9" rx="8" ry="5.5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.2" transform="rotate(-24 0 -9)" />
        <ellipse cx="8" cy="-11" rx="7" ry="4.6" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.2" transform="rotate(18 8 -11)" />
        <ellipse cx="2" cy="0" rx="11" ry="7.5" fill="var(--honey)" stroke="var(--ink)" strokeWidth="2.4" />
        <path d="M-1 -7 V 7 M 5 -6.5 V 6.5" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="-9" cy="-1" r="4.2" fill="var(--ink)" />
      </g>
    </motion.svg>
  )
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <EmptyArt />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  )
}
