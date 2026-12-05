# Obra Porto de Sauípe

Site para acompanhar os gastos da obra dos bangalôs. Tem três telas:

- **Painel**: total gasto, por tipo, por área, quem pagou, divisão 50/50 das áreas comuns entre pai e tia, kitnets e gastos com informação faltando.
- **Gastos**: lista completa com busca e filtros. O administrador toca num gasto para corrigir ou apagar.
- **Registrar** (só administrador): chat com a IA. Manda texto ou foto da nota, a IA monta o lançamento e só grava quando a pessoa toca em Confirmar.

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
   - **Create > Blob** e conecte ao projeto. Isso cria `BLOB_READ_WRITE_TOKEN` (guarda as fotos das notas).
4. Em **Deployments**, clique em **Redeploy** para o site pegar as variáveis novas.

As fotos das notas ficam no Vercel Blob com link público, porém com endereço aleatório que só aparece dentro do site.

## Mudar regras

Áreas, tipos, percentual do rateio e de qual lado é cada pagador ficam em `src/lib/obra.ts`.

## Rodar no computador

```bash
npm install
# crie .env.local com DATABASE_URL, SENHA_FAMILIA, SENHA_ADMIN, SESSION_SECRET, ANTHROPIC_API_KEY
npm run dev
```
