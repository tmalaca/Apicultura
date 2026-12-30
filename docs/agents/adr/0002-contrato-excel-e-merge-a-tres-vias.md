# 0002 — Contrato do Excel e merge a três vias

## Contexto
O Excel é a fonte de verdade e pode ser editado à mão no computador ao mesmo tempo que a app registra despesas.
É preciso que acrescentar, corrigir ou apagar linhas em qualquer um dos lados funcione sem perder dados nem duplicar
linhas.

## Opções
1. **A app é dona do Excel e reescreve-o por completo** — simples, mas apaga colunas/notas que o dono acrescente e
   torna o ficheiro um espelho, não uma base editável.
2. **Tabela `Despesas` com ID estável + snapshot base + merge a três vias, atualizando linhas no lugar** — o dono
   pode editar células, acrescentar linhas (mesmo sem ID) e apagar linhas; o ficheiro é atualizado em sítio e as
   folhas auxiliares (`Resumo`, `Categorias`, `Instruções`) são regeneradas.
3. **Só importação/exportação manual** — zero conflitos, mas não cumpre "escreve sozinho no Excel".

## Decisão
Opção 2, com este contrato:
- Folha `Despesas` (cabeçalho na linha 1): `ID`, `Data`, `Categoria`, `Descrição`, `Quantidade`, `Unidade`,
  `Preço unitário (€)`, `Total (€)`, `Fornecedor`, `Apiário`, `Notas`, `Criado em`, `Atualizado em`.
- `ID` é um UUID; linhas escritas à mão sem ID recebem um e são reescritas uma vez para o gravar.
- Linhas inválidas (sem valor, data má) não são importadas nem apagadas; são reportadas como avisos.
- Categorias escritas à mão são reconhecidas sem sensibilidade a acentos/maiúsculas e singular/plural; categorias
  novas são criadas automaticamente.
- O merge (`src/core/merge.ts`) compara base (último Excel sincronizado), local e remoto:
  - alteração só de um lado ganha e é copiada para o outro;
  - campos diferentes alterados dos dois lados são combinados;
  - o mesmo campo alterado dos dois lados: ganha o Excel (fonte de verdade);
  - linha apagada no Excel é removida localmente (mesmo com edição local não sincronizada);
  - linha apagada na app é removida do Excel, exceto se o Excel a editou depois do último sync (ressuscita).
- Antes de escrever, a app volta a ler a `modifiedTime` do Drive; se o ficheiro mudou entretanto, recomeça o ciclo
  (até 3 tentativas) em vez de sobrescrever.

## Trade-offs
- O `Resumo` usa `SUMIFS` sobre colunas inteiras e é reescrito em cada escrita (fórmulas, não valores); o Excel
  recalcula ao abrir (`fullCalcOnLoad`). Não preserva personalizações feitas nas folhas auxiliares.
- Colunas extra acrescentadas à mão na folha `Despesas` sobrevivem porque as linhas são atualizadas célula a célula,
  mas não são mostradas na app.
- Conflitos no mesmo campo perdem sempre a edição local; é previsível e explicado no toast ("ficou o valor do Excel").

## Emenda (ADR 0006)
- O cabeçalho canónico da coluna de agrupamento passa a ser `Projeto` (campo interno `apiary`, mesma posição);
  a leitura aceita sinónimos como `Apiário`, `Grupo`, `Local`, `Divisão`, `Fase`, `Etiqueta`, `Zona` e
  `Centro de custo`, e ficheiros existentes com «Apiário» preservam o respetivo cabeçalho.
