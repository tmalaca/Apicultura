import { motion, type Variants } from 'motion/react'
import { FileSpreadsheet, Hexagon, WifiOff } from 'lucide-react'
import { useAppStore } from '../../state/store'
import { BrandMark } from './Logo'

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } }
}

export function Onboarding() {
  const completeOnboarding = useAppStore((s) => s.completeOnboarding)
  return (
    <motion.div className="onboarding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }} data-testid="onboarding">
      <motion.div
        className="onboarding-card"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } } }}
      >
        <motion.div className="onboarding-art" variants={fadeUp}>
          <BrandMark className="brand-mark" />
        </motion.div>
        <motion.h1 className="onboarding-title" variants={fadeUp}>
          Favo
        </motion.h1>
        <motion.p className="onboarding-lede" variants={fadeUp}>
          As despesas do teu apiário, registadas num toque e sempre em dia no teu Excel.
        </motion.p>
        <motion.div className="onboarding-features" variants={fadeUp}>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <Hexagon size={19} />
            </span>
            <div>
              <strong>Atalhos do apiário</strong>
              <p>Açúcar, alimentação, medicamentos, cera e material a um toque.</p>
            </div>
          </div>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <FileSpreadsheet size={19} />
            </span>
            <div>
              <strong>O teu Excel, em dia</strong>
              <p>Sincroniza com o Google Drive nos dois sentidos ou descarrega-o quando quiseres.</p>
            </div>
          </div>
          <div className="onboarding-feature">
            <span className="feature-badge" aria-hidden="true">
              <WifiOff size={19} />
            </span>
            <div>
              <strong>Funciona sem rede</strong>
              <p>Registas no apiário e as alterações seguem para o Excel quando houver internet.</p>
            </div>
          </div>
        </motion.div>
        <motion.button
          type="button"
          className="btn btn-primary btn-block"
          variants={fadeUp}
          onClick={() => void completeOnboarding()}
          data-testid="onboarding-start"
        >
          Começar
        </motion.button>
        <motion.p className="onboarding-foot" variants={fadeUp}>
          Podes ligar o Google Drive depois, em Ajustes.
        </motion.p>
      </motion.div>
    </motion.div>
  )
}
