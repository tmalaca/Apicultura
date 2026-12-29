# 0004 — Identidade "Favo": favo de mel como interface e movimento com propósito

## Contexto
O dono pediu uma app de despesas com personalidade, "design giro", que não parecesse igual às outras, com UI/UX
cuidada e animações. O domínio é apicultura, mas a app tem de servir para despesas gerais no futuro.

## Opções
1. **Dashboard genérico de finanças (cartões, azul/índigo, gráficos circulares)** — familiar, mas indistinguível.
2. **Identidade "Favo"**: mel + pinhos + papel quente; favo hexagonal como motivo funcional (atalhos rápidos em
   flor de hexágonos, mapa de gastos em 37 células, medalhas hexagonais, FAB hexagonal); tipografia Bricolage
   Grotesque + DM Sans; tema dia/noite; movimento com tokens do Kites Motion.
3. **Tema escuro neon** — chamativo, mas cansativo para uso diário e menos legível ao sol no apiário.

## Decisão
Opção 2, implementada com CSS artesanal (sem framework de UI):
- Tokens em `src/ui/styles/tokens.css` (cores, tons por categoria com contraste AA, tipos, easings e durações).
- Movimento: `motion` (Framer Motion) com `MotionConfig reducedMotion="user"`, springs 300/30 e 500/32, entradas
  escalonadas 30–50 ms, só `transform`/`opacity`; fallback global para `prefers-reduced-motion`.
- "Favo de gastos": 37 hexágonos (raio 3) preenchidos do centro para fora por categoria, método do maior resto;
  tocar numa categoria destaca as suas células.
- Duas fontes variáveis servidas localmente (`@fontsource-variable`), sem pedidos a CDNs.

## Trade-offs
- O CSS é específico da marca; componentes novos devem reutilizar os tokens e classes existentes.
- O mapa de 37 células é uma leitura visual da proporção, não um gráfico de precisão; a legenda mostra valores exatos.
- Categorias novas sem tom atribuído recebem o primeiro tom livre, para manter a paleta coerente.
