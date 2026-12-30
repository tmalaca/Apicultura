# Arquitetura

```
┌──────────────────────────── src/ui (React + motion) ────────────────────────────┐
│ App · ecrãs (Início, Despesas, Análise, Ajustes) · componentes (HexCluster,     │
│ FavoHexMap, ExpenseSheet, ImportDialog, CategoryEditor, SyncChip, Toasts…)     │
└───────────────────────────────────┬──────────────────────────────────────────────┘
                                    │ lê estado / chama ações
┌───────────────────────────────────▼──────────────────────────────────────────────┐
│ src/state/store.ts (Zustand) — estado da app, auto-sync (debounce 900 ms),       │
│ rebase de edições durante o sync, fila offline, toasts                          │
└──────┬──────────────────────┬──────────────────────┬──────────────────────┬──────┘
       │                      │                      │                      │
┌──────▼────────┐   ┌─────────▼─────────┐   ┌────────▼─────────┐   ┌────────▼────────┐
│ adapters/db   │   │ adapters/xlsx     │   │ adapters/sync    │   │ adapters/drive  │
│ Dexie/IndexedDB│  │ ExcelJS: ler,     │   │ runSync: decide  │   │ GoogleAuth (GIS │
│ expenses + meta│  │ criar, escrever   │   │ quando ler/escrever│ │ token model) +  │
│               │   │ no lugar          │   │ e devolve outcome│   │ GoogleDrive (REST│
└───────────────┘   └─────────┬─────────┘   └────────┬─────────┘   │ v3, drive.file) │
                              │                      │             └────────┬────────┘
                       ┌──────▼──────────────────────▼──────┐               │
                       │ src/core (puro, sem framework)      │◄──────────────┘
                       │ types · money · dates · categories  │   ports: DriveGateway
                       │ expenses · merge · workbook ·       │
                       │ importing · analytics · ids · syncStatus
                       └─────────────────────────────────────┘
```

## Fronteiras

- **`src/core/` é puro.** Não importa React, Dexie, ExcelJS, motion, zustand, nem usa `window`/`document`/`fetch`.
  O ratchet `scripts/check-architecture.mjs` falha se o fizer. Tudo aqui testa-se em Node com Vitest.
- **Navegação com filtros no hash.** `src/ui/router.ts` guarda categoria, apiário e período (`from`/`to` em
  `YYYY-MM-DD`) no hash; a Análise passa o período ativo nos drill-downs e o Início passa o mês atual. Despesas lê
  esses parâmetros, mostra o período como chip removível e ordena com `sortExpenses` (`recent`, `amount-desc`,
  `amount-asc`). `monthPace` estima média diária e projeção do mês sem tocar em UI.
- **Portas e adaptadores.** `src/core/ports.ts` define `DriveGateway` e os erros (`AuthRequiredError`,
  `DriveApiError`). `GoogleDriveGateway` (REST real) e o `MemoryDrive` dos testes/e2e (simulado) implementam a
  mesma porta. `runSync` recebe gateway, relógio, `newId` e estado por parâmetro — testável sem rede nem relógio real.
- **ExcelJS fica confinado a `src/adapters/xlsx/`.** `core/workbook.ts` define o contrato (colunas, sinónimos,
  leitura de células, validação) e `core/importing.ts` o mapeamento de folhas arbitrárias. O adaptador só faz o
  que o ExcelJS obriga: Date/número/richText, escrita de células, fórmulas, estilos.

## Contrato do Excel

Folha `Despesas`, cabeçalho na linha 1 (o leitor tolera cabeçalho noutra linha nas primeiras 15):

`ID · Data · Categoria · Descrição · Quantidade · Unidade · Preço unitário (€) · Total (€) · Fornecedor · Projeto ·
Notas · Criado em · Atualizado em`

> **Compatibilidade de grupo (ADR 0006):** a coluna `Projeto` guarda o campo interno `apiary`. Ao ler, o contrato aceita
> «Apiário», «Projeto», «Grupo», «Local», «Localização», «Divisão», «Fase», «Etiqueta», «Zona», «Centro de custo» e
> «Obra»; ficheiros antigos com «Apiário» mantêm o cabeçalho porque a escrita não o reescreve, e ficheiros novos usam
> «Projeto». A interface mostra o vocabulário do perfil (`settings.group`).

