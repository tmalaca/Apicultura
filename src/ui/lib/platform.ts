import { Capacitor } from '@capacitor/core'

/** True inside the Capacitor Android shell (the installed APK), false in the browser/PWA. */
export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

/** Public URL of the sideloadable APK, hosted next to the PWA on GitHub Pages. */
export function apkDownloadUrl(): string {
  return `${import.meta.env.BASE_URL}apk/favo.apk`
}
