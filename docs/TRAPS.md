# Armadilhas conhecidas

Armadilhas que custaram tempo real neste repositório. Lê antes de mexer nos fluxos críticos; acrescenta uma linha
quando diagnosticarem uma.

| Armadilha | O que fazer em vez disso |
| --- | --- |
| `exceljs` dá as células de data como `Date` em UTC; ler com `getFullYear()`/`getDate()` locais muda o dia em fusos a oeste de UTC. | Ler datas de Excel com `getUTCFullYear()/getUTCMonth()/getUTCDate()` (`src/core/dates.ts: parseDateValue`). |
| Números de série do Excel: o serial 1 é 1900-01-01, mas o epoch 1899-12-30 só é válido a partir do serial 60 (bug do ano bissexto de 1900). | Usar `keyFromExcelSerial` para inverter o bug antes do serial 60. |
| Linhas acrescentadas à mão no Excel não têm ID; o merge só puxava a linha e não reescrevia o ficheiro, por isso o ID gerado nunca ficava gravado e a linha era tratada como nova em cada sincronização. | `runSync` força a escrita quando `parsed.rows` tem linhas válidas com `idWasGenerated` (teste em `tests/unit/sync.test.ts`). |
| No Playwright, rotas registadas depois têm prioridade; um catch-all `googleapis.com/**` registado por cima de `/oauth2/v3/userinfo` engole o userinfo e o email nunca chega. | Registar o catch-all primeiro (`tests/e2e/mockDrive.mjs: installGoogleMocks`). |
| `.filters-row .select` aplicava `flex: 0 1 190px` a selects dentro de `.field` (coluna), esticando o `<select>` em altura até parecer um círculo gigante. | Estilos de filtro só se aplicam a filhos diretos (`.filters-row > .select`); diálogos usam `.import-row`. |
| `.segmented button span { position: relative; z-index: 1 }` apanhava também a pílula animada (`motion.span.segmented-pill`), que ficava invisível. | Seletores restritos: `.segmented button > span:not(.segmented-pill)` e `.segmented .segmented-pill`. |
| Texto solto dentro de um `<button>` fica pintado por baixo de uma pílula absoluta (`layoutId`), mesmo com `z-index` no pai: no menu lateral o item ativo aparecia só com o ícone. | Envolver o rótulo num `<span>` para herdar o `z-index` da regra `.side-link > *`. |
| `vite build` com `base` fixo parte o `index.html` no GitHub Pages se o caminho do repositório mudar. | `base` vem de `BASE_PATH` (ou `/Apicultura/` quando `NODE_ENV=production`); nunca derivar de `command === 'build'`: `vite preview` também corre em modo `serve` e serve a build em `/Apicultura/`. |
| Testar "chip Em dia" logo após um registo pode apanhar o estado anterior (já sincronizado) antes de o debounce de 900 ms arrancar. | No e2e, esperar primeiro pela mudança no Drive simulado e só depois pelo estado do chip. |
| A página usa `crypto.randomUUID()` e IndexedDB; em contexto não seguro (http fora de localhost) `crypto.randomUUID` não existe. | `src/core/ids.ts` tem fallback com `getRandomValues`; a app é servida por HTTPS (GitHub Pages). |
