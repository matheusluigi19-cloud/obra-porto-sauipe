import { listarHistorico, type Historico } from "@/lib/db";
import { brl, dataBR, type Config } from "@/lib/obra";

export const dynamic = "force-dynamic";

const NOMES: Record<string, string> = {
  data: "data",
  tipo: "tipo",
  descricao: "descrição",
  area: "área",
  fornecedor: "fornecedor",
  quantidade: "quantidade",
  unidade: "unidade",
  valor: "valor",
  pago_por: "quem pagou",
  comprovante_url: "comprovante",
  obs: "observação",
};

function mostrar(campo: string, v: unknown) {
  if (v == null || v === "") return "vazio";
  if (campo === "valor") return brl(Number(v));
  if (campo === "data") return dataBR(String(v));
  if (campo === "comprovante_url") return "com comprovante";
  return String(v);
}

function mudancasGasto(h: Historico) {
  const a = h.antes ?? {};
  const d = h.depois ?? {};
  return Object.keys(NOMES)
    .filter((c) => JSON.stringify(a[c] ?? null) !== JSON.stringify(d[c] ?? null))
    .map((c) => `${NOMES[c]}: ${mostrar(c, a[c])} → ${mostrar(c, d[c])}`);
}

function mudancasAjustes(h: Historico) {
  const a = h.antes as unknown as Config | null;
  const d = h.depois as unknown as Config | null;
  if (!a || !d) return [];
  const out: string[] = [];
  const nomesA = a.areas.map((x) => x.nome);
  const nomesD = d.areas.map((x) => x.nome);
  for (const n of nomesD.filter((n) => !nomesA.includes(n))) out.push(`área nova: ${n}`);
  for (const n of nomesA.filter((n) => !nomesD.includes(n))) out.push(`área saiu: ${n}`);
  for (const x of d.areas) {
    const y = a.areas.find((z) => z.nome === x.nome);
    if (!y) continue;
    if (y.comum !== x.comum) out.push(`${x.nome}: ${x.comum ? "passou a ser dividida" : "deixou de ser dividida"}`);
    if ((y.orcamento || null) !== (x.orcamento || null))
      out.push(`${x.nome}, previsto: ${y.orcamento ? brl(y.orcamento) : "sem previsão"} → ${x.orcamento ? brl(x.orcamento) : "sem previsão"}`);
  }
  const lista = (xs: string[]) => xs.join(", ") || "nenhum";
  if (JSON.stringify(a.tipos) !== JSON.stringify(d.tipos)) out.push(`tipos: ${lista(d.tipos)}`);
  if (JSON.stringify(a.unidades) !== JSON.stringify(d.unidades)) out.push(`unidades: ${lista(d.unidades)}`);
  const pa = a.pessoas.map((p) => `${p.nome} (${p.lado ?? "sem lado"})`);
  const pd = d.pessoas.map((p) => `${p.nome} (${p.lado ?? "sem lado"})`);
  if (JSON.stringify(pa) !== JSON.stringify(pd)) out.push(`quem paga: ${lista(pd)}`);
  if (a.rateio.pai !== d.rateio.pai) out.push(`divisão: pai ${Math.round(a.rateio.pai * 100)}% → ${Math.round(d.rateio.pai * 100)}%`);
  return out;
}

const quando = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const VERBO = { criou: "Gasto novo", mudou: "Gasto mudado", apagou: "Gasto apagado", ajustes: "Ajustes mudados" } as const;

export default async function PaginaHistorico() {
  const hs = await listarHistorico();
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4 pb-8 md:p-8">
      <div>
        <h1 className="text-2xl font-bold">Histórico de alterações</h1>
        <p className="text-base text-stone-400">Tudo o que foi lançado, mudado ou apagado, do mais novo para o mais velho. Começou a contar em 05/12/2026.</p>
      </div>
      {!hs.length ? (
        <p className="text-lg text-stone-300">Nada mudou desde que o histórico começou.</p>
      ) : (
        <ul className="divide-y divide-stone-800 rounded-2xl border border-stone-800 bg-stone-900">
          {hs.map((h) => {
            const l = (h.depois ?? h.antes ?? {}) as Record<string, unknown>;
            const detalhes = h.acao === "mudou" ? mudancasGasto(h) : h.acao === "ajustes" ? mudancasAjustes(h) : [];
            return (
              <li key={h.id} className="p-4 text-base">
                <p className="flex flex-wrap justify-between gap-2">
                  <span>
                    <b>{VERBO[h.acao]}</b> <span className="text-stone-400">pelo {h.por === "chat" ? "chat" : "site"}</span>
                  </span>
                  <span className="tabular-nums text-stone-400">{quando(h.quando)}</span>
                </p>
                {h.acao !== "ajustes" && (
                  <p className={h.acao === "apagou" ? "text-stone-400 line-through" : ""}>
                    {String(l.descricao ?? "")} · {mostrar("data", l.data)} · {String(l.area ?? "")} · <span className="tabular-nums">{mostrar("valor", l.valor)}</span>
                  </p>
                )}
                {h.nota && <p className="text-stone-300">{h.nota}</p>}
                {detalhes.length > 0 && (
                  <ul className="mt-1 text-stone-300">
                    {detalhes.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
