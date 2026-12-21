// Ajustes da obra. Ficam guardados no banco (tabela config) e o administrador
// muda pela tela Ajustes. Estes são os valores iniciais, iguais à planilha.

export type Lado = "pai" | "tia" | null;
export type Config = {
  areas: { nome: string; comum: boolean; orcamento?: number | null }[]; // comum = entra na divisão pai/tia; orcamento = valor previsto em reais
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
  const porArea = Array.from(new Set(nomesArea)).map((a) => ({
    nome: a,
    valor: soma((l) => l.area === a),
    comum: ehComum(a),
    orcamento: cfg.areas.find((x) => x.nome === a)?.orcamento ?? null,
    ultimo: ls.find((l) => l.area === a) ?? null, // a lista vem do mais novo para o mais velho
  }));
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

export type Resumo = ReturnType<typeof resumo>;

// Linhas da lista "Esperando você" do painel. A chave muda quando a situação muda,
// então um aviso dispensado volta se aparecer coisa nova.
export type Aviso = { chave: string; nivel: "atencao" | "espera"; titulo: string; frase: string; botao: string; href: string };

export function avisos(ls: Lancamento[], r: Resumo, admin: boolean): Aviso[] {
  const out: Aviso[] = [];
  const lista = (xs: Lancamento[]) => {
    const nomes = xs.slice(0, 3).map((l) => `${dataBR(l.data).slice(0, 5)} ${l.descricao}`);
    return nomes.join(", ") + (xs.length > 3 ? ` e mais ${xs.length - 3}` : "");
  };
  const ids = (xs: Lancamento[]) => xs.map((l) => l.id).join(",");
  const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios.replace("#", String(n)));

  const semValor = ls.filter((l) => l.valor == null);
  if (semValor.length)
    out.push({
      chave: `semvalor:${ids(semValor)}`,
      nivel: "espera",
      titulo: plural(semValor.length, "1 gasto sem valor", "# gastos sem valor"),
      frase: `${lista(semValor)}. Sem o valor ele não entra nos totais.`,
      botao: admin ? "Corrigir" : "Ver",
      href: "/lancamentos?pendentes=1",
    });

  if (!admin) return out;

  const semPagador = ls.filter((l) => !l.pago_por);
  if (semPagador.length)
    out.push({
      chave: `sempagador:${ids(semPagador)}`,
      nivel: "espera",
      titulo: plural(semPagador.length, "1 gasto sem quem pagou", "# gastos sem quem pagou"),
      frase: `${lista(semPagador)}. Sem isso o acerto entre pai e tia fica errado.`,
      botao: "Corrigir",
      href: "/lancamentos?pendentes=1",
    });

  const semLado = r.porPessoa.filter((p) => p.comum > 0 && p.lado === null && p.nome !== "NÃO INFORMADO");
  if (semLado.length)
    out.push({
      chave: `semlado:${semLado.map((p) => p.nome).join(",")}`,
      nivel: "espera",
      titulo: "Falta dizer de que lado é cada pagador",
      frase: `${semLado.map((p) => p.nome).join(", ")} ainda sem lado. Com isso o painel mostra quanto cada lado deve.`,
      botao: "Abrir Ajustes",
      href: "/ajustes",
    });

  for (const a of r.acerto ?? []) {
    if (a.saldo < -0.01)
      out.push({
        chave: `acerto:${a.lado}:${Math.round(a.saldo)}`,
        nivel: "espera",
        titulo: `Lado ${a.lado === "pai" ? "do pai" : "da tia"} falta pagar ${brl(-a.saldo)}`,
        frase: `Já pagou ${brl(a.pagou)} de ${brl(a.deve)} das áreas comuns.`,
        botao: "Ver divisão",
        href: "/#divisao",
      });
  }

  for (const a of r.porArea) {
    if (!a.orcamento) continue;
    const href = `/lancamentos?area=${encodeURIComponent(a.nome)}`;
    if (a.valor > a.orcamento)
      out.push({
        chave: `estourou:${a.nome}:${Math.round(a.valor)}:${a.orcamento}`,
        nivel: "atencao",
        titulo: `${a.nome} passou do previsto`,
        frase: `Gasto ${brl(a.valor)} de ${brl(a.orcamento)} previstos, ${brl(a.valor - a.orcamento)} acima.`,
        botao: "Ver gastos",
        href,
      });
    else if (a.valor >= a.orcamento * 0.9)
      out.push({
        chave: `quase:${a.nome}:${Math.round(a.valor)}:${a.orcamento}`,
        nivel: "espera",
        titulo: `${a.nome} perto do previsto`,
        frase: `Gasto ${brl(a.valor)} de ${brl(a.orcamento)}, faltam ${brl(a.orcamento - a.valor)}.`,
        botao: "Ver gastos",
        href,
      });
  }

  // só os gastos lançados pelo site; os da planilha nunca tiveram comprovante
  const semFoto = ls.filter((l) => !l.comprovante_url && !l.origem.startsWith("planilha"));
  if (semFoto.length)
    out.push({
      chave: `semfoto:${ids(semFoto)}`,
      nivel: "espera",
      titulo: plural(semFoto.length, "1 gasto novo sem comprovante", "# gastos novos sem comprovante"),
      frase: `${lista(semFoto)}.`,
      botao: "Ver",
      href: "/lancamentos?semfoto=1",
    });

  return out;
}

// O comprovante pode ser foto ou PDF; o endereço salvo termina com a extensão do arquivo
export const ehPdf = (url: string) => /\.pdf($|[?#])/i.test(url);

// Soma por dia (YYYY-MM-DD) e por mês (YYYY-MM), só dos gastos com valor
export function porDia(ls: Lancamento[]) {
  const dias: Record<string, { total: number; itens: { descricao: string; area: string; valor: number }[] }> = {};
  for (const l of ls) {
    if (l.valor == null) continue;
    const d = (dias[l.data] ??= { total: 0, itens: [] });
    d.total += l.valor;
    d.itens.push({ descricao: l.descricao, area: l.area, valor: l.valor });
  }
  return dias;
}
