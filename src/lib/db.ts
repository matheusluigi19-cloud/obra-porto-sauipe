import postgres from "postgres";
import seed from "../../data/seed.json";
import { CONFIG_PADRAO, type Config, type Lancamento } from "./obra";

const URL_BANCO =
  process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? process.env.STORAGE_URL ?? process.env.DATABASE_DATABASE_URL ?? "";
const local = URL_BANCO.includes("localhost") || URL_BANCO.includes("/tmp");

const g = globalThis as unknown as { _sql?: postgres.Sql; _pronto?: Promise<void> };

export const sql =
  g._sql ??
  (g._sql = postgres(URL_BANCO, {
    ssl: local ? false : "require",
    max: 3,
    prepare: false,
  }));

async function preparar() {
  await sql`
    create table if not exists lancamentos (
      id serial primary key,
      data date not null,
      tipo text not null,
      descricao text not null,
      area text not null,
      fornecedor text,
      quantidade numeric,
      unidade text,
      valor numeric,
      pago_por text,
      comprovante_url text,
      obs text,
      origem text not null default 'site',
      criado_em timestamptz not null default now()
    )`;
  await sql`create table if not exists config (chave text primary key, valor jsonb not null, atualizado_em timestamptz not null default now())`;
  await sql`
    create table if not exists historico (
      id serial primary key,
      quando timestamptz not null default now(),
      acao text not null,
      por text not null,
      lancamento_id int,
      antes jsonb,
      depois jsonb,
      nota text
    )`;
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from lancamentos`;
  if (n === 0) {
    for (const l of seed as Record<string, unknown>[]) {
      await sql`insert into lancamentos (data, tipo, descricao, area, fornecedor, quantidade, unidade, valor, pago_por, obs, origem)
        values (${l.data as string}, ${l.tipo as string}, ${l.descricao as string}, ${l.area as string}, ${(l.fornecedor as string) ?? null},
          ${(l.quantidade as number) ?? null}, ${(l.unidade as string) ?? null}, ${(l.valor as number) ?? null},
          ${(l.pago_por as string) ?? null}, ${(l.obs as string) ?? null}, ${"planilha linha " + l.linha_excel})`;
    }
  }
  await migrar();
}

// Correções pedidas pelo Matheus depois que o site já estava no ar. Cada uma roda uma vez só.
const MIGRACOES: { nome: string; rodar: (tx: postgres.TransactionSql) => Promise<unknown> }[] = [
  { nome: "2026-12-05 valor uelber 27/11", rodar: (tx) => tx`update lancamentos set valor = 750 where origem = 'planilha linha 35' and valor is null` },
  {
    nome: "2026-12-05 rogerson vira matheus",
    rodar: async (tx) => {
      await tx`update lancamentos set pago_por = 'MATHEUS' where pago_por = 'ROGERSON'`;
      await tx`update config set valor = jsonb_set(valor, '{pessoas}', coalesce((select jsonb_agg(p) from jsonb_array_elements(valor->'pessoas') p where p->>'nome' <> 'ROGERSON'), '[]'::jsonb)) where chave = 'obra' and valor ? 'pessoas'`;
    },
  },
];

async function migrar() {
  await sql`create table if not exists migracoes (nome text primary key, feita_em timestamptz not null default now())`;
  for (const m of MIGRACOES) {
    await sql.begin(async (tx) => {
      const [ja] = await tx`select 1 from migracoes where nome = ${m.nome} for update`;
      if (ja) return;
      await m.rodar(tx);
      await tx`insert into migracoes (nome) values (${m.nome}) on conflict do nothing`;
    });
  }
}

export function pronto() {
  return (g._pronto ??= preparar().catch((e) => {
    g._pronto = undefined;
    throw e;
  }));
}

const conv = (r: Record<string, unknown>): Lancamento => ({
  ...(r as unknown as Lancamento),
  data: r.data instanceof Date ? r.data.toISOString().slice(0, 10) : String(r.data),
  quantidade: r.quantidade == null ? null : Number(r.quantidade),
  valor: r.valor == null ? null : Number(r.valor),
  criado_em: String(r.criado_em),
});

export async function listar(): Promise<Lancamento[]> {
  await pronto();
  const rs = await sql`select * from lancamentos order by data desc, id desc`;
  return rs.map(conv);
}

export type NovoLancamento = Omit<Lancamento, "id" | "criado_em" | "origem"> & { origem?: string };

// Quem fez a mudança: pela tela (Gastos ou Ajustes) ou pelo chat
export type Por = "tela" | "chat";
export type Historico = {
  id: number;
  quando: string;
  acao: "criou" | "mudou" | "apagou" | "ajustes";
  por: Por;
  lancamento_id: number | null;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
  nota: string | null;
};

type Tx = postgres.TransactionSql | postgres.Sql;
async function registrar(tx: Tx, h: Omit<Historico, "id" | "quando">) {
  await tx`insert into historico (acao, por, lancamento_id, antes, depois, nota)
    values (${h.acao}, ${h.por}, ${h.lancamento_id}, ${h.antes ? tx.json(h.antes as postgres.JSONValue) : null},
      ${h.depois ? tx.json(h.depois as postgres.JSONValue) : null}, ${h.nota})`;
}

const semData = (l: Lancamento) => {
  const { criado_em, ...resto } = l;
  void criado_em;
  return resto as unknown as Record<string, unknown>;
};

export async function inserir(l: NovoLancamento, por: Por = "tela") {
  await pronto();
  return sql.begin(async (tx) => {
    const [r] = await tx`insert into lancamentos (data, tipo, descricao, area, fornecedor, quantidade, unidade, valor, pago_por, comprovante_url, obs, origem)
      values (${l.data}, ${l.tipo}, ${l.descricao}, ${l.area}, ${l.fornecedor}, ${l.quantidade}, ${l.unidade}, ${l.valor},
        ${l.pago_por}, ${l.comprovante_url}, ${l.obs}, ${l.origem ?? "site"}) returning *`;
    const novo = conv(r);
    await registrar(tx, { acao: "criou", por, lancamento_id: novo.id, antes: null, depois: semData(novo), nota: null });
    return novo;
  });
}

export async function atualizar(id: number, l: Partial<NovoLancamento>, por: Por = "tela") {
  await pronto();
  const campos = ["data", "tipo", "descricao", "area", "fornecedor", "quantidade", "unidade", "valor", "pago_por", "comprovante_url", "obs"] as const;
  const dados = Object.fromEntries(campos.filter((c) => c in l).map((c) => [c, l[c] ?? null]));
  if (!Object.keys(dados).length) return null;
  return sql.begin(async (tx) => {
    const [velho] = await tx`select * from lancamentos where id = ${id} for update`;
    if (!velho) return null;
    const [r] = await tx`update lancamentos set ${tx(dados)} where id = ${id} returning *`;
    const novo = conv(r);
    await registrar(tx, { acao: "mudou", por, lancamento_id: id, antes: semData(conv(velho)), depois: semData(novo), nota: null });
    return novo;
  });
}

export async function apagar(id: number, por: Por = "tela") {
  await pronto();
  await sql.begin(async (tx) => {
    const [velho] = await tx`delete from lancamentos where id = ${id} returning *`;
    if (velho) await registrar(tx, { acao: "apagou", por, lancamento_id: id, antes: semData(conv(velho)), depois: null, nota: null });
  });
}

export async function listarHistorico(limite = 200): Promise<Historico[]> {
  await pronto();
  const rs = await sql`select * from historico order by quando desc, id desc limit ${limite}`;
  return rs.map((r) => ({ ...(r as unknown as Historico), quando: r.quando instanceof Date ? r.quando.toISOString() : String(r.quando) }));
}

export async function lerConfig(): Promise<Config> {
  await pronto();
  const [r] = await sql<{ valor: Partial<Config> }[]>`select valor from config where chave = 'obra'`;
  return { ...CONFIG_PADRAO, ...(r?.valor ?? {}) };
}

// Salva os ajustes. "renomear" troca o nome antigo pelo novo também nos gastos já lançados.
export async function salvarConfig(
  cfg: Config,
  renomear: { campo: "area" | "tipo" | "pago_por"; de: string; para: string }[] = [],
  por: Por = "tela",
  nota: string | null = null,
) {
  await pronto();
  const antes = await lerConfig();
  await sql.begin(async (tx) => {
    for (const r of renomear) {
      if (!r.de || !r.para || r.de === r.para) continue;
      await tx`update lancamentos set ${tx(r.campo)} = ${r.para} where ${tx(r.campo)} = ${r.de}`;
    }
    await tx`insert into config (chave, valor) values ('obra', ${tx.json(cfg)})
      on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`;
    if (JSON.stringify(antes) !== JSON.stringify(cfg) || renomear.length)
      await registrar(tx, { acao: "ajustes", por, lancamento_id: null, antes: antes as unknown as Record<string, unknown>, depois: cfg as unknown as Record<string, unknown>, nota });
  });
}

export async function contarUso() {
  await pronto();
  const rs = await sql<{ campo: string; nome: string; n: number }[]>`
    select 'area' as campo, area as nome, count(*)::int as n from lancamentos group by area
    union all select 'tipo', tipo, count(*)::int from lancamentos group by tipo
    union all select 'pago_por', coalesce(pago_por, ''), count(*)::int from lancamentos group by pago_por`;
  return rs.map((r) => ({ ...r }));
}
