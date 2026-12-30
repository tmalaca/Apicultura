import { DEFAULT_CATEGORIES, foldLabel } from './categories'
import { DEFAULT_GROUP, getProfile, mergeProfileCategories } from './profiles'
import type { Category, GroupVocabulary, ProfileId, Settings } from './types'

export function defaultSettings(): Settings {
  return {
    onboarded: false,
    theme: 'auto',
    profileId: 'apiario',
    group: { ...DEFAULT_GROUP },
    categories: DEFAULT_CATEGORIES,
    autoSync: true,
    drive: null
  }
}

/** Fills the fields added after 0.1.0 so existing local databases keep working. */
export function normalizeSettings(stored: Partial<Settings> | null): { settings: Settings; migrated: boolean } {
  if (!stored) return { settings: defaultSettings(), migrated: true }
  const migrated = !stored.profileId || !stored.group || !stored.categories
  const settings: Settings = {
    ...defaultSettings(),
    ...stored,
    profileId: stored.profileId ?? 'apiario',
    group: stored.group ? { ...stored.group } : { ...DEFAULT_GROUP },
    categories: stored.categories ?? DEFAULT_CATEGORIES
  }
  return { settings, migrated }
}

export function onboardingSettings(settings: Settings, profileId?: ProfileId): Settings {
  const profile = getProfile(profileId ?? 'apiario')
  return {
    ...settings,
    onboarded: true,
    profileId: profile.id,
    group: { ...profile.group },
    categories: profile.categories.map((c) => ({ ...c, quickQuantities: [...c.quickQuantities] }))
  }
}

/**
 * Switching profile adds missing categories, puts the profile's shortcuts first and resets the
 * vocabulary; existing categories and expenses stay (old shortcuts stop being quick).
 */
export function applyProfileSettings(settings: Settings, profileId: ProfileId): { settings: Settings; added: number } {
  const profile = getProfile(profileId)
  const merged = mergeProfileCategories(settings.categories, profile)
  const byName = new Map(merged.map((c) => [foldLabel(c.name), c]))
  const profileNames = new Set(profile.categories.map((c) => foldLabel(c.name)))
  const categories: Category[] = []
  for (const preset of profile.categories) {
    const existing = byName.get(foldLabel(preset.name))
    if (!existing) continue
    categories.push({
      ...existing,
      quick: preset.quick,
      quickQuantities: existing.quickQuantities.length > 0 ? existing.quickQuantities : [...preset.quickQuantities],
      example: existing.example ?? preset.example
    })
  }
  for (const existing of merged) {
    if (!profileNames.has(foldLabel(existing.name))) categories.push({ ...existing, quick: false })
  }
  return {
    settings: { ...settings, profileId: profile.id, group: { ...profile.group }, categories },
    added: merged.length - settings.categories.length
  }
}

export function withGroupVocabulary(settings: Settings, group: GroupVocabulary): Settings {
  return { ...settings, group: { ...group } }
}
