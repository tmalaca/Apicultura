# App Android (APK)

**Estado (29/12/2026): APK construído, publicado e verificado num emulador Android 14 headless.**

- **Descarregar:** <https://tmalaca.github.io/Apicultura/apk/favo.apk> (também em **Ajustes → Android** na PWA, ou
  como artefacto `favo-debug-apk` no workflow de CI).
- **Identidade:** `com.tmalaca.favo` · versão `0.1.0` (versionCode 1) · Android 8.0+ (minSdk 26) · targetSdk 37.
- **Tamanho:** ~8,7 MB (build debug assinada com a chave de debug — instalável por sideload; não serve para a Play Store).

## O que funciona no APK

Tudo o que a app faz offline: onboarding, favo de atalhos, registo/edição/anulação de despesas, análise,
categorias, tema dia/noite, Importar Excel, Descarregar Excel e modelo. O botão Voltar do Android fecha o
formulário aberto, em Ajustes volta ao Início e, no Início, sai da app. O ícone e o splash screen usam a marca do Favo.

## O que fica para depois no APK

A **ligação automática ao Google Drive**. A WebView do Android não pode usar o login Google embutido (o token
model do browser é bloqueado com `disallowed_useragent`); são precisos Authorization Code + PKCE com Chrome Custom
Tabs e um cliente OAuth **Android** (package + SHA-1) no Google Cloud. Enquanto isso:

- Ajustes → Google Drive mostra um aviso ("Google Drive no APK — fica para uma próxima versão").
- A app funciona localmente; troca-se o Excel com **Importar Excel** e **Descarregar Excel**.
- A PWA no browser continua com a sincronização automática (basta o Client ID web em `docs/GOOGLE_DRIVE_SETUP.md`).
- O APK tem armazenamento próprio (não partilha o IndexedDB do browser) e não regista service worker — cada APK novo
  traz os assets atuais, sem caches antigas.

## Instalar no telemóvel

1. Abre <https://tmalaca.github.io/Apicultura/apk/favo.apk> no Chrome do Android.
2. Quando o Android pedir, permite a instalação de aplicações desconhecidas para o Chrome.
3. Toca em **Instalar** e abre o **Favo**.

## Como é construído

- **Capacitor 9** (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`), projeto nativo em `android/`,
  configuração em `capacitor.config.ts` (`webDir: dist`, `androidScheme: https`).
- `npm run build:mobile` = `BASE_PATH=/ vite build && cap sync android`. A base tem de ser `/` porque dentro do
  Capacitor a app é servida em `https://localhost/` (com `/Apicultura/` os assets não carregam).
- `npm run android:apk` = `cd android && ./gradlew assembleDebug --no-daemon`.
- `npm run android:build` = os dois passos.
- Requisitos locais: **JDK 21** (`brew install openjdk@21`; o JDK 17 falha com `invalid source release: 21`),
  Android SDK com `platforms;android-37.0` e `build-tools;37.0.0`, `ANDROID_HOME`/`ANDROID_SDK_ROOT` definidos.
- Ícones e splash: `npm run android:assets` (gera `assets/*.png` com Playwright a partir do símbolo do Favo e corre
  `capacitor-assets generate --android`).
- **CI**: o job `android` em `.github/workflows/ci.yml` compila o APK e guarda o artefacto `favo-debug-apk`;
  `.github/workflows/pages.yml` compila-o e publica-o em `dist/apk/favo.apk` ao lado da PWA.

## Verificação feita

- **Build local:** `BUILD SUCCESSFUL` (AGP 9.4.1, Gradle 9.8.2), `app-debug.apk` com ~8,7 MB.
- **Emulador Android 14** (AVD `colony34`, instância `-read-only -port 5590` própria, sem janela; os emuladores
  existentes não foram tocados). O percurso foi conduzido por WebView DevTools (`adb forward` + CDP em bruto):
  12 verificações passaram — onboarding, favo com 7 atalhos, registo de Açúcar de 25,50 €, despesa em Últimas
  despesas, aviso do Google Drive no APK em Ajustes, ausência do botão de ligar Drive, Importar/Descarregar Excel
  presentes, exportação do Excel gera ficheiro, Voltar fecha o formulário → Ajustes → Início → sai da app, zero
  exceções/erros de consola. Capturas em `verification/apk-*.png`.
- **Não provado:** instalação num telemóvel Android físico e sincronização com o Google Drive dentro do APK (depende
  do cliente OAuth Android, adiado). O modo avião não muda o chip no APK porque o Drive não está ligado lá
  (`deriveSyncChip` devolve "Só neste dispositivo" antes de olhar para a rede).

## Próximo passo (Drive dentro do APK)

1. Criar um cliente OAuth **Android** no Google Cloud com package `com.tmalaca.favo` e o SHA-1 da keystore que assina
   o APK (para testes, a keystore de debug em `~/.android/debug.keystore`; para uma versão assinada, a keystore de release).
2. No nativo, trocar o `GoogleAuth` (token model) por Authorization Code + PKCE com `@capacitor/browser` (Custom Tab)
   e redirect `com.tmalaca.favo:/oauth2redirect`; guardar o refresh token em armazenamento seguro.
3. Reativar o painel do Drive em Ajustes quando `isNativeApp()` e testar no emulador com o Drive simulado ou conta real.

Ver ADR 0003 para o modelo de autenticação.
