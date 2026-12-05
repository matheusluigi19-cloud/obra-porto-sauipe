// Ajustes da obra. Ficam guardados no banco (tabela config) e o administrador
// muda pela tela Ajustes. Estes são os valores iniciais, iguais à planilha.

export type Lado = "pai" | "tia" | null;
export type Config = {
  areas: { nome: string; comum: boolean }[]; // comum = entra na divisão pai/tia
  tipos: string[];
  unidades: string[];
  pessoas: { nome: string; lado: Lado }[]; // lado = para quem o pagamento conta no acerto
  rateio: { pai: number; tia: number }; // frações, somam 1
};

export const CONFIG_PADRAO: Config = {
  areas: [
    { nome: "Preparação do terreno", comum: true },
    { nome: "Quiosque", comum: true },
    { nome: "Piscina", comum: true },
    ...Array.from({ length: 8 }, (_, i) => ({ nome: `Kitnet ${i + 1}`, comum: false })),
  ],
  tipos: ["Material", "Mão de obra", "Equipamento", "Outros"],
  unidades: ["UNI", "DIAS", "M³", "M²", "M", "KG", "SACO", "LATA", "VIAGEM"],
  pessoas: [
    { nome: "MATHEUS", lado: null },
    { nome: "LORENA", lado: null },
    { nome: "ROGERSON", lado: null },
  ],
  rateio: { pai: 0.5, tia: 0.5 },
};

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


export function brl(v: number | null | undefined) {
  if (v == null) return "sem valor";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function dataBR(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function resumo(ls: Lancamento[], cfg: Config) {
  const comuns = new Set(cfg.areas.filter((a) => a.comum).map((a) => a.nome));
  const ehComum = (area: string) => comuns.has(area);
  const soma = (f: (l: Lancamento) => boolean) => ls.filter(f).reduce((s, l) => s + (l.valor ?? 0), 0);

  const total = soma(() => true);
  const porTipo = cfg.tipos.map((t) => ({ nome: t, valor: soma((l) => l.tipo === t) }));
  const tiposFora = soma((l) => !cfg.tipos.includes(l.tipo));
  if (tiposFora) porTipo.push({ nome: "Sem tipo cadastrado", valor: tiposFora });

  const nomesArea = [...cfg.areas.map((a) => a.nome), ...ls.map((l) => l.area).filter((a) => !cfg.areas.some((x) => x.nome === a))];
  const porArea = Array.from(new Set(nomesArea)).map((a) => ({ nome: a, valor: soma((l) => l.area === a), comum: ehComum(a) }));
  const totalComum = soma((l) => ehComum(l.area));
  const totalOutras = soma((l) => !ehComum(l.area));

  const SEM = "NÃO INFORMADO";
  const nomes = Array.from(new Set([...cfg.pessoas.map((p) => p.nome), ...ls.map((l) => l.pago_por ?? SEM)]));
  const porPessoa = nomes
    .map((n) => ({
      nome: n,
      valor: soma((l) => (l.pago_por ?? SEM) === n),
      comum: soma((l) => (l.pago_por ?? SEM) === n && ehComum(l.area)),
      lado: cfg.pessoas.find((p) => p.nome === n)?.lado ?? null,
    }))
    .filter((p) => p.valor > 0 || cfg.pessoas.some((x) => x.nome === p.nome));

  // Acerto das áreas comuns: quanto cada lado deve x quanto já pagou
  const ladosDefinidos = porPessoa.every((p) => p.comum === 0 || p.lado !== null);
  const acerto = ladosDefinidos
    ? (["pai", "tia"] as const).map((lado) => {
        const deve = totalComum * cfg.rateio[lado];
        const pagou = porPessoa.filter((p) => p.lado === lado).reduce((s, p) => s + p.comum, 0);
        return { lado, deve, pagou, saldo: pagou - deve };
      })
    : null;

  const pendencias = ls.filter((l) => l.valor == null || !l.pago_por);
  const semComprovante = ls.filter((l) => !l.comprovante_url).length;

  return { total, porTipo, porArea, totalComum, totalOutras, porPessoa, acerto, pendencias, semComprovante, qtd: ls.length };
}
