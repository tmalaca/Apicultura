import type { Category, Tone } from './types'
import { TONES } from './types'

export const ICON_KEYS = [
  'candy',
  'wheat',
  'pill',
  'flame',
  'package',
  'crown',
  'container',
  'truck',
  'fuel',
  'receipt',
  'tag',
  'droplets',
  'bug',
  'boxes',
  'leaf',
  'briefcase',
  'home',
  'heart',
  'book',
  'gift'
] as const

export type IconKey = (typeof ICON_KEYS)[number]

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'acucar', name: 'Açúcar', icon: 'candy', tone: 'honey', unit: 'kg', quick: true, quickQuantities: [1, 5, 25], example: 'Saco de açúcar 25 kg' },
  { id: 'alimentacao', name: 'Alimentação', icon: 'wheat', tone: 'amber', unit: 'kg', quick: true, quickQuantities: [1, 5, 10], example: 'Xarope ou pasta de alimentação' },
  { id: 'medicamentos', name: 'Medicamentos', icon: 'pill', tone: 'berry', unit: 'un', quick: true, quickQuantities: [1, 2, 5], example: 'Apivar ou ácido oxálico' },
  { id: 'cera', name: 'Cera', icon: 'flame', tone: 'clay', unit: 'kg', quick: true, quickQuantities: [1, 5], example: 'Lâminas de cera' },
  { id: 'material', name: 'Material', icon: 'package', tone: 'sky', unit: 'un', quick: true, quickQuantities: [], example: 'Caixa nova ou fato de apicultor' },
  { id: 'rainhas', name: 'Rainhas e enxames', icon: 'crown', tone: 'rose', unit: 'un', quick: true, quickQuantities: [], example: 'Rainha fecundada' },
  { id: 'colheita', name: 'Colheita e embalagens', icon: 'container', tone: 'pine', unit: 'un', quick: false, quickQuantities: [], example: 'Potes de 500 g' },
  { id: 'apiario', name: 'Apiário e transporte', icon: 'truck', tone: 'stone', unit: '', quick: false, quickQuantities: [], example: 'Transporte ao apiário' },
  { id: 'combustivel', name: 'Combustível', icon: 'fuel', tone: 'olive', unit: 'L', quick: false, quickQuantities: [], example: 'Gasóleo' },
  { id: 'servicos', name: 'Serviços e quotas', icon: 'receipt', tone: 'mint', unit: '', quick: false, quickQuantities: [], example: 'Quota da associação' },
  { id: 'outros', name: 'Outros', icon: 'tag', tone: 'stone', unit: '', quick: false, quickQuantities: [] }
]

export const UNITS = ['kg', 'g', 'L', 'ml', 'un', 'm', 'h', ''] as const

/** Lowercase, no accents, single spaces. Used to match names typed in Excel. */
export function foldLabel(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function cleanName(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function sameCategoryName(a: string, b: string): boolean {
  if (a === b) return true
  // Tolerate singular/plural typed in Excel ("medicamento" vs "Medicamentos").
  return `${a}s` === b || a === `${b}s`
}

function findMatching(categories: Category[], folded: string): Category | undefined {
  return categories.find((c) => {
    const name = foldLabel(c.name)
    return sameCategoryName(folded, name) || sameCategoryName(folded, c.id)
  })
}

/** Maps "acucar", "AÇÚCAR " or "Açúcar" to the canonical category name; unknown names are kept clean. */
export function resolveCategoryName(raw: string, categories: Category[]): string {
  const clean = cleanName(raw)
  if (clean === '') return ''
  const found = findMatching(categories, foldLabel(clean))
  return found ? found.name : clean
}

export function findCategory(categories: Category[], name: string): Category | undefined {
  return findMatching(categories, foldLabel(name))
}

export function iconForCategory(categories: Category[], name: string): string {
  return findCategory(categories, name)?.icon ?? 'tag'
}

export function toneForCategory(categories: Category[], name: string): Tone {
  return findCategory(categories, name)?.tone ?? 'stone'
}

/** Adds categories typed in Excel that are not known yet; never mutates the input. */
export function ensureCategories(categories: Category[], names: string[], newId: () => string): Category[] {
  const result = [...categories]
  for (const raw of names) {
    const name = cleanName(raw)
    if (name === '') continue
    if (result.some((c) => foldLabel(c.name) === foldLabel(name))) continue
    const used = new Set(result.map((c) => c.tone))
    const tone = TONES.find((t) => !used.has(t)) ?? TONES[result.length % TONES.length]
    result.push({
      id: `cat-${newId()}`,
      name,
      icon: 'tag',
      tone,
      unit: '',
      quick: false,
      quickQuantities: []
    })
  }
  return result
}

export function quickCategories(categories: Category[]): Category[] {
  const quick = categories.filter((c) => c.quick)
  return quick.length >= 2 ? quick : categories.slice(0, 2)
}

/** Up to six quick categories around the centre one in the honeycomb. */
export function hexQuickCategories(categories: Category[]): { center: Category; around: Category[] } {
  const quick = quickCategories(categories)
  return { center: quick[0], around: quick.slice(1, 7) }
}

export function sortedCategories(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => a.name.localeCompare(b.name, 'pt-PT'))
}
