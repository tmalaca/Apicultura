import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.tmalaca.favo',
  appName: 'Favo',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
}

export default config
