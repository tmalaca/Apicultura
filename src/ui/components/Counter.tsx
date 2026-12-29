import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/** Tweens a number whenever it changes; shows the exact value at rest and with reduced motion. */
export function Counter({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value)
  const previous = useRef(0)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (reduce) {
      previous.current = value
      setShown(value)
      return
    }
    const controls = animate(previous.current, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(v),
      onComplete: () => setShown(value)
    })
    previous.current = value
    return () => controls.stop()
  }, [value, reduce])

  return <span className="tabular">{format(shown)}</span>
}