- Datas gravadas como datas de Excel (`dd/mm/yyyy`), dinheiro como número (`#,##0.00 "€"`), timestamps como texto ISO.
- `Data` e `Total` são obrigatórios; `Total` vazio deriva de `Quantidade × Preço unitário`.
- `Resumo` (reescrita em cada escrita) usa `SUMIFS`/`COUNTIFS` sobre `Despesas` por categoria e por mês.
- `Categorias` lista o que a app conhece; `Instruções` explica o que se pode editar à mão.
- `writeWorkbookBytes` atualiza células das linhas geridas (por ID), apaga linhas removidas de baixo para cima,
  acrescenta novas no fim, regenera as folhas auxiliares e **não toca** em linhas que não consegue interpretar.
- Linhas válidas sem ID recebem um ID gerado; `runSync` força a escrita para esse ID ficar gravado (mesmo sem
  outras alterações).

## Ciclo de sincronização (`src/adapters/sync/runSync.ts`)

1. Sem ficheiro ligado: procura `Favo - Despesas.xlsx` no Drive; se não existir, cria-o a partir do estado local
   (base = local) e termina.
2. Fast-path: com ficheiro ligado, `pendingCount(base, local, tombstones) === 0` e `modifiedTime` igual ao último
   conhecido → só pergunta metadados ao Drive, sem download nem escrita.
3. Ciclo (até 3 tentativas):
   1. `getMeta` → `download` → `getMeta`; se a `modifiedTime` mudar a meio, repete (bytes consistentes com a meta).
   2. `parseWorkbook` → `mergeExpenses(base, local, remoto, tombstones)` → `ensureCategories`.
   3. Se o merge não mudou o remoto **e** não há IDs gerados a gravar: termina sem escrever.
   4. `writeWorkbookBytes` → confirma `modifiedTime` de novo → `gateway.update`. Se o ficheiro mudou entretanto,
      recomeça do passo 1.
   5. Devolve `SyncOutcome` (novo local, nova base, tombstones aplicados, link atualizado, resumo em PT).
4. A store grava tudo numa transação Dexie (`commitSync`) e reaplica por cima alterações locais feitas durante o
   voo (rebase por `contentSignature`), voltando a agendar sync se ficarem pendentes.

Regras de conflito em `docs/agents/adr/0002-contrato-excel-e-merge-a-tres-vias.md`.

## Persistência e estado

- IndexedDB (Dexie, base `favo`): tabela `expenses` (registos atuais) e `meta` (`settings`, `base`, `tombstones`).
- `Settings`: `onboarded`, `theme` (`auto|day|night`), `profileId` (`apiario|casa|obra|outro`), `group`
  (`{ singular, plural }`), `categories`, `autoSync`, `drive` (email, fileId, fileName, lastSyncedAt,
  remoteModifiedTime). Bases antigas sem `profileId`/`group` são normalizadas para Apiário/Apiários em
  `core/settings.ts` (`normalizeSettings`).
- Token Google só em memória (`GoogleAuth`); Client ID em `localStorage['favo.googleClientId']` ou `VITE_GOOGLE_CLIENT_ID`.
- `tombstones` guardam IDs apagados localmente até o Excel confirmar a remoção; também alimentam o "Anular".

## Importação de folhas arbitrárias

`readWorkbookSheets` (adaptador) devolve grelhas primitivas por folha. `core/importing.ts` encontra a linha de
cabeçalho, adivinha o mapeamento por sinónimos e aproximação, valida requisitos (Data, Categoria e Total — ou
Quantidade + Preço unitário) e usa o mesmo leitor de linhas do contrato. A UI mostra pré-visualização, linhas
ignoradas com motivo e categorias novas; `store.importExpenses` aplica em modo "juntar" ou "substituir".

## UI

- Identidade "Favo, edição de campo" (ADR 0004): papel `#f4ecd9` com trama hexagonal, tinta `#191510`, mel `#ffb400`,
  pinho `#143c2b`, contornos de 1,5 px e sombra dura nas peças táteis; tema noite via `[data-theme]`.
- Tipografia: **Archivo Variable** (wdth + wght) em títulos, valores e odómetro; **Schibsted Grotesk** no corpo
  (`@fontsource-variable`, servidas localmente). Tamanhos 13/15/18 px + display.
