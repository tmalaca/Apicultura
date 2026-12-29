import { ChevronRight, Smartphone } from 'lucide-react'
import { apkDownloadUrl } from '../lib/platform'

/** Settings section shown on the web/PWA: download the sideloadable Android APK. */
export function AndroidSection() {
  return (
    <section className="settings-section" data-testid="settings-android">
      <div className="settings-section-head">
        <h2 className="section-title">Android</h2>
        <p className="settings-desc">
          Leva o Favo como app nativa. O APK funciona offline e tem os mesmos atalhos, Excel e análise; a cópia instalada
          no telemóvel guarda os seus próprios dados.
        </p>
      </div>
      <div className="action-list">
        <a className="action-row" href={apkDownloadUrl()} download="favo.apk" data-testid="download-apk">
          <span className="action-row-icon" aria-hidden="true">
            <Smartphone size={19} />
          </span>
          <span className="action-row-main">
            <span className="action-row-title">Descarregar APK (Android 8+)</span>
            <span className="action-row-sub">
              Abre no telemóvel, permite a instalação de apps desconhecidas e instala. Versão 0.1.0.
            </span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}
