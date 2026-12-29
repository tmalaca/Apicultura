import { motion } from 'motion/react'

export function Switch({
  checked,
  onChange,
  label,
  testId
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  testId?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
      data-testid={testId}
    >
      <motion.span
        className="switch-knob"
        animate={{ x: checked ? 18 : 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      />
    </button>
  )
}
