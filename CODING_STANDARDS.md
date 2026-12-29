# Padrões de código (referência de revisão)

Regras de julgamento. Tudo o que é mecânico (tipos, testes, arquitetura) é verificado pelo comando único
`npm run check` e pelo hook `.githooks/pre-commit`.

## 1. Núcleo puro, adaptadores finos

- Regras de negócio, validação, datas, dinheiro, merge e o contrato do Excel vivem em `src/core/` — sem React, DOM, rede, armazenamento ou framework. `scripts/check-architecture.mjs` falha se o núcleo importar adaptadores.
- Adaptadores (`src/adapters/`) traduzem apenas: IndexedDB (Dexie), ExcelJS, Google Drive REST + Google Identity, e o orquestrador de sincronização.
- A UI (`src/ui/`) não decide regras: valida com o núcleo, mostra o estado da store e chama ações da store (`src/state/store.ts`).
- Uma só fonte de verdade por conceito: o tipo `Expense` e `COLUMNS` em `src/core/` são o contrato entre app e Excel.

## 2. Falhar de forma explícita

- Erros de validação chegam ao utilizador em português, no sítio onde aconteceram (formulário, toast, painel do Drive).
- Nunca engolir uma falha de sincronização: o estado fica em `sync.error` / `needsReconnect`, visível no chip e em Ajustes.
- Linhas de Excel inválidas não são apagadas nem importadas em silêncio: ficam listadas no importador e preservadas no ficheiro.

## 3. Testes e verificação

- Lógica pura e adaptadores: testes unitários em `tests/unit/` contra a interface pública (inclui round-trip real de `.xlsx`).
- Fluxos de utilizador: `npm run test:e2e` corre em headless (Chromium) contra a build, com um Google Drive simulado que fala o mesmo REST; guarda capturas em `verification/`.
- Testes visuais e de UI são sempre headless. Se algo não puder ser provado em headless, diz-se **NÃO PROVADO** e explicita-se o que falta.

## 4. Documentos vivos

- `docs/ARCHITECTURE.md` descreve módulos e fronteiras; atualiza-o ao mover ou criar módulos.
- `docs/TRAPS.md` ganha uma linha sempre que uma armadilha não óbvia custar tempo.
- Decisões caras de reverter ficam em `docs/agents/adr/` (Contexto → Opções → Decisão → Trade-offs).
- `docs/GOOGLE_DRIVE_SETUP.md` explica o único passo que depende da conta Google do dono.

## 5. Convenções de produto

- Idioma da UI e dos documentos: português europeu. Código e identificadores: inglês.
- Dados do dono ficam no dispositivo e no Drive dele; a app não tem backend nem telemetria.
- Moeda em euros, datas em dia local (`YYYY-MM-DD` no núcleo), totais arredondados a cêntimos.
- O Excel é a fonte de verdade em conflitos: num mesmo campo alterado dos dois lados, ganha o Excel.
