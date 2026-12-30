# 0006 — Perfis genéricos e campo «Grupo» no Excel

## Contexto

O Favo nasceu para despesas de apicultura: categorias, textos e o campo `apiary` («Apiário») estavam presos a esse
domínio. Para servir também casa, obra ou outros contextos na mesma app, sem forks nem perda de dados de quem já usa
o Excel, foi preciso separar a marca (Favo, favo de mel, papel e tinta) do domínio.

## Opções

1. **Perfis + vocabulário configurável** — o onboarding escolhe Apiário, Casa, Obra ou Outro; cada perfil traz
   categorias, atalhos e o nome do grupo (singular/plural). O Excel continua a ler o campo com sinónimos.
2. Só neutralizar a linguagem (renomear «Apiário» para «Projeto» em todo o lado, sem presets).
3. Vários espaços independentes ou forks de marca branca (mais âmbito, mais manutenção).

## Decisão

- **Perfis** em `src/core/profiles.ts`: Apiário (preset atual), Casa (`Divisão`/`Divisões`), Obra (`Fase`/`Fases`),
  Negócio (`Cliente`/`Clientes`), Viagem (`Etapa`/`Etapas`) e Outro (`Projeto`/`Projetos`). O onboarding exige a escolha; `completeOnboarding(profileId)` aplica o preset.
- **Definições**: `Settings` ganha `profileId` e `group: { singular, plural }`. Bases antigas são normalizadas para
  `apiario` / Apiário / Apiários sem tocar nas categorias existentes. Mudar de perfil mais tarde (Ajustes) acrescenta
  as categorias cujo nome ainda não existe e nunca apaga categorias nem despesas; o vocabulário passa a ser editável
  em Ajustes.
- **Excel (emenda ao ADR 0002)**: o campo interno continua a chamar-se `apiary` e a coluna mantém a posição, para não
  migrar dados. O cabeçalho canónico de ficheiros novos passa a ser `Projeto`; a leitura aceita `Apiário`, `Projeto`,
  `Grupo`, `Local`, `Localização`, `Divisão`, `Fase`, `Etiqueta`, `Zona`, `Centro de custo` e `Obra`. A escrita em
  ficheiros existentes não reescreve o cabeçalho, por isso um ficheiro antigo com «Apiário» continua intacto.
- **Marca**: mantém-se a identidade Favo (ADR 0004/0005) com texto neutro por omissão («Despesas num toque»), textos
  específicos apenas no perfil Apiário (categorias e placeholders).

## Trade-offs

- O nome interno `apiary` e o route param `?apiary=` ficam como dívida de nomenclatura; mudá-los obrigaria a migrar
  IndexedDB, testes e URLs, sem ganho visível.
- Vocabulário sem género gramatical: os filtros usam «Qualquer X» e a análise usa «Gastos por X» no singular e
  «N X» no plural, evitando artigos.
- «Negócio» (`Cliente`/`Clientes`) e «Viagem» (`Etapa`/`Etapas`) foram acrescentados numa segunda ronda de perfis, sem novas decisões estruturais.
