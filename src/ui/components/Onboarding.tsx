import { motion, type Variants } from 'motion/react'
import { ArrowRight, FileSpreadsheet, Hexagon, WifiOff } from 'lucide-react'
import { useAppStore } from '../../state/store'
import { BrandMark } from './Logo'

const rise: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }
}

export function Onboarding() {
  const completeOnboarding = useAppStore((s) => s.completeOnboarding)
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
          As despesas do apiário, num toque. E o teu Excel sempre em dia.
        </motion.p>

        <motion.div className="onboarding-features" variants={rise}>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <Hexagon size={18} />
            </span>
            <div>
              <strong>Atalhos do apiário</strong>
              <p>Açúcar, alimentação, medicamentos, cera e material a um toque.</p>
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
              <p>Registas no apiário e as alterações seguem para o Excel quando houver internet.</p>
            </div>
          </div>
        </motion.div>

        <motion.button
          type="button"
          className="btn btn-primary btn-block onboarding-cta"
          variants={rise}
          whileTap={{ scale: 0.97 }}
          onClick={() => void completeOnboarding()}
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
