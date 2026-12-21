"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CONFIG_PADRAO, brl, dataBR, ehPdf, type Config, type Lancamento } from "@/lib/obra";
import FormLancamento, { type Rascunho } from "@/components/FormLancamento";

const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const vazio = (cfg: Config): Rascunho => ({ data: hoje(), tipo: cfg.tipos[0] ?? "", descricao: "", area: cfg.areas[0]?.nome ?? "", fornecedor: null, quantidade: null, unidade: "UNI", valor: null, pago_por: null, comprovante_url: null, obs: null });

export default function Lista({ podeEditar }: { podeEditar: boolean }) {
  const sp = useSearchParams();
  const [ls, setLs] = useState<Lancamento[] | null>(null);
  const [area, setArea] = useState(sp.get("area") ?? "");
  const [tipo, setTipo] = useState(sp.get("tipo") ?? "");
  const [pessoa, setPessoa] = useState(sp.get("pessoa") ?? "");
  const [semFoto, setSemFoto] = useState(sp.get("semfoto") === "1");
  const [busca, setBusca] = useState("");
  const [pendentes, setPendentes] = useState(sp.get("pendentes") === "1");
  const [editando, setEditando] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");
  const agora = () => new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Bahia", hour: "2-digit", minute: "2-digit" });

  const [cfg, setCfg] = useState<Config>(CONFIG_PADRAO);
  const carregar = () => fetch("/api/lancamentos").then((r) => r.json()).then(setLs);
  useEffect(() => {
    carregar();
    fetch("/api/config").then((r) => r.json()).then((d) => setCfg(d.cfg));
  }, []);

  const pessoas = useMemo(() => Array.from(new Set((ls ?? []).map((l) => l.pago_por ?? ""))).filter(Boolean), [ls]);
  const filtrados = (ls ?? []).filter(
    (l) =>
      (!area || l.area === area) &&
      (!tipo || l.tipo === tipo) &&
      (!semFoto || !l.comprovante_url) &&
      (!pessoa || l.pago_por === pessoa) &&
      (!pendentes || l.valor == null || (podeEditar && !l.pago_por)) &&
      (!busca || `${l.descricao} ${l.fornecedor ?? ""}`.toLowerCase().includes(busca.toLowerCase())),
  );
  const soma = filtrados.reduce((s, l) => s + (l.valor ?? 0), 0);

  async function salvar(l: Rascunho) {
    setErro("");
    const { id, ...dados } = l;
    const r = await fetch(id ? `/api/lancamentos?id=${id}` : "/api/lancamentos", {
      method: id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(dados),
    });
    if (!r.ok) return setErro((await r.json().catch(() => ({}))).erro ?? "Não consegui salvar. Confira os campos.");
    setEditando(null);
    setFeito(`${id ? "Gasto mudado" : "Gasto novo salvo"} às ${agora()}: ${l.descricao.toUpperCase()}, ${brl(l.valor)}.`);
    carregar();
  }

  async function excluir(id: number) {
    if (!window.confirm("Apagar este gasto?")) return;
    await fetch(`/api/lancamentos?id=${id}`, { method: "DELETE" });
    setFeito(`Gasto apagado às ${agora()}: ${editando?.descricao ?? ""}.`);
    setEditando(null);
    carregar();
  }

  const sel = "rounded-xl border border-stone-800 bg-stone-900 p-3 text-base";

  if (editando)
    return (
      <main className="mx-auto max-w-xl p-4 md:p-8">
        <h1 className="mb-4 text-2xl font-bold">{editando.id ? "Editar gasto" : "Novo gasto"}</h1>
        {erro && <p className="mb-3 text-lg text-[var(--atencao)]">{erro}</p>}
        <FormLancamento cfg={cfg} inicial={editando} onSalvar={salvar} onCancelar={() => setEditando(null)} />
        {editando.comprovante_url && (
          <a href={editando.comprovante_url} target="_blank" className="mt-4 block">
            {ehPdf(editando.comprovante_url) ? (
              <span className="block rounded-xl border border-stone-700 p-4 text-lg underline">Abrir comprovante em PDF</span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={editando.comprovante_url} alt="Comprovante" className="max-h-80 rounded-xl border" />
            )}
          </a>
        )}
        {editando.id && (
          <button onClick={() => excluir(editando.id!)} className="mt-6 w-full rounded-xl border border-stone-700 p-4 text-lg text-[var(--atencao)]">
            Apagar este gasto
          </button>
        )}
      </main>
    );

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 pb-8 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gastos</h1>
        {podeEditar && <button onClick={() => setEditando(vazio(cfg))} className="rounded-full bg-white px-5 py-3 text-base font-semibold text-black">
          + Novo gasto
        </button>}
      </div>
      <div className="flex flex-wrap gap-2">
        <input placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} className={`${sel} min-w-0 flex-1`} />
        <select value={area} onChange={(e) => setArea(e.target.value)} className={sel}>
          <option value="">Todas as áreas</option>
          {cfg.areas.map((a) => <option key={a.nome}>{a.nome}</option>)}
        </select>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={sel}>
          <option value="">Todos os tipos</option>
          {cfg.tipos.map((t) => <option key={t}>{t}</option>)}
        </select>
        {podeEditar && (
          <select value={pessoa} onChange={(e) => setPessoa(e.target.value)} className={sel}>
            <option value="">Todos que pagaram</option>
            {pessoas.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <label className={`${sel} flex items-center gap-2`}>
          <input type="checkbox" checked={pendentes} onChange={(e) => setPendentes(e.target.checked)} /> Só com falta de informação
        </label>
        <label className={`${sel} flex items-center gap-2`}>
          <input type="checkbox" checked={semFoto} onChange={(e) => setSemFoto(e.target.checked)} /> Só sem comprovante
        </label>
      </div>
      {feito && (
        <p className="flex items-center justify-between gap-3 rounded-2xl bg-stone-800 p-4 text-base">
          {feito}
          <button onClick={() => setFeito("")} aria-label="Fechar" className="text-xl text-stone-400">×</button>
        </p>
      )}
      {!ls ? (
        <p className="text-lg">Carregando...</p>
      ) : (
        <>
          <p className="text-lg">
            {filtrados.length} gastos · <b>{brl(soma)}</b>
          </p>
          <ul className="divide-y divide-stone-800 rounded-2xl border border-stone-800 bg-stone-900">
            {filtrados.map((l) => (
              <li key={l.id}>
                <button onClick={() => (podeEditar ? setEditando(l) : l.comprovante_url && window.open(l.comprovante_url))} className="flex w-full justify-between gap-3 p-4 text-left text-base">
                  <span>
                    <b>{l.descricao}</b>
                    {l.quantidade != null && <span className="text-stone-300"> · {String(l.quantidade).replace(".", ",")} {l.unidade}</span>}
                    <br />
                    <span className="text-stone-300">
                      {dataBR(l.data)} · {l.area} · {l.fornecedor ?? "sem fornecedor"}
                      {podeEditar && ` · pago por ${l.pago_por ?? "?"}`}
                      {l.comprovante_url && " · tem comprovante"}
                    </span>
                  </span>
                  <span className={`shrink-0 font-semibold tabular-nums ${l.valor == null ? "text-[var(--espera)]" : ""}`}>{brl(l.valor)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
