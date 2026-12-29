# 0001 — PWA local-first com o Excel no Google Drive, sem backend

## Contexto
O dono quer registar despesas de apicultura no telemóvel (Android, no futuro APK) e no computador, mantendo o Excel
como base de dados que já usa. Escolheu Google Drive como casa do ficheiro e um único utilizador. Não há orçamento
para servidores nem vontade de manter infraestrutura.

## Opções
1. **Backend próprio + base de dados + exportação Excel** — sincronização fácil entre dispositivos, mas exige
   servidor, contas, custos e o Excel passa a cópia em vez de fonte de verdade.
2. **PWA local-first que lê e escreve o `.xlsx` diretamente no Google Drive** — sem servidor; o ficheiro é do
   utilizador; funciona offline com IndexedDB; a API do Drive é a única dependência externa.
3. **Aplicação nativa Android (Kotlin) com Drive API** — melhor integração nativa, mas obriga a duas bases de
   código (telemóvel e computador) e atrasa a primeira versão.

## Decisão
Opção 2. SPA em React + Vite + TypeScript, instalável como PWA (service worker da `vite-plugin-pwa`), dados em
IndexedDB via Dexie, Excel lido/escrito com ExcelJS, Google Drive via REST v3 com scope `drive.file`. Sem backend.

## Trade-offs
- O login web usa token em memória (Google Identity Services); a sessão renova-se em silêncio e, quando expira,
  o utilizador toca em "Reconectar". Um backend com refresh token evitaria esse toque, mas traria servidor.
- Para APK nativo (Capacitor) o OAuth terá de passar para Authorization Code + PKCE com browser do sistema
  (`docs/ANDROID_APK.md`); o resto do código mantém-se.
- O bundle inicial inclui ExcelJS (~1,5 MB); aceitável para uma PWA em cache, otimizável mais tarde com importação
  dinâmica.
