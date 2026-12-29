# Ligar o Favo ao Google Drive (uma vez, ~5 minutos)

O Favo não tem servidor nem guarda segredos: usa um **Client ID OAuth público** do teu próprio projeto Google Cloud
para pedir ao Google permissão para criar e atualizar `Favo - Despesas.xlsx` no teu Drive. O scope pedido é
`drive.file` — a app só vê o ficheiro que ela própria criou.

## Passos

1. Abre <https://console.cloud.google.com/> e cria um projeto (por exemplo **Favo**).
2. **APIs e serviços → Biblioteca** → procura **Google Drive API** → **Ativar**.
3. **APIs e serviços → Ecrã de consentimento OAuth**:
   - Tipo de utilizador: **Externo**.
   - Nome da aplicação: `Favo`; email de suporte: o teu; email do programador: o teu.
   - **Utilizadores de teste**: acrescenta o teu email Google (obrigatório enquanto a app estiver em "Testing").
   - Guardar. Não é preciso pedir verificação para uso pessoal com `drive.file`.
4. **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicação Web**.
   - Nome: `Favo PWA`.
   - **Origens JavaScript autorizadas** (só o domínio, sem caminho):
     - `https://tmalaca.github.io` (app publicada)
     - `http://localhost:5173` (desenvolvimento local, opcional)
     - Se usares outra porta de `vite preview`/`dev`, acrescenta `http://localhost:<porta>`.
   - **URIs de redirecionamento**: não é preciso nenhum (é token model).
   - Criar e copiar o **Client ID** (termina em `.apps.googleusercontent.com`).
5. Abre a app → **Ajustes → Google Drive** → cola o Client ID → **Guardar** → **Ligar Google Drive**.
   - Escolhe a tua conta Google e aceita o acesso.
   - A app cria `Favo - Despesas.xlsx` na raiz do teu Drive (ou continua o que já existir com esse nome).
   - O chip passa a **Em dia**; a partir daí sincroniza sozinha 900 ms depois de cada alteração e ao abrir a app.

Alternativa para desenvolvedores: põe `VITE_GOOGLE_CLIENT_ID=...` em `.env.local` antes de `npm run build`; a app
dispensa o campo em Ajustes.

## O que esperar no Excel

- O ficheiro tem as folhas `Despesas`, `Resumo`, `Categorias`, `Instruções`.
- Podes editar células, acrescentar linhas (mesmo sem ID, desde que tenhas Data, Categoria e Total) e apagar linhas.
- Não apagues as colunas `ID`, `Criado em` e `Atualizado em`.
- Na sincronização seguinte: edições e linhas novas entram na app; linhas apagadas saem da app; linhas sem ID
  recebem um ID no Excel.
- Se o mesmo campo for alterado na app e no Excel, fica o valor do Excel (e aparece um aviso).
- O cálculo tem em conta o fuso de Portugal continental para o "Hoje" da app.

## Resolução de problemas

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| "Falta o Client ID" | Client ID não guardado | Colar e **Guardar** antes de ligar. |
| `redirect_uri_mismatch` / `origin_mismatch` | Origem não autorizada no cliente OAuth | Acrescentar `https://tmalaca.github.io` (sem caminho) nas origens JavaScript. |
| `access_denied` | Conta não está nos utilizadores de teste | Acrescentar o email em Ecrã de consentimento → Utilizadores de teste. |
| Chip **Reconectar Google Drive** | Token expirou e não renovou em silêncio | Tocar no chip ou em Ajustes → **Reconectar Google Drive**. |
| "A folha «Despesas» não existe neste Excel" | Ficheiro com o mesmo nome mas de outra origem | Apagar/renomear esse ficheiro no Drive ou importá-lo em Ajustes → Importar Excel. |
| O Excel foi apagado no Drive | — | A app volta a criá-lo na sincronização seguinte com os dados locais. |

## Privacidade

- Dados apenas em IndexedDB do dispositivo e no teu Google Drive; sem analytics, sem servidores intermediários.
- O token de acesso vive só em memória; o Client ID (público) fica em `localStorage`.
- Ajustes → Dados neste dispositivo permite apagar a cópia local sem tocar no Excel do Drive.
