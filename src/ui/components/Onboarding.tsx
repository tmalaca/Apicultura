import { motion, type Variants } from 'motion/react'
import { ArrowRight, Briefcase, Check, FileSpreadsheet, Hammer, Hexagon, House, Plane, Tag, WifiOff, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { PROFILE_IDS, PROFILES } from '../../core/profiles'
import type { ProfileId } from '../../core/types'
import { useAppStore } from '../../state/store'
import { BrandMark } from './Logo'

const rise: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }
}

const PROFILE_ICONS: Record<ProfileId, LucideIcon> = {
  apiario: Hexagon,
  casa: House,
  obra: Hammer,
  negocio: Briefcase,
  viagem: Plane,
  outro: Tag
}

export function Onboarding() {
  const completeOnboarding = useAppStore((s) => s.completeOnboarding)
  const [selected, setSelected] = useState<ProfileId | null>(null)
  const selectedProfile = selected ? PROFILES[selected] : null

  return (
    <motion.div
      className="onboarding"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      data-testid="onboarding"
    >
      <motion.div
        className="onboarding-card"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } }}
      >
        <motion.div className="onboarding-art" variants={rise}>
          <BrandMark className="brand-mark" />
        </motion.div>
        <motion.h1 className="onboarding-title" variants={rise}>
          Favo
        </motion.h1>
        <motion.p className="onboarding-lede" variants={rise}>
          As despesas do dia a dia, num toque. E o teu Excel sempre em dia.
        </motion.p>

        <motion.div className="onboarding-profiles" variants={rise} role="group" aria-label="Perfil do Favo">
          <span className="onboarding-profiles-label">Para que é o Favo?</span>
          <div className="profile-grid">
            {PROFILE_IDS.map((id) => {
              const profile = PROFILES[id]
              const Icon = PROFILE_ICONS[id]
              const active = selected === id
              return (
                <button
                  key={id}
                  type="button"
                  className={`profile-card ${active ? 'is-active' : ''}`}
                  onClick={() => setSelected(id)}
                  aria-pressed={active}
                  data-testid={`profile-${id}`}
                >
                  <span className="profile-ico" aria-hidden="true">
                    <Icon size={17} strokeWidth={2.3} />
                  </span>
                  <span className="profile-txt">
                    <strong>{profile.name}</strong>
                    <small>{profile.summary}</small>
                  </span>
                  {active && <Check size={15} className="profile-check" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
          {selectedProfile && (
            <p className="profile-preview" data-testid="profile-preview">
              Atalhos: {selectedProfile.categories.filter((c) => c.quick).slice(0, 6).map((c) => c.name).join(' · ')}
              <span> · {selectedProfile.group.singular} / {selectedProfile.group.plural}</span>
            </p>
          )}
        </motion.div>

        <motion.div className="onboarding-features" variants={rise}>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <Hexagon size={18} />
            </span>
            <div>
              <strong>Atalhos ao teu jeito</strong>
              <p>As categorias do perfil ficam no favo num toque. Podes mudar tudo em Ajustes.</p>
            </div>
          </div>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <strong>O teu Excel, em dia</strong>
              <p>Sincroniza com o Google Drive nos dois sentidos ou descarrega-o quando quiseres.</p>
            </div>
          </div>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <WifiOff size={18} />
            </span>
            <div>
              <strong>Funciona sem rede</strong>
              <p>Registas onde estiveres e as alterações seguem para o Excel quando houver internet.</p>
            </div>
          </div>
        </motion.div>

        <motion.button
          type="button"
          className="btn btn-primary btn-block onboarding-cta"
          variants={rise}
          whileTap={{ scale: 0.97 }}
          disabled={!selected}
          onClick={() => selected && void completeOnboarding(selected)}
          data-testid="onboarding-start"
        >
          Começar
          <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
        </motion.button>
        <motion.p className="onboarding-foot" variants={rise}>
          Podes ligar o Google Drive depois, em Ajustes.
        </motion.p>
      </motion.div>
    </motion.div>
  )
}
