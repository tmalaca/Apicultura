import type { CSSProperties } from 'react'
import {
  Book,
  Boxes,
  Briefcase,
  Bug,
  Candy,
  Container,
  Crown,
  Droplets,
  Flame,
  Fuel,
  Gift,
  Heart,
  House,
  Leaf,
  Package,
  Pill,
  Receipt,
  Tag,
  Truck,
  Wheat,
  type LucideIcon
} from 'lucide-react'
import type { Tone } from '../../core/types'

const ICONS: Record<string, LucideIcon> = {
  candy: Candy,
  wheat: Wheat,
  pill: Pill,
  flame: Flame,
  package: Package,
  crown: Crown,
  container: Container,
  truck: Truck,
  fuel: Fuel,
  receipt: Receipt,
  tag: Tag,
  droplets: Droplets,
  bug: Bug,
  boxes: Boxes,
  leaf: Leaf,
  briefcase: Briefcase,
  home: House,
  heart: Heart,
  book: Book,
  gift: Gift
}

export const CATEGORY_ICONS = Object.keys(ICONS)

export function CategoryIcon({ icon, size = 18, strokeWidth = 2.2 }: { icon: string; size?: number; strokeWidth?: number }) {
  const Icon = ICONS[icon] ?? Tag
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}

export function toneStyle(tone: string): CSSProperties {
  const safe = typeof tone === 'string' ? tone : 'stone'
  return {
    '--tone': `var(--tone-${safe})`,
    '--tone-ink': `var(--tone-${safe}-ink)`
  } as CSSProperties
}

export function CategoryHex({
  icon,
  tone,
  size = 'md',
  className
}: {
  icon: string
  tone: Tone | string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 22 : size === 'xl' ? 28 : 19
  return (
    <span className={`cat-hex ${size === 'md' ? '' : size} ${className ?? ''}`} style={toneStyle(tone)} aria-hidden="true">
      <CategoryIcon icon={icon} size={iconSize} />
    </span>
  )
}
