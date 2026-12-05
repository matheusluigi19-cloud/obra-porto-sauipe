import { z } from "zod";
import { contarUso, lerConfig, salvarConfig } from "./db";
import type { Config } from "./obra";
import type { Por } from "./db";
import { ConfigSchema } from "./validar";

export type Renomear = { campo: "area" | "tipo" | "pago_por"; de: string; para: string };

// Confere e salva os ajustes. Devolve o texto do erro, ou null se deu certo.
export async function checarESalvar(cfgBruto: unknown, renomearBruto: unknown, por: Por = "tela", nota: string | null = null): Promise<string | null> {
  const p = ConfigSchema.safeParse(cfgBruto);
  if (!p.success) return p.error.issues[0]?.message ?? "Dados inválidos";
  const cfg = p.data;
  const repetido = (xs: string[]) => xs.find((x, i) => xs.findIndex((y) => y.toLowerCase() === x.toLowerCase()) !== i);
  const dup = repetido(cfg.areas.map((a) => a.nome)) ?? repetido(cfg.tipos) ?? repetido(cfg.pessoas.map((x) => x.nome));
  if (dup) return `"${dup}" aparece duas vezes.`;

  const renomear: Renomear[] = Array.isArray(renomearBruto)
    ? renomearBruto.filter((r): r is Renomear => !!r && ["area", "tipo", "pago_por"].includes(r.campo) && typeof r.de === "string" && typeof r.para === "string")
    : [];
  const renomeados = new Set(renomear.map((r) => `${r.campo}:${r.de}`));
  for (const u of await contarUso()) {
    if (u.campo === "pago_por") continue;
    const existe = u.campo === "area" ? cfg.areas.some((a) => a.nome === u.nome) : cfg.tipos.includes(u.nome);
    if (!existe && !renomeados.has(`${u.campo}:${u.nome}`)) {
      return `"${u.nome}" tem ${u.n} gasto(s) lançado(s) e não pode ser apagado. Dá para renomear.`;
    }
  }
  await salvarConfig(cfg, renomear, por, nota);
  return null;
}

// Mudança pedida pelo chat. Um formato só, com os campos que cada ação usa.
export const ACOES = [
  "nova_area",
  "renomear_area",
  "apagar_area",
  "area_dividida",
  "novo_tipo",
  "renomear_tipo",
  "apagar_tipo",
  "nova_unidade",
  "apagar_unidade",
  "nova_pessoa",
  "renomear_pessoa",
  "tirar_pessoa",
  "lado_pessoa",
  "divisao",
  "orcamento_area",
] as const;

export const MudancaSchema = z.object({
  acao: z.enum(ACOES),
  nome: z.string().nullable().describe("nome atual (ou nome novo, quando for criar)"),
  novo_nome: z.string().nullable().describe("só para renomear"),
  dividida: z.boolean().nullable().describe("nova_area e area_dividida: true se entra na divisão pai/tia"),
  lado: z.enum(["pai", "tia"]).nullable().describe("nova_pessoa e lado_pessoa"),
  percentual_pai: z.number().nullable().describe("divisao: percentual do pai, de 0 a 100; a tia fica com o resto"),
  valor: z.number().nullable().describe("orcamento_area: valor previsto em reais para a área; null tira a previsão"),
  resumo: z.string().describe("frase curta dizendo a mudança, para a pessoa confirmar"),
});
export type Mudanca = z.infer<typeof MudancaSchema>;

const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function aplicarMudanca(m: Mudanca): Promise<string | null> {
  const cfg: Config = structuredClone(await lerConfig());
  const renomear: Renomear[] = [];
  const nome = (m.nome ?? "").trim();
  const novo = (m.novo_nome ?? "").trim();
  const acharArea = () => cfg.areas.find((a) => igual(a.nome, nome));
  const acharTipo = () => cfg.tipos.find((t) => igual(t, nome));
  const acharPessoa = () => cfg.pessoas.find((p) => igual(p.nome, nome));
  const falta = (o: string) => `Não achei "${nome}" em ${o}.`;
  if (!nome && m.acao !== "divisao") return "Faltou o nome.";

  switch (m.acao) {
    case "nova_area":
      cfg.areas.push({ nome, comum: !!m.dividida });
      break;
    case "renomear_area": {
      const a = acharArea();
      if (!a) return falta("áreas");
      if (!novo) return "Faltou o nome novo.";
      renomear.push({ campo: "area", de: a.nome, para: novo });
      a.nome = novo;
      break;
    }
    case "apagar_area":
      if (!acharArea()) return falta("áreas");
      cfg.areas = cfg.areas.filter((a) => !igual(a.nome, nome));
      break;
    case "area_dividida": {
      const a = acharArea();
      if (!a) return falta("áreas");
      a.comum = !!m.dividida;
      break;
    }
    case "novo_tipo":
      cfg.tipos.push(nome);
      break;
    case "renomear_tipo": {
      const t = acharTipo();
      if (!t) return falta("tipos");
      if (!novo) return "Faltou o nome novo.";
      renomear.push({ campo: "tipo", de: t, para: novo });
      cfg.tipos = cfg.tipos.map((x) => (x === t ? novo : x));
      break;
    }
    case "apagar_tipo":
      if (!acharTipo()) return falta("tipos");
      cfg.tipos = cfg.tipos.filter((t) => !igual(t, nome));
      break;
    case "nova_unidade":
      if (!cfg.unidades.includes(nome.toUpperCase())) cfg.unidades.push(nome.toUpperCase());
      break;
    case "apagar_unidade":
      cfg.unidades = cfg.unidades.filter((u) => !igual(u, nome));
      break;
    case "nova_pessoa":
      cfg.pessoas.push({ nome: nome.toUpperCase(), lado: m.lado });
      break;
    case "renomear_pessoa": {
      const p = acharPessoa();
      if (!p) return falta("pagadores");
      if (!novo) return "Faltou o nome novo.";
      renomear.push({ campo: "pago_por", de: p.nome, para: novo.toUpperCase() });
      p.nome = novo.toUpperCase();
      break;
    }
    case "tirar_pessoa":
      if (!acharPessoa()) return falta("pagadores");
      cfg.pessoas = cfg.pessoas.filter((p) => !igual(p.nome, nome));
      break;
    case "lado_pessoa": {
      const p = acharPessoa();
      if (!p) return falta("pagadores");
      p.lado = m.lado;
      break;
    }
    case "orcamento_area": {
      const a = acharArea();
      if (!a) return falta("áreas");
      if (m.valor != null && m.valor < 0) return "O valor previsto não pode ser negativo.";
      a.orcamento = m.valor ?? null;
      break;
    }
    case "divisao": {
      const pai = m.percentual_pai;
      if (pai == null || pai < 0 || pai > 100) return "O percentual precisa estar entre 0 e 100.";
      cfg.rateio = { pai: pai / 100, tia: (100 - pai) / 100 };
      break;
    }
  }
  return checarESalvar(cfg, renomear, "chat", m.resumo);
}
