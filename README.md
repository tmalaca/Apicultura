# Favo — despesas num toque

Aplicação para registar despesas do dia a dia — de um apiário a uma casa ou a uma obra — num toque, a partir do
telemóvel ou do computador, mantendo o Excel no Google Drive em dia nos dois sentidos. Funciona sem internet e não
tem servidor nem contas próprias: os dados vivem no dispositivo e no ficheiro do dono.

**App online:** <https://tmalaca.github.io/Apicultura/>

![Início no telemóvel](docs/screenshots/home-mobile-light.png)
![Análise no computador](docs/screenshots/analysis-desktop-light.png)

## O que faz

- **Perfis prontos**: no arranque escolhes o perfil — **Apiário**, **Casa**, **Obra**, **Negócio** (Cliente/Clientes), **Viagem**
  (Etapa/Etapas) ou **Outro** — e o Favo
  traz as categorias, ícones, cores e unidades desse perfil, além do nome do grupo (Apiário, Divisão, Fase, Cliente, Etapa,
  Projeto…).
  Em Ajustes podes mudar o perfil (acrescenta as categorias que faltarem sem apagar as existentes) e editar o
  vocabulário do grupo no singular e no plural. A identidade Favo mantém-se, com texto neutro por omissão.
- **Atalhos em favo**: a categoria principal do perfil ao centro (Açúcar no apiário, Casa em casa, Materiais na
  obra) e cinco à volta. Toca numa categoria, escreve o valor e guarda. Açúcar, alimentação e outras têm quantidades
  rápidas (1 kg, 5 kg, 25 kg…); mão de obra sugere horas.
- **Despesas completas**: categoria, descrição, data (Hoje/Ontem/outra), quantidade, unidade, preço unitário
  (total calculado sozinho), fornecedor, grupo (apiário/divisão/fase/projeto) e notas. Editar, apagar com "Anular" e pesquisar por qualquer campo.
  Ao registar, os **últimos valores da categoria** aparecem em chips de um toque; fornecedor e grupo sugerem o
  histórico. Ao editar uma despesa, **Repetir hoje** cria logo uma cópia com a data de hoje (com "Anular").
- **Excel como base de dados**:
  - Importa qualquer folha de cálculo `.xlsx`: deteta a linha do cabeçalho, propõe o mapeamento das colunas
    (Data, Categoria, Descrição, Valor, …) e mostra uma pré-visualização antes de importar.
  - Descarrega o Excel atualizado ou o modelo do Favo, com as folhas `Despesas`, `Resumo` (fórmulas `SUMIFS`),
    `Categorias` e `Instruções`.
- **Google Drive nos dois sentidos**: liga uma vez o Google Drive; o Favo cria `Favo - Despesas.xlsx`. O que
  registas no telemóvel aparece lá segundos depois; o que editas, acrescentas ou apagas no Excel volta à app.
  - Linhas acrescentadas à mão sem ID recebem um ID automaticamente.
  - Categorias novas escritas no Excel são criadas na app; acentos e singular/plural são tolerados.
  - Em conflito no mesmo campo, ganha o Excel (a fonte de verdade). Alterações a campos diferentes combinam-se.
  - Sem rede, as alterações ficam em fila e sincronizam quando a rede volta.
- **Análise**: "Favo de gastos" com 37 hexágonos proporcionais por categoria, totais do período (mês, mês passado,
  ano, tudo), gráfico dos últimos 12 meses, gastos por grupo (apiário/divisão/fase/projeto, quando preenchido), maiores
  despesas e fornecedores. Toca numa categoria (destaca) e em «Ver despesas de …», ou num grupo, para abrires a lista
  já filtrada com o período escolhido; toca numa das maiores despesas para a editares. Em Despesas há filtro por grupo, ordenação
  (mais recentes, maior valor, menor valor), o período ativo como chip removível e «Limpar filtros».
- **Início com ritmo do mês**: além do total do mês e da comparação com o mês anterior, mostra a média diária e a
  projeção até ao fim do mês; cada categoria de «Este mês por categoria» abre as despesas desse mês já filtradas.
- **Atalhos no computador**: `N` abre uma nova despesa, `/` vai para Despesas com a pesquisa focada; `Esc` fecha o
  formulário. Os diálogos prendem o foco, têm nome acessível e devolvem o foco ao botão que os abriu.
- **Design próprio ("Favo, edição de campo")**: papel com trama de favo, tinta, mel e pinho; contornos e sombra
  dura nas peças táteis; Archivo variável + Schibsted Grotesk; livro do mês com odómetro de dígitos, abelha que
  aterra numa trilha pontilhada e barras de 14 dias; tema dia/noite; transições direcionais, sheet que se arrasta
  para fechar, toast com visto desenhado que sobe para o topo enquanto o formulário está aberto, e respeito por
  `prefers-reduced-motion`.
- **PWA instalável**: manifest, ícones e service worker; instala no Android pelo Chrome (menu → Instalar aplicação)
  e funciona offline.

## Ligar o Google Drive (uma vez, 5 minutos)

O Favo não tem servidor: precisa de um **Client ID OAuth** gratuito do teu projeto Google Cloud, colado em
Ajustes → Google Drive. O passo-a-passo está em [`docs/GOOGLE_DRIVE_SETUP.md`](docs/GOOGLE_DRIVE_SETUP.md).
O scope pedido é `drive.file` (a app só acede ao ficheiro que ela própria cria).

