# 0004 — Identidade "Favo", edição de campo: papel, tinta e favo (revisto)

> Revisto em 2026-12-29 depois de o dono achar a primeira versão "giro, mas ainda com ar de slop":
> saíram os gradientes, os blobs, os cartões flutuantes e as pílulas por omissão.

## Contexto
O dono pediu uma app de despesas com personalidade, que não parecesse igual às outras, com UI/UX cuidada e
animações. O domínio é apicultura, mas a app tem de servir para despesas gerais. A primeira versão (papel quente +
cartões redondos + Bricolage Grotesque) foi considerada demasiado "AI slop": tudo macio, tudo pílula, pouca tensão
visual e movimento discreto demais.

## Opções
1. Dashboard genérico de finanças (cartões, azul/índigo, gráficos circulares) — indistinguível.
2. **"Favo, edição de campo"**: livro de contas impresso + cunho de favo. Papel plano com trama hexagonal discreta,
   tinta quase preta, pinho e mel como âncoras, vermelho e azul funcionais; contornos de 1,5 px e peças com sombra
   dura (botão primário, favo de atalhos, FAB, item ativo da navegação); tipografia Archivo variável (eixo de largura,
   números grandes em 112–118%) + Schibsted Grotesk no corpo; movimento com física (odómetro, mola, arrastar).
3. Tema escuro neon — cansativo e menos legível ao sol; rejeitado.

## Decisão
Opção 2, com CSS artesanal e tokens em `src/ui/styles/tokens.css`:
- **Cor e matéria**: fundo `#f4ecd9` com trama hexagonal a ~3,5% de opacidade; superfícies `#fffdf6`; tinta `#191510`;
  mel `#ffb400`; pinho `#143c2b`; tema noite em `#12100b`. Sem gradientes decorativos nem blobs; sombras só em
  camadas flutuantes (sheet, toast) e sombra dura de 2–4 px nas peças táteis.
- **Tipografia**: `Archivo Variable` (wdth + wght) para títulos, valores e números rolantes; `Schibsted Grotesk`
  para corpo e controlos; tamanhos 13/15/18 px + display (título de página e montante do "livro").
- **Composição**: o "livro" do mês é um painel de pinho plano com trama de favo, abelha que aterra numa trilha
  pontilhada e barras de 14 dias; o favo de atalhos é uma flor de 7 hexágonos com sombra dura e bloom escalonado;
  "Favo de gastos" continua a ser 37 hexágonos (método do maior resto) com legenda em tabela e barras de quota;
  navegação inferior sólida com FAB hexagonal; barra lateral com item ativo em mel e sombra dura.
- **Movimento** (Kites Motion): transições de página direcionais (deslize 22 px + fade conforme a ordem das tabs);
  odómetro `RollingNumber` (colunas 0–9 com spring 260/26; texto final em `.sr-only` e `prefers-reduced-motion`
  estático); sheet com arrastar para fechar (fechar se >110 px ou >700 px/s, mola 320/32); chips/hexágonos com
  press 0,93–0,97 e ícone que roda no hover; erro de formulário com shake de 300 ms; toast com visto desenhado
  (`pathLength`) e sombra dura; números e gráficos com spring e stagger 30–50 ms; `MotionConfig reducedMotion="user"`
  e fallback CSS.

## Trade-offs
- O CSS é específico da marca (4 ficheiros, com ratchet de linhas); componentes novos reutilizam tokens e classes.
- Sombras duras e contornos de tinta não são "neutros": qualquer superfície nova tem de escolher entre plano com
  contorno ou peça tátil com sombra dura, para não voltar ao cartão flutuante genérico.
- O odómetro obriga a manter a cópia acessível do texto final; sem ela, leitores de ecrã e testes leem a coluna 0–9.
- O favo de 37 células é uma leitura visual de proporção; a legenda dá os valores exatos.
