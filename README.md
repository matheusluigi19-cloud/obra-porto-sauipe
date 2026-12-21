# Obra Porto de Sauípe

Site para acompanhar os gastos da obra dos bangalôs. Tem três telas:

- **Painel**: total gasto, lista "Esperando você" (pendências com um botão cada e um X para dispensar neste aparelho), por tipo, por área (com barra do previsto quando há orçamento), quem pagou, divisão das áreas comuns entre pai e tia, calendário do gasto por dia e por mês, e um quadrado por kitnet. Tocar num tipo, área ou pessoa abre a lista já filtrada.
- **Gastos**: lista completa com busca e filtros. O administrador toca num gasto para corrigir ou apagar.
- **Histórico** (só administrador, link no rodapé do painel e em Ajustes): tudo o que foi lançado, mudado ou apagado, pelo site ou pelo chat, com o valor de antes e o de depois. Começou a contar em 05/12/2026.
- **Registrar** (só administrador): chat com a IA. Manda texto, foto ou PDF da nota (dá para colar com Ctrl+V), a IA monta o lançamento e só grava quando a pessoa toca em Confirmar.

Os 36 lançamentos da planilha `Controle Obra Porto de Sauipe.xlsx` (até 02/12/2026) estão em `data/seed.json` e entram sozinhos no banco na primeira vez que o site abre.

## Senhas

| Variável | Quem usa | O que pode |
|---|---|---|
| `SENHA_FAMILIA` | família | ver painel e gastos |
| `SENHA_ADMIN` | pai (administrador) | ver, registrar pelo chat, corrigir e apagar |

Na tela de entrada, "Lembrar neste aparelho" mantém a pessoa entrada por 1 ano; o celular também oferece salvar a senha.

## Colocar no ar na Vercel

1. Em vercel.com, **Add New > Project** e importe este repositório.
2. Antes de publicar, em **Environment Variables**, crie:
   - `SENHA_FAMILIA` e `SENHA_ADMIN`
   - `SESSION_SECRET`: um texto longo qualquer com uns 40 caracteres misturando letras e números
   - `ANTHROPIC_API_KEY`: chave criada em console.anthropic.com
3. Publique. Depois, no projeto, aba **Storage**:
   - **Create Database > Neon (Postgres)** e conecte ao projeto. Isso cria `DATABASE_URL`.
   - **Create > Blob** e conecte ao projeto. Isso cria `BLOB_READ_WRITE_TOKEN` (guarda as fotos e os PDFs das notas).
4. Em **Deployments**, clique em **Redeploy** para o site pegar as variáveis novas.

As fotos e os PDFs das notas ficam no Vercel Blob com link público, porém com endereço aleatório que só aparece dentro do site.

## Mudar regras

Áreas (com valor previsto opcional), tipos, percentual do rateio e de qual lado é cada pagador ficam na tela Ajustes; os valores iniciais estão em `src/lib/obra.ts`. As cores seguem as regras do app Gerente: uma cor viva só nos dados (`--serie`), vermelho e amarelo só no que pede atenção (`src/app/globals.css`).

## Rodar no computador

```bash
npm install
# crie .env.local com DATABASE_URL, SENHA_FAMILIA, SENHA_ADMIN, SESSION_SECRET, ANTHROPIC_API_KEY
npm run dev
```