## Instalar no Android

**APK nativo (0.1.0):** abre <https://tmalaca.github.io/Apicultura/apk/favo.apk> no Chrome do telemóvel (ou
**Ajustes → Android** na PWA), permite a instalação de apps desconhecidas quando o Android pedir e toca em
**Instalar**. O APK funciona offline e traz os mesmos atalhos, Excel e análise. A ligação automática ao Google Drive
no APK fica para uma próxima versão (usa Importar Excel / Descarregar Excel entretanto); a PWA no browser mantém a
sincronização com o Drive. O APK é compilado no CI e publicado ao lado da PWA; detalhes, requisitos de build e
verificação no emulador em [`docs/ANDROID_APK.md`](docs/ANDROID_APK.md).

**PWA (browser):** abre <https://tmalaca.github.io/Apicultura/> no Chrome → menu (⋮) → **Instalar aplicação**. Fica
com ícone próprio, ecrã inteiro e funciona offline.

## Desenvolvimento

Requer Node 22+ (testado com Node 26) e npm.

```bash
npm install
npm run dev        # servidor local em http://localhost:5173
npm run check      # tipos + testes unitários + arquitetura (o mesmo do pre-commit)
npm run build      # build de produção (base /Apicultura/)
npm run test:e2e   # e2e headless sobre dist/ (corre `npm run build` antes)
npm run preview    # serve a build
npm run verify     # check + e2e
```

O e2e (`tests/e2e/run.mjs`) arranca a build numa porta livre, usa Chromium headless, simula o Google Drive e o
login Google no mesmo REST que a app fala, e guarda capturas em `verification/`. O fixture de importação é gerado
por `node tests/e2e/fixtures/create-fixture.mjs`.

Para ativar o hook de pré-commit (menos de 15 s): `git config core.hooksPath .githooks`.

### Configuração de build

| Variável | Para que serve |
| --- | --- |
| `BASE_PATH` | Caminho público da build (por omissão `/Apicultura/`; `/` para servir na raiz). |
| `VITE_GOOGLE_CLIENT_ID` | Client ID OAuth opcional, para não ser preciso colá-lo na app. |

## Estrutura

```
src/core/        núcleo puro: despesas, dinheiro, datas, categorias, perfis, definições, merge, analytics, contrato do Excel, portas
src/adapters/    IndexedDB (Dexie), ExcelJS (xlsx), Google Drive REST + Google Identity, orquestrador de sync
src/state/       store Zustand: estado da app, ações, auto-sync, fila offline, importação/exportação
src/ui/          React: ecrãs, componentes, tema CSS, animações (motion)
tests/unit/      Vitest: núcleo, round-trip do Excel, merge, sync com Drive em memória
tests/e2e/       Playwright headless: percursos completos + Drive simulado + capturas
docs/            arquitetura, armadilhas, ADRs, setup do Google Drive, plano Android
```

Mais detalhe em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/TRAPS.md`](docs/TRAPS.md) e
[`docs/agents/adr/`](docs/agents/adr/).

## Estado verificado

- `npm run check`: 62 testes unitários, verificação de tipos e ratchet de arquitetura (orçamentos por ficheiro e máximo de
  1000 linhas por ficheiro de código/CSS).
- `npm run test:e2e`: 88 verificações headless — atalhos, edição, repetir hoje com anular, toasts acima do
  formulário, valores habituais e sugestões de fornecedor/grupo, validação, importação Excel (16 linhas,
  categoria nova), análise (incluindo gastos por grupo e salto para as despesas filtradas), perfis Casa e Obra com
  vocabulário configurável e exportação com coluna «Projeto», ligação ao Drive,
  envio automático, edição e linha nova no Excel a entrar na app, apagar no telemóvel a sair do Excel, fila
  offline, tema noite, teclado (Escape, N, /), foco devolvido ao fechar o formulário, movimento reduzido e ausência
  de erros de consola.
- **APK Android 0.1.0**: compilado no CI e publicado em `/apk/favo.apk`; verificado num emulador Android 14 headless
  (12 verificações via WebView DevTools: onboarding, atalho Açúcar 25,50 €, Ajustes sem Drive, exportação Excel,
  botão Voltar). **Não provado** num telemóvel físico nem com o Google Drive ligado dentro do APK (adiado; ver
  `docs/ANDROID_APK.md`).
- **Não provado** contra a conta Google real na PWA: o adaptador foi exercitado contra um Drive simulado com o mesmo
  contrato REST; falta colar o Client ID e fazer um teste real (ver `docs/GOOGLE_DRIVE_SETUP.md`).

## Decisões

- [0001 — PWA local-first com o Excel no Google Drive, sem backend](docs/agents/adr/0001-pwa-local-first-excel-no-drive.md)
- [0002 — Contrato do Excel e merge a três vias](docs/agents/adr/0002-contrato-excel-e-merge-a-tres-vias.md)
- [0003 — Google Drive: scope `drive.file` e token model na web](docs/agents/adr/0003-google-drive-token-model-e-drive-file.md)
- [0004 — Identidade "Favo", edição de campo: papel, tinta e favo](docs/agents/adr/0004-identidade-favo-design-e-movimento.md)
