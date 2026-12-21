import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { put } from "@vercel/blob";
import { z } from "zod";
import { NextResponse } from "next/server";
import { listar, lerConfig } from "@/lib/db";
import { brl, dataBR, resumo, type Config } from "@/lib/obra";
import { MudancaSchema } from "@/lib/ajustes";

export const maxDuration = 60;

const client = new Anthropic();

// O formato da resposta usa as áreas e tipos atuais dos Ajustes
function esquema(cfg: Config) {
  const Proposta = z.object({
    data: z.string().describe("YYYY-MM-DD"),
    tipo: z.enum(cfg.tipos as [string, ...string[]]),
    descricao: z.string(),
    area: z.enum(cfg.areas.map((a) => a.nome) as [string, ...string[]]),
    fornecedor: z.string().nullable(),
    quantidade: z.number().nullable(),
    unidade: z.string().nullable(),
    valor: z.number().nullable().describe("valor total em reais, null se não souber"),
    pago_por: z.string().nullable(),
    obs: z.string().nullable(),
  });
  return z.object({
    resposta: z.string().describe("o que dizer para a pessoa, em português simples e curto"),
    lancamentos: z.array(Proposta).describe("gastos prontos para a pessoa confirmar; vazio se ainda falta informação ou se foi só uma pergunta"),
    ajustes: z.array(MudancaSchema).describe("mudanças nos Ajustes pedidas pela pessoa, para ela confirmar; vazio se não pediu"),
  });
}

type MsgCliente = { papel: "pessoa" | "agente"; texto: string; imagem?: string; pdf?: string };

function hojeBahia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(new Date());
}

async function contexto(cfg: Config) {
  const ls = await listar();
  const r = resumo(ls, cfg);
  const linhas = ls
    .slice(0, 60)
    .map((l) => `${dataBR(l.data)} | ${l.tipo} | ${l.descricao} | ${l.area} | ${l.fornecedor ?? "-"} | ${l.quantidade ?? "-"} ${l.unidade ?? ""} | ${brl(l.valor)} | ${l.pago_por ?? "-"}`)
    .join("\n");
  return `Situação atual da obra:
Total gasto: ${brl(r.total)} em ${r.qtd} lançamentos.
Por tipo: ${r.porTipo.map((t) => `${t.nome} ${brl(t.valor)}`).join("; ")}.
Por área: ${r.porArea.filter((a) => a.valor).map((a) => `${a.nome} ${brl(a.valor)}`).join("; ")}.
Áreas comuns: ${brl(r.totalComum)} (pai ${Math.round(cfg.rateio.pai * 100)}% = ${brl(r.totalComum * cfg.rateio.pai)}, tia ${Math.round(cfg.rateio.tia * 100)}% = ${brl(r.totalComum * cfg.rateio.tia)}). Outras áreas: ${brl(r.totalOutras)}.
Quem pagou: ${r.porPessoa.map((p) => `${p.nome} ${brl(p.valor)}`).join("; ")}.
Gastos com informação faltando: ${r.pendencias.map((l) => `${dataBR(l.data)} ${l.descricao} ${l.fornecedor ?? ""}`).join("; ") || "nenhum"}.

Últimos lançamentos (data | tipo | descrição | área | fornecedor | qtd | valor | pago por):
${linhas}`;
}

