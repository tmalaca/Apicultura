import { motion, useReducedMotion } from 'motion/react'

function Digit({ digit }: { digit: number }) {
  return (
    <span className="roll-digit" aria-hidden="true">
      <motion.span
        className="roll-column"
        initial={false}
        animate={{ y: `${-digit * 10}%` }}
        transition={{ type: 'spring', stiffness: 260, damping: 26, mass: 0.9 }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span className="roll-cell" key={n}>
            {n}
          </span>
        ))}
      </motion.span>
    </span>
  )
}

/**
 * Odometer figure: digits roll vertically to their new value (Kites Motion text-effects).
 * Screen readers get the final text through a visually hidden copy; reduced motion shows it flat.
 */
export function RollingNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion()
  const text = format(value)
  return (
    <span className="rolling">
      <span className="sr-only">{text}</span>
      {reduce ? (
        <span aria-hidden="true">{text}</span>
      ) : (
        <span className="roll-chars" aria-hidden="true">
          {text.split('').map((ch, index) =>
            /\d/.test(ch) ? (
              <Digit key={index} digit={Number(ch)} />
            ) : (
              <span className="roll-static" key={index}>
                {ch === ' ' ? '\u00a0' : ch}
              </span>
            )
          )}
        </span>
      )}
    </span>
  )
}
