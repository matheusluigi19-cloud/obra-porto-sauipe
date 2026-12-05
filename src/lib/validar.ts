import { z } from "zod";
import { AREAS, TIPOS } from "./obra";

export const LancamentoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tipo: z.enum(TIPOS),
  descricao: z.string().min(1).transform((s) => s.trim().toUpperCase()),
  area: z.enum(AREAS as [string, ...string[]]),
  fornecedor: z.string().nullable().transform((s) => (s?.trim() ? s.trim().toUpperCase() : null)),
  quantidade: z.number().nullable(),
  unidade: z.string().nullable().transform((s) => (s?.trim() ? s.trim().toUpperCase() : null)),
  valor: z.number().nullable(),
  pago_por: z.string().nullable().transform((s) => (s?.trim() ? s.trim().toUpperCase() : null)),
  comprovante_url: z.string().nullable(),
  obs: z.string().nullable().transform((s) => (s?.trim() ? s.trim() : null)),
  origem: z.string().optional(),
});
