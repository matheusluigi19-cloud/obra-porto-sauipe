// Regras fixas da obra. Mude aqui se algo mudar na divisão.

export const AREAS_COMUNS = ["Preparação do terreno", "Quiosque", "Piscina"] as const;
export const KITNETS = Array.from({ length: 8 }, (_, i) => `Kitnet ${i + 1}`);
export const AREAS = [...AREAS_COMUNS, ...KITNETS];
export const TIPOS = ["Material", "Mão de obra", "Equipamento", "Outros"] as const;
export const UNIDADES = ["UNI", "DIAS", "M³", "M²", "M", "KG", "SACO", "LATA", "VIAGEM"];

// Rateio das áreas comuns (aba Resumo da planilha original)
export const RATEIO = { pai: 0.5, tia: 0.5 };

// Quem paga as contas. "lado" diz para qual lado da família o pagamento conta
// no acerto das áreas comuns. null = ainda não informado.
export const PESSOAS: { nome: string; lado: "pai" | "tia" | null }[] = [
  { nome: "MATHEUS", lado: null },
  { nome: "LORENA", lado: null },
  { nome: "ROGERSON", lado: null },
];

export type Lancamento = {
  id: number;
  data: string; // YYYY-MM-DD
  tipo: string;
  descricao: string;
  area: string;
  fornecedor: string | null;
  quantidade: number | null;
  unidade: string | null;
  valor: number | null;
  pago_por: string | null;
  comprovante_url: string | null;
  obs: string | null;
  origem: string;
  criado_em: string;
};

export const ehComum = (area: string) => (AREAS_COMUNS as readonly string[]).includes(area);

export function brl(v: number | null | undefined) {
  if (v == null) return "sem valor";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function dataBR(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function resumo(ls: Lancamento[]) {
  const soma = (f: (l: Lancamento) => boolean) =>
    ls.filter(f).reduce((s, l) => s + (l.valor ?? 0), 0);

  const total = soma(() => true);
  const porTipo = TIPOS.map((t) => ({ nome: t, valor: soma((l) => l.tipo === t) }));
  const outrosTipos = soma((l) => !(TIPOS as readonly string[]).includes(l.tipo));
  if (outrosTipos) porTipo[3].valor += outrosTipos;

  const porArea = AREAS.map((a) => ({ nome: a, valor: soma((l) => l.area === a), comum: ehComum(a) }));
  const totalComum = soma((l) => ehComum(l.area));
  const totalKitnets = soma((l) => !ehComum(l.area));

  const nomes = Array.from(new Set([...PESSOAS.map((p) => p.nome), ...ls.map((l) => l.pago_por ?? "NÃO INFORMADO")]));
  const porPessoa = nomes
    .map((n) => ({
      nome: n,
      valor: soma((l) => (l.pago_por ?? "NÃO INFORMADO") === n),
      comum: soma((l) => (l.pago_por ?? "NÃO INFORMADO") === n && ehComum(l.area)),
      lado: PESSOAS.find((p) => p.nome === n)?.lado ?? null,
    }))
    .filter((p) => p.valor > 0 || PESSOAS.some((x) => x.nome === p.nome));

  // Acerto das áreas comuns: quanto cada lado deve x quanto cada lado já pagou
  const ladosDefinidos = porPessoa.every((p) => p.comum === 0 || p.lado !== null);
  const acerto = ladosDefinidos
    ? (["pai", "tia"] as const).map((lado) => {
        const deve = totalComum * RATEIO[lado];
        const pagou = porPessoa.filter((p) => p.lado === lado).reduce((s, p) => s + p.comum, 0);
        return { lado, deve, pagou, saldo: pagou - deve };
      })
    : null;

  const pendencias = ls.filter((l) => l.valor == null || !l.pago_por);
  const semComprovante = ls.filter((l) => !l.comprovante_url).length;

  return { total, porTipo, porArea, totalComum, totalKitnets, porPessoa, acerto, pendencias, semComprovante, qtd: ls.length };
}
