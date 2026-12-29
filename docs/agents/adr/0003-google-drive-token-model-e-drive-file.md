# 0003 — Google Drive: scope `drive.file` e token model na web

## Contexto
A app é estática (sem backend) e precisa de criar e atualizar um `.xlsx` no Drive do dono. Só existe um
utilizador. O Client ID OAuth é público por natureza, mas o dono tem de o criar uma vez no Google Cloud.

## Opções
1. **Scope `drive` completo com token model (GIS)** — acede a tudo, mas pede permissões assustadoras e exige
   verificação mais exigente do Google; desnecessário para um ficheiro da app.
2. **Scope `drive.file` + Google Identity Services token model** — a app só vê/cria ficheiros que ela própria criou;
   consentimento simples; token em memória renovado em silêncio; sem segredo no código.
3. **Authorization Code + PKCE com backend ou refresh token** — sessão mais duradoura, mas precisa de servidor
   (ou fluxo nativo e browser do sistema no APK).

## Decisão
Opção 2 na PWA: `initTokenClient` com `openid email https://www.googleapis.com/auth/drive.file`, token só em
memória, email via `userinfo`, renovação silenciosa (`prompt: ''`), `forceRefresh` num 401. O ficheiro criado
chama-se `Favo - Despesas.xlsx` e é encontrado por nome (`files.list` com `trashed=false`). O Client ID vive em
`localStorage['favo.googleClientId']` ou em `VITE_GOOGLE_CLIENT_ID`.

## Trade-offs
- Ao abrir uma sessão nova o browser pode pedir um toque em "Reconectar" quando o Google exige interação.
- No APK (WebView) o Google bloqueia OAuth embutido; o plano em `docs/ANDROID_APK.md` é migrar o adaptador
  `GoogleAuth` para Authorization Code + PKCE com Chrome Custom Tabs e refresh token no armazenamento seguro.
  O APK 0.1.0 sai **sem** ligação ao Drive: mostra um aviso em Ajustes e trabalha localmente com Importar/Descarregar
  Excel; a PWA no browser mantém a sincronização. O OAuth PKCE e o cliente Android ficam para a próxima versão.
- Se o dono perder o acesso ao ficheiro criado pela app (ex.: mudar de Client ID), pode sempre importar o Excel
  localmente em Ajustes → Importar Excel.
