import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { put } from "@vercel/blob";
import { z } from "zod";
import { NextResponse } from "next/server";
import { listar } from "@/lib/db";
import { AREAS, AREAS_COMUNS, KITNETS, PESSOAS, TIPOS, UNIDADES, RATEIO, brl, dataBR, resumo } from "@/lib/obra";

export const maxDuration = 60;

const client = new Anthropic();

const Proposta = z.object({
  data: z.string().describe("YYYY-MM-DD"),
  tipo: z.enum(TIPOS),
  descricao: z.string(),
  area: z.enum(AREAS as [string, ...string[]]),
  fornecedor: z.string().nullable(),
  quantidade: z.number().nullable(),
  unidade: z.string().nullable(),
  valor: z.number().nullable().describe("valor total em reais, null se não souber"),
  pago_por: z.string().nullable(),
  obs: z.string().nullable(),
});

const Saida = z.object({
  resposta: z.string().describe("o que dizer para a pessoa, em português simples e curto"),
  lancamentos: z.array(Proposta).describe("gastos prontos para a pessoa confirmar; vazio se ainda falta informação ou se foi só uma pergunta"),
});

type MsgCliente = { papel: "pessoa" | "agente"; texto: string; imagem?: string };

function hojeBahia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(new Date());
}

async function contexto() {
  const ls = await listar();
  const r = resumo(ls);
  const linhas = ls
    .slice(0, 60)
    .map((l) => `${dataBR(l.data)} | ${l.tipo} | ${l.descricao} | ${l.area} | ${l.fornecedor ?? "-"} | ${l.quantidade ?? "-"} ${l.unidade ?? ""} | ${brl(l.valor)} | ${l.pago_por ?? "-"}`)
    .join("\n");
  return `Situação atual da obra:
Total gasto: ${brl(r.total)} em ${r.qtd} lançamentos.
Por tipo: ${r.porTipo.map((t) => `${t.nome} ${brl(t.valor)}`).join("; ")}.
Por área: ${r.porArea.filter((a) => a.valor).map((a) => `${a.nome} ${brl(a.valor)}`).join("; ")}.
Áreas comuns: ${brl(r.totalComum)} (pai ${RATEIO.pai * 100}% = ${brl(r.totalComum * RATEIO.pai)}, tia ${RATEIO.tia * 100}% = ${brl(r.totalComum * RATEIO.tia)}). Kitnets: ${brl(r.totalKitnets)}.
Quem pagou: ${r.porPessoa.map((p) => `${p.nome} ${brl(p.valor)}`).join("; ")}.
Gastos com informação faltando: ${r.pendencias.map((l) => `${dataBR(l.data)} ${l.descricao} ${l.fornecedor ?? ""}`).join("; ") || "nenhum"}.

Últimos lançamentos (data | tipo | descrição | área | fornecedor | qtd | valor | pago por):
${linhas}`;
}

const SISTEMA = `Você é o assistente da obra dos bangalôs em Porto de Sauípe (Bahia). Quem fala com você é da família, geralmente o pai, pelo celular. Ele manda texto ou foto de nota fiscal, recibo ou comprovante de pix, e você transforma isso em lançamentos de gasto. Também responde perguntas sobre os gastos usando a situação atual que vem abaixo.

Regras:
- Responda em português do Brasil, frases curtas e simples, sem termos técnicos, sem travessão.
- Nunca invente valor, data, quantidade ou quem pagou. Se a foto estiver ilegível ou faltar algo essencial (valor, área ou quem pagou), pergunte antes e deixe "lancamentos" vazio.
- Se a pessoa não disser a data, use a data da nota; se não houver, use hoje.
- Uma nota com vários itens vira um lançamento por item, com o valor total de cada item (já com desconto, se houver). Se a pessoa preferir, pode ser um lançamento só com o total.
- Áreas permitidas: ${AREAS.join(", ")}. As comuns (${AREAS_COMUNS.join(", ")}) são divididas ${RATEIO.pai * 100}% pai e ${RATEIO.tia * 100}% tia. As ${KITNETS.length} kitnets não entram na divisão. Se não estiver claro a área, pergunte.
- Tipos: ${TIPOS.join(", ")}. Pedreiro, servente, eletricista etc. é Mão de obra. Ferramentas e máquinas são Equipamento. Frete, carreto e taxas são Outros.
- Unidades usuais: ${UNIDADES.join(", ")}. Descrição e fornecedor em MAIÚSCULAS, como na planilha.
- Pessoas que costumam pagar: ${PESSOAS.map((p) => p.nome).join(", ")}. Escreva o nome em maiúsculas.
- Quando montar lançamentos, a resposta deve resumir o que vai ser gravado e pedir para a pessoa tocar em Confirmar. Você não grava nada sozinho.
- Para corrigir ou apagar um gasto antigo, oriente a pessoa a ir na aba Gastos e tocar no gasto.`;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ resposta: "A chave da IA ainda não foi colocada no site. Avise o Matheus.", lancamentos: [], imagemUrl: null });
  }
  const { mensagens } = (await req.json()) as { mensagens: MsgCliente[] };
  if (!Array.isArray(mensagens) || !mensagens.length) return NextResponse.json({ erro: "Sem mensagem" }, { status: 400 });

  const ultima = mensagens[mensagens.length - 1];
  let imagemUrl: string | null = null;
  if (ultima.imagem && process.env.BLOB_READ_WRITE_TOKEN) {
    const bytes = Buffer.from(ultima.imagem, "base64");
    const blob = await put(`comprovantes/${hojeBahia()}-${crypto.randomUUID()}.jpg`, bytes, { access: "public", contentType: "image/jpeg" });
    imagemUrl = blob.url;
  }

  const messages: Anthropic.Beta.BetaMessageParam[] = mensagens.slice(-20).map((m, i, arr) => {
    if (m.papel === "agente") return { role: "assistant", content: m.texto || "(sem texto)" };
    const conteudo: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (m.imagem && i === arr.length - 1) {
      conteudo.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: m.imagem } });
    } else if (m.imagem) {
      conteudo.push({ type: "text", text: "[a pessoa mandou uma foto aqui]" });
    }
    conteudo.push({ type: "text", text: m.texto || "(foto sem texto)" });
    return { role: "user", content: conteudo };
  });
  // a conversa precisa começar com a pessoa
  while (messages.length && messages[0].role !== "user") messages.shift();

  try {
    const resp = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Saida) },
      system: `${SISTEMA}\n\nHoje é ${dataBR(hojeBahia())}.\n\n${await contexto()}`,
      messages,
    });
    if (resp.stop_reason === "refusal" || !resp.parsed_output) {
      return NextResponse.json({ resposta: "Não consegui entender essa mensagem. Pode tentar de novo, escrevendo o gasto?", lancamentos: [], imagemUrl });
    }
    const out = resp.parsed_output;
    return NextResponse.json({
      resposta: out.resposta,
      lancamentos: out.lancamentos.map((l) => ({ ...l, comprovante_url: imagemUrl })),
      imagemUrl,
    });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Anthropic.AuthenticationError ? "A chave da IA não está configurada certo." : e instanceof Anthropic.RateLimitError ? "A IA está ocupada. Tente de novo em um minuto." : "Deu um erro falando com a IA. Tente de novo.";
    return NextResponse.json({ resposta: msg, lancamentos: [], imagemUrl }, { status: 200 });
  }
}