- Preenchimento rápido (`QuickFill`, `ExpenseMoreFields`, `core/suggestions.ts`): chips com os últimos valores de
  cada categoria, `datalist` de fornecedores/grupos frequentes, e **Repetir hoje** no formulário de edição.
  A análise agrupa também pelo grupo configurável (`byApiary` em `core/analytics.ts`). Os toasts passam para o topo
  (`.toasts.is-raised`) enquanto o sheet está aberto, para não taparem os campos.
- CSS artesanal dividido por secções coesas e com ratchet de linhas: `tokens.css` (cor, tipo, forma, movimento),
  `base.css`, `components.css` (shell, navegação, sincronização), `controls.css` (botões, formulários, chips),
  `widgets.css` (linhas, odómetro, favo, sheets), `bits.css` (toasts, estados vazios), `screens.css` (Início e
  Despesas), `analysis.css`, `settings.css`, `expense-form.css`, `onboarding.css`, `drilldown.css` e `profiles.css`.
  A ordem de importação em `main.tsx` preserva a cascata; `npm run architecture` falha acima de 1000 linhas por ficheiro.
- Movimento (`motion` + `MotionConfig reducedMotion="user"`): transições de página direcionais; `RollingNumber`
  (odómetro de dígitos com spring, cópia `.sr-only` e modo estático com movimento reduzido); `Sheet` com arrastar
  para fechar por física (>110 px ou >700 px/s); favo de atalhos com bloom escalonado; erro de formulário com shake;
  toast com visto desenhado (`pathLength`); barras e hexágonos com spring/stagger; `prefers-reduced-motion` em CSS.
- Router por hash (`#/`, `#/despesas`, `#/analise`, `#/ajustes`) — funciona em GitHub Pages sem fallback de servidor.
  `#/despesas?category=…&apiary=…` transporta filtros vindos da Análise (`parseHash`, `hrefFor`, `useRouteQuery`).
- Atalhos de teclado no computador (`ui/lib/shortcuts.ts`): `N` abre nova despesa, `/` navega para Despesas e foca
  a pesquisa; ignorados quando se escreve ou há um diálogo aberto. O `Sheet` prende o foco (Tab), nomeia o diálogo
  com `aria-labelledby` e devolve o foco ao botão de origem ao fechar.
- Gráficos são DOM/SVG próprios: `HeroBars` (14 dias), `FavoHexMap` (37 hexágonos, maior resto), `TrendBars`
  (12 meses); a legenda do favo mostra a quota em barra e os valores exatos.

## Android (Capacitor)

- Projeto nativo em `android/` (Capacitor 9, `@capacitor/app` para o botão Voltar), configuração em
  `capacitor.config.ts`; a build móvel usa `BASE_PATH=/` (`npm run build:mobile`) porque o Capacitor serve a app em
  `https://localhost/`.
- `src/ui/lib/platform.ts`: `isNativeApp()` (via `Capacitor.isNativePlatform()`) e `apkDownloadUrl()`. No nativo:
  - `main.tsx` não regista service worker (os assets já vão no APK e um cache antigo esconderia atualizações);
  - `App.tsx` trata `backButton`: fecha sheet aberto (via evento `favo:back` que o `Sheet` cancela), depois vai ao
    Início, depois sai; o `Sheet` ouve `favo:back` além de Escape;
  - `SettingsScreen` troca o painel de ligação ao Drive por um aviso (Drive no APK fica para depois do OAuth PKCE);
  - na web, `AndroidSection` mostra o link para `/apk/favo.apk`.
- O APK é compilado em CI (`.github/workflows/ci.yml` → artefacto; `.github/workflows/pages.yml` → `dist/apk/favo.apk`)
  e verificado localmente num emulador headless via WebView DevTools; ver `docs/ANDROID_APK.md`.

## Verificação

- `npm run check` = `tsc --noEmit` + Vitest (62 testes) + `scripts/check-architecture.mjs` (orçamento de linhas por
  ficheiro de concentração, pureza do núcleo e máximo de 1000 linhas por ficheiro).
- `npm run test:e2e` = `tests/e2e/run.mjs`: Chromium headless contra `vite preview`; relógio fixo a 29/12/2026
  15:00 UTC; Google Identity, userinfo e Drive simulados por interceção de rotas; Excel real (ExcelJS) no Drive
  simulado para provar o round-trip; capturas em `verification/` (mobile 390×844 e desktop 1440×900, claro e escuro,
  mais movimento reduzido).
