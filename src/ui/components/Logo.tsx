export function BrandMark({ className = 'brand-mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 52" aria-hidden="true" focusable="false">
      <path
        d="M24 2.5 44.35 14v24L24 50 3.65 38V14Z"
        fill="var(--honey)"
        stroke="var(--ink)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M24 13.5 34.83 19.75v12.5L24 38.5 13.17 32.25v-12.5Z" fill="var(--ink)" strokeLinejoin="round" />
      <circle cx="24" cy="26" r="4.1" fill="var(--honey)" />
    </svg>
  )
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a className="brand" href="#/" aria-label="Favo — início">
      <BrandMark className={compact ? 'brand-mark sm' : 'brand-mark'} />
      <span>
        <span className="brand-name">Favo</span>
        {!compact && <span className="brand-tag" style={{ display: 'block' }}>Despesas num toque</span>}
      </span>
    </a>
  )
}
