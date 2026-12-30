import { useEffect, useState, type FormEvent } from 'react'
import { PROFILE_IDS, PROFILES, cleanGroupVocabulary, getProfile } from '../../core/profiles'
import type { ProfileId } from '../../core/types'
import { useAppStore } from '../../state/store'

export function ProfileSection() {
  const profileId = useAppStore((s) => s.settings.profileId)
  const group = useAppStore((s) => s.settings.group)
  const applyProfile = useAppStore((s) => s.applyProfile)
  const setGroupVocabulary = useAppStore((s) => s.setGroupVocabulary)
  const pushToast = useAppStore((s) => s.pushToast)

  const [nextProfile, setNextProfile] = useState<ProfileId>(profileId)
  const [singular, setSingular] = useState(group.singular)
  const [plural, setPlural] = useState(group.plural)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => setNextProfile(profileId), [profileId])
  useEffect(() => {
    setSingular(group.singular)
    setPlural(group.plural)
    setError(null)
  }, [group.singular, group.plural])

  const profile = getProfile(profileId)

  async function apply() {
    if (busy || nextProfile === profileId) return
    setBusy(true)
    try {
      const { added } = await applyProfile(nextProfile)
      const next = PROFILES[nextProfile]
      pushToast({
        tone: 'success',
        message:
          added > 0
            ? `Perfil ${next.name} aplicado · ${added} ${added === 1 ? 'categoria nova' : 'categorias novas'}`
            : `Perfil ${next.name} aplicado. As categorias já existiam.`
      })
    } finally {
      setBusy(false)
    }
  }

  async function saveVocabulary(event: FormEvent) {
    event.preventDefault()
    const result = cleanGroupVocabulary(singular, plural)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    await setGroupVocabulary(result.group)
    pushToast({ tone: 'success', message: `Campo «${result.group.singular}» guardado.` })
  }

  return (
    <section className="settings-section" data-testid="settings-profile">
      <div className="settings-section-head">
        <h2 className="section-title">Perfil e vocabulário</h2>
        <p className="settings-desc">
          O perfil escolhe as categorias sugeridas e o nome do campo de agrupamento. Mudar de perfil acrescenta as
          categorias que faltam e nunca apaga as existentes.
        </p>
      </div>
      <div className="profile-settings-panel">
        <div className="profile-settings-row">
          <label className="field">
            <span className="field-label">Perfil</span>
            <select
              className="select"
              value={nextProfile}
              onChange={(event) => setNextProfile(event.target.value as ProfileId)}
              aria-label="Perfil do Favo"
              data-testid="profile-select"
            >
              {PROFILE_IDS.map((id) => (
                <option key={id} value={id}>
                  {PROFILES[id].name} — {PROFILES[id].summary}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => void apply()}
            disabled={busy || nextProfile === profileId}
            data-testid="apply-profile"
          >
            Aplicar perfil
          </button>
        </div>
        <p className="profile-settings-current">
          Perfil ativo: <strong>{profile.name}</strong>. Vocabulário: {group.singular} / {group.plural}.
        </p>
        <form onSubmit={saveVocabulary} className="profile-settings-row" noValidate>
          <label className="field">
            <span className="field-label">Nome no singular</span>
            <input
              className="input"
              value={singular}
              onChange={(event) => {
                setSingular(event.target.value)
                setError(null)
              }}
              maxLength={24}
              data-testid="group-singular-input"
            />
          </label>
          <label className="field">
            <span className="field-label">Nome no plural</span>
            <input
              className="input"
              value={plural}
              onChange={(event) => {
                setPlural(event.target.value)
                setError(null)
              }}
              maxLength={24}
              data-testid="group-plural-input"
            />
          </label>
          <button type="submit" className="btn btn-primary btn-sm" data-testid="save-group">
            Guardar vocabulário
          </button>
        </form>
        {error && (
          <p className="form-error" role="alert" data-testid="group-error">
            {error}
          </p>
        )}
        <p className="profile-settings-lead">
          Aparece no formulário, nos filtros e na análise como <strong>{group.singular}</strong> /{' '}
          <strong>{group.plural}</strong>. No Excel, a coluna aceita estes nomes e mantém «Apiário» nos ficheiros antigos.
        </p>
      </div>
    </section>
  )
}
