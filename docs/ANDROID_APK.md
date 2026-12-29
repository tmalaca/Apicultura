# Android: PWA hoje, APK nativo a seguir

## Hoje (pronto, sem loja)

A build é uma PWA instalável: abre <https://tmalaca.github.io/Apicultura/> no Chrome do Android → menu (⋮) →
**Instalar aplicação**. Ganha ícone próprio, arranque em ecrã inteiro, funcionamento offline (service worker com
Workbox) e atualizações automáticas. O login Google funciona no Chrome (Custom Tab do sistema), por isso é o
caminho recomendado para já.

## APK nativo (ainda não construído)

**Estado: planeado, não provado.** Não há projeto Android nem APK nesta entrega. O ambiente de desenvolvimento
deste portátil já tem o Android SDK (`~/Library/Android/sdk`), por isso o caminho mais curto é embrulhar a mesma
PWA com Capacitor em vez de reescrever a app.

### Passos previstos

1. `npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/browser @capacitor/preferences`
   (e um plugin de armazenamento seguro para o refresh token).
2. `npx cap init "Favo" com.tmalaca.favo --web-dir dist` e `npx cap add android`; criar `capacitor.config.ts`
   com `server.androidScheme: 'https'` e `appId`.
3. **Login Google no APK**: a WebView do Android é bloqueada pelo Google para OAuth. Substituir o adaptador
   `GoogleAuth` (token model) por **Authorization Code + PKCE**:
   - criar um cliente OAuth do tipo **Android** (package `com.tmalaca.favo` + SHA-1 do keystore);
   - abrir o consentimento com `@capacitor/browser` (Custom Tab do sistema) e `redirect_uri` do tipo
     `com.tmalaca.favo:/oauth2redirect`;
   - trocar o código por tokens no endpoint `https://oauth2.googleapis.com/token` (sem segredo, PKCE), guardar o
     refresh token no armazenamento seguro e renovar o access token em silêncio.
   - O resto (`GoogleDriveGateway`, `runSync`, store, UI) não muda: só a porta de autenticação.
4. `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug` para um APK de teste; assinar
   e gerar `assembleRelease`/AAB para distribuição.
5. Verificar num emulador Android headless (`emulator -no-window`) com o mesmo e2e conceptual: onboarding, atalho
   Açúcar, importação e sincronização com o Drive simulado.

### Porque não agora

O pedido dizia "depois ter uma APK"; a PWA já cobre o uso diário no telemóvel, e o login nativo exige criar o
cliente OAuth Android na conta Google do dono (mesma dependência externa do Client ID web). Quando o dono quiser,
o trabalho é sobretudo de empacotamento e do fluxo PKCE — ver ADR 0003.