const sistema = (cfg: Config) => `Você é o assistente da obra dos bangalôs em Porto de Sauípe (Bahia). Quem fala com você é da família, geralmente o pai, pelo celular. Ele manda texto, foto ou PDF de nota fiscal, recibo ou comprovante de pix, e você transforma isso em lançamentos de gasto. Também responde perguntas sobre os gastos usando a situação atual que vem abaixo.

Regras:
- Responda em português do Brasil, frases curtas e simples, sem termos técnicos, sem travessão.
- Nunca invente valor, data, quantidade ou quem pagou. Se a foto ou o PDF estiver ilegível ou faltar algo essencial (valor, área ou quem pagou), pergunte antes e deixe "lancamentos" vazio.
- Se a pessoa não disser a data, use a data da nota; se não houver, use hoje.
- Uma nota com vários itens vira um lançamento por item, com o valor total de cada item (já com desconto, se houver). Se a pessoa preferir, pode ser um lançamento só com o total.
- Áreas permitidas: ${cfg.areas.map((a) => a.nome).join(", ")}. As comuns (${cfg.areas.filter((a) => a.comum).map((a) => a.nome).join(", ")}) são divididas ${Math.round(cfg.rateio.pai * 100)}% pai e ${Math.round(cfg.rateio.tia * 100)}% tia. As outras não entram na divisão. Se não estiver claro a área, pergunte.
- Tipos: ${cfg.tipos.join(", ")}. Pedreiro, servente, eletricista etc. é Mão de obra. Ferramentas e máquinas são Equipamento. Frete, carreto e taxas são Outros.
- Unidades usuais: ${cfg.unidades.join(", ")}. Descrição e fornecedor em MAIÚSCULAS, como na planilha.
- Pessoas que costumam pagar: ${cfg.pessoas.map((p) => p.nome).join(", ")}. Escreva o nome em maiúsculas.
- Quando montar lançamentos, a resposta deve resumir o que vai ser gravado e pedir para a pessoa tocar em Confirmar. Você não grava nada sozinho.
- Para corrigir ou apagar um gasto antigo, oriente a pessoa a ir na aba Gastos e tocar no gasto.
- A pessoa também pode pedir mudanças nos Ajustes: criar, renomear ou apagar área; dizer se uma área entra ou não na divisão pai/tia; criar, renomear ou apagar tipo; criar ou tirar unidade; cadastrar, renomear ou tirar quem paga; dizer de qual lado (pai ou tia) é cada pessoa; mudar o percentual da divisão; colocar, mudar ou tirar o valor previsto (orçamento) de uma área. Nesses casos monte cada mudança em "ajustes", com um resumo curto, e peça para tocar em Confirmar. Você não aplica nada sozinho. Use os nomes exatamente como estão nos ajustes atuais. Área ou tipo com gastos lançados não pode ser apagado, só renomeado; avise isso em vez de propor.
- Ajustes atuais: áreas ${cfg.areas.map((a) => `${a.nome} (${a.comum ? "dividida" : "não dividida"}${a.orcamento ? `, previsto ${brl(a.orcamento)}` : ""})`).join("; ")}. Pagadores: ${cfg.pessoas.map((p) => `${p.nome} (${p.lado ?? "lado não definido"})`).join("; ") || "nenhum"}.`;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ resposta: "A chave da IA ainda não foi colocada no site. Avise o Matheus.", lancamentos: [], imagemUrl: null });
  }
  const { mensagens } = (await req.json()) as { mensagens: MsgCliente[] };
  if (!Array.isArray(mensagens) || !mensagens.length) return NextResponse.json({ erro: "Sem mensagem" }, { status: 400 });

  const ultima = mensagens[mensagens.length - 1];
  let imagemUrl: string | null = null;
  const arquivo = ultima.pdf ?? ultima.imagem;
  if (ultima.pdf && !Buffer.from(ultima.pdf, "base64").subarray(0, 1024).includes("%PDF-")) {
    return NextResponse.json({ resposta: "Esse arquivo não parece ser um PDF de verdade. Mande uma foto dele.", lancamentos: [], ajustes: [], imagemUrl: null });
  }
  if (arquivo && process.env.BLOB_READ_WRITE_TOKEN) {
    const bytes = Buffer.from(arquivo, "base64");
    const [extensao, contentType] = ultima.pdf ? ["pdf", "application/pdf"] : ["jpg", "image/jpeg"];
    const blob = await put(`comprovantes/${hojeBahia()}-${crypto.randomUUID()}.${extensao}`, bytes, { access: "public", contentType });
    imagemUrl = blob.url;
  }

  const messages: Anthropic.Beta.BetaMessageParam[] = mensagens.slice(-20).map((m, i, arr) => {
    if (m.papel === "agente") return { role: "assistant", content: m.texto || "(sem texto)" };
    const conteudo: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (m.pdf && i === arr.length - 1) {
      conteudo.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: m.pdf } });
    } else if (m.imagem && i === arr.length - 1) {
      conteudo.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: m.imagem } });
    } else if (m.imagem) {
      conteudo.push({ type: "text", text: "[a pessoa mandou uma foto aqui]" });
    }
    conteudo.push({ type: "text", text: m.texto || (m.pdf ? "(PDF sem texto)" : "(foto sem texto)") });
    return { role: "user", content: conteudo };
  });
  // a conversa precisa começar com a pessoa
  while (messages.length && messages[0].role !== "user") messages.shift();

  const cfg = await lerConfig();
  try {
    const resp = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(esquema(cfg)) },
      system: `${sistema(cfg)}\n\nHoje é ${dataBR(hojeBahia())}.\n\n${await contexto(cfg)}`,
      messages,
    });
    if (resp.stop_reason === "refusal" || !resp.parsed_output) {
      return NextResponse.json({ resposta: "Não consegui entender essa mensagem. Pode tentar de novo, escrevendo o gasto?", lancamentos: [], ajustes: [], imagemUrl });
    }
    const out = resp.parsed_output;
    return NextResponse.json({
      resposta: out.resposta,
      lancamentos: out.lancamentos.map((l) => ({ ...l, comprovante_url: imagemUrl })),
      ajustes: out.ajustes,
      imagemUrl,
    });
  } catch (e) {
    console.error(e);
    const msg = ultima.pdf && e instanceof Anthropic.BadRequestError ? "Não consegui abrir esse PDF. Se ele pede senha, mande uma foto ou um print dele." : e instanceof Anthropic.AuthenticationError ? "A chave da IA não está configurada certo." : e instanceof Anthropic.RateLimitError ? "A IA está ocupada. Tente de novo em um minuto." : "Deu um erro falando com a IA. Tente de novo.";
    return NextResponse.json({ resposta: msg, lancamentos: [], imagemUrl }, { status: 200 });
  }
}
