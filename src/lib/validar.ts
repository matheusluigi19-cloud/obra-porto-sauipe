import { z } from "zod";
import type { Config } from "./obra";

export const LancamentoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tipo: z.string().min(1),
  descricao: z.string().min(1).transform((s) => s.trim().toUpperCase()),
  area: z.string().min(1),
  fornecedor: z.string().nullable().transform((s) => (s?.trim() ? s.trim().toUpperCase() : null)),
  quantidade: z.number().nullable(),
  unidade: z.string().nullable().transform((s) => (s?.trim() ? s.trim().toUpperCase() : null)),
  valor: z.number().nullable(),
  pago_por: z.string().nullable().transform((s) => (s?.trim() ? s.trim().toUpperCase() : null)),
  comprovante_url: z.string().nullable(),
  obs: z.string().nullable().transform((s) => (s?.trim() ? s.trim() : null)),
  origem: z.string().optional(),
});

// Confere se área e tipo existem nos ajustes atuais
export function foraDosAjustes(l: { area?: string; tipo?: string }, cfg: Config) {
  if (l.area !== undefined && !cfg.areas.some((a) => a.nome === l.area)) return `Área "${l.area}" não existe nos ajustes.`;
  if (l.tipo !== undefined && !cfg.tipos.includes(l.tipo)) return `Tipo "${l.tipo}" não existe nos ajustes.`;
  return null;
}

const nome = z.string().trim().min(1).max(60);
export const ConfigSchema = z.object({
  areas: z.array(z.object({ nome, comum: z.boolean(), orcamento: z.number().min(0).nullable().optional().transform((v) => (v ? v : null)) })).min(1),
  tipos: z.array(nome).min(1),
  unidades: z.array(nome.transform((s) => s.toUpperCase())),
  pessoas: z.array(z.object({ nome: nome.transform((s) => s.toUpperCase()), lado: z.enum(["pai", "tia"]).nullable() })),
  rateio: z.object({ pai: z.number().min(0).max(1), tia: z.number().min(0).max(1) }).refine((r) => Math.abs(r.pai + r.tia - 1) < 0.0001, "Os percentuais precisam somar 100%"),
});
