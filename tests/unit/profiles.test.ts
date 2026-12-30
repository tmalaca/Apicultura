import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES, ICON_KEYS, hexQuickCategories } from '../../src/core/categories'
import { PROFILE_IDS, PROFILES, cleanGroupVocabulary, getProfile, mergeProfileCategories } from '../../src/core/profiles'
import { TONES, type Category, type Settings } from '../../src/core/types'
import { applyProfileSettings, defaultSettings, normalizeSettings, onboardingSettings, withGroupVocabulary } from '../../src/core/settings'

describe('profiles', () => {
  it('offers Apiário, Casa, Obra and Outro with valid categories and group names', () => {
    expect(PROFILE_IDS).toEqual(['apiario', 'casa', 'obra', 'negocio', 'viagem', 'outro'])
    for (const id of PROFILE_IDS) {
      const profile = PROFILES[id]
      expect(profile.id).toBe(id)
      expect(profile.name.length).toBeGreaterThan(0)
      expect(profile.summary.length).toBeGreaterThan(0)
      expect(profile.group.singular.length).toBeGreaterThan(0)
      expect(profile.group.plural.length).toBeGreaterThan(0)
      expect(profile.categories.length).toBeGreaterThanOrEqual(6)
      expect(new Set(profile.categories.map((c) => c.id)).size).toBe(profile.categories.length)
      expect(new Set(profile.categories.map((c) => c.name)).size).toBe(profile.categories.length)
      for (const category of profile.categories) {
        expect(ICON_KEYS).toContain(category.icon)
        expect(TONES).toContain(category.tone)
        expect(category.quickQuantities.every((n) => n > 0)).toBe(true)
      }
      const { center, around } = hexQuickCategories(profile.categories)
      expect(center.name).toBe(profile.categories.find((c) => c.quick)?.name)
      expect(around).toHaveLength(5)
    }
    expect(PROFILES.apiario.categories).toEqual(DEFAULT_CATEGORIES)
    expect(PROFILES.casa.group).toEqual({ singular: 'Divisão', plural: 'Divisões' })
    expect(PROFILES.obra.group).toEqual({ singular: 'Fase', plural: 'Fases' })
    expect(PROFILES.negocio.group).toEqual({ singular: 'Cliente', plural: 'Clientes' })
    expect(PROFILES.viagem.group).toEqual({ singular: 'Etapa', plural: 'Etapas' })
    expect(PROFILES.negocio.categories.some((c) => c.name === 'Stock')).toBe(true)
    expect(PROFILES.viagem.categories.some((c) => c.name === 'Alojamento')).toBe(true)
  })

  it('falls back to Apiário for unknown or missing profiles', () => {
    expect(getProfile('casa').id).toBe('casa')
    expect(getProfile(undefined).id).toBe('apiario')
    expect(getProfile('desconhecido').id).toBe('apiario')
  })

  it('merges missing profile categories without deleting or duplicating existing ones', () => {
    const mine: Category = { id: 'cat-mine', name: 'Minha', icon: 'tag', tone: 'stone', unit: '', quick: false, quickQuantities: [] }
    const current = [...DEFAULT_CATEGORIES.slice(0, 2), mine]
    const merged = mergeProfileCategories(current, PROFILES.casa)
    expect(merged.slice(0, 3)).toEqual(current)
    expect(merged.some((c) => c.name === 'Minha')).toBe(true)
    expect(merged.filter((c) => c.name === 'Alimentação')).toHaveLength(1)
    expect(merged.some((c) => c.name === 'Casa')).toBe(true)
    expect(mergeProfileCategories(merged, PROFILES.casa)).toEqual(merged)
  })

  it('validates group vocabulary labels', () => {
    expect(cleanGroupVocabulary('  Divisão ', '  Divisões ')).toEqual({
      ok: true,
      group: { singular: 'Divisão', plural: 'Divisões' }
    })
    expect(cleanGroupVocabulary('', 'Zonas').ok).toBe(false)
    expect(cleanGroupVocabulary('Zona', '').ok).toBe(false)
    expect(cleanGroupVocabulary('a'.repeat(25), 'Zonas').ok).toBe(false)
  })
})


describe('settings with profiles', () => {
  it('fills profile and group defaults when loading settings saved before profiles', () => {
    const legacy = {
      onboarded: true,
      theme: 'night',
      categories: DEFAULT_CATEGORIES,
      autoSync: true,
      drive: null
    } as unknown as Settings
    const { settings, migrated } = normalizeSettings(legacy)
    expect(migrated).toBe(true)
    expect(settings.profileId).toBe('apiario')
    expect(settings.group).toEqual({ singular: 'Apiário', plural: 'Apiários' })
    expect(settings.theme).toBe('night')
    expect(normalizeSettings(null).settings.onboarded).toBe(false)
    expect(normalizeSettings(settings).migrated).toBe(false)
  })

  it('applies the chosen profile on onboarding and keeps categories when switching later', () => {
    const base = defaultSettings()
    const casa = onboardingSettings(base, 'casa')
    expect(casa).toMatchObject({ onboarded: true, profileId: 'casa', group: { singular: 'Divisão', plural: 'Divisões' } })
    expect(casa.categories.some((c) => c.name === 'Casa')).toBe(true)
    expect(casa.categories.some((c) => c.name === 'Açúcar')).toBe(false)
    const moved = applyProfileSettings(casa, 'obra')
    expect(moved.settings.profileId).toBe('obra')
    expect(moved.settings.group).toEqual({ singular: 'Fase', plural: 'Fases' })
    expect(moved.added).toBeGreaterThan(0)
    expect(moved.settings.categories.some((c) => c.name === 'Materiais')).toBe(true)
    expect(moved.settings.categories.some((c) => c.name === 'Casa')).toBe(true)
    const quick = moved.settings.categories.filter((c) => c.quick)
    expect(quick).toHaveLength(6)
    expect(quick[0].name).toBe('Materiais')
    expect(moved.settings.categories.find((c) => c.name === 'Casa')?.quick).toBe(false)
    expect(applyProfileSettings(moved.settings, 'obra')).toMatchObject({ added: 0 })
    const renamed = withGroupVocabulary(casa, { singular: 'Zona', plural: 'Zonas' })
    expect(renamed.group).toEqual({ singular: 'Zona', plural: 'Zonas' })
    expect(casa.group).toEqual({ singular: 'Divisão', plural: 'Divisões' })
  })
})
