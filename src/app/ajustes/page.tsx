"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Config, Lado } from "@/lib/obra";

type Item = { nome: string; orig?: string };
type Area = Item & { comum: boolean; orcamento?: number | null };
type Pessoa = Item & { lado: Lado };
type Uso = { campo: string; nome: string; n: number };

const campo = "min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-900 p-3 text-lg";
const botao = "shrink-0 rounded-xl border border-stone-700 px-3 py-3 text-base";

function Secao({ titulo, ajuda, children }: { titulo: string; ajuda?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-5">
      <h2 className="text-xl font-bold">{titulo}</h2>
      {ajuda && <p className="mt-1 text-base text-stone-400">{ajuda}</p>}
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </section>
  );
}

export default function Ajustes() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [tipos, setTipos] = useState<Item[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [unidades, setUnidades] = useState<string[]>([]);
  const [novaUnidade, setNovaUnidade] = useState("");
  const [pai, setPai] = useState(50);
  const [uso, setUso] = useState<Uso[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    const d: { cfg: Config; uso: Uso[] } = await fetch("/api/config").then((r) => r.json());
    setAreas(d.cfg.areas.map((a) => ({ ...a, orig: a.nome })));
    setTipos(d.cfg.tipos.map((t) => ({ nome: t, orig: t })));
    setPessoas(d.cfg.pessoas.map((p) => ({ ...p, orig: p.nome })));
    setUnidades(d.cfg.unidades);
    setPai(Math.round(d.cfg.rateio.pai * 100));
    setUso(d.uso);
    setCarregado(true);
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carrega os ajustes ao abrir
    carregar();
  }, []);

  const usado = (c: string, nome?: string) => (nome ? uso.find((u) => u.campo === c && u.nome === nome)?.n ?? 0 : 0);

  async function salvar() {
    setSalvando(true);
    setMsg(null);
    const renomear = [
      ...areas.filter((a) => a.orig && a.orig !== a.nome.trim()).map((a) => ({ campo: "area", de: a.orig, para: a.nome.trim() })),
      ...tipos.filter((t) => t.orig && t.orig !== t.nome.trim()).map((t) => ({ campo: "tipo", de: t.orig, para: t.nome.trim() })),
      ...pessoas.filter((p) => p.orig && p.orig !== p.nome.trim().toUpperCase()).map((p) => ({ campo: "pago_por", de: p.orig, para: p.nome.trim().toUpperCase() })),
    ];
    const cfg: Config = {
      areas: areas.filter((a) => a.nome.trim()).map((a) => ({ nome: a.nome.trim(), comum: a.comum, orcamento: a.orcamento ?? null })),
      tipos: tipos.map((t) => t.nome.trim()).filter(Boolean),
      unidades,
      pessoas: pessoas.filter((p) => p.nome.trim()).map((p) => ({ nome: p.nome.trim().toUpperCase(), lado: p.lado })),
      rateio: { pai: pai / 100, tia: (100 - pai) / 100 },
    };
    const r = await fetch("/api/config", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ cfg, renomear }) });
    const d = await r.json();
    setSalvando(false);
    if (!r.ok) return setMsg({ ok: false, texto: d.erro ?? "Não consegui salvar." });
    setMsg({ ok: true, texto: `Ajustes salvos às ${new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Bahia", hour: "2-digit", minute: "2-digit" })}.` });
    carregar();
  }

  if (!carregado) return <main className="p-6 text-lg">Carregando...</main>;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 p-4 pb-8 md:p-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Ajustes</h1>
        <Link href="/historico" className="text-base underline">Histórico de alterações</Link>
      </div>

      <Secao titulo="Áreas" ajuda="Marque as que são divididas entre pai e tia. Renomear aqui também muda os gastos já lançados. O valor previsto é opcional: com ele, o painel mostra quanto já foi usado e avisa quando passar.">
        {areas.map((a, i) => (
          <div key={i} className="flex flex-col gap-2 border-b border-stone-800 pb-3">
            <div className="flex gap-2">
              <input className={campo} value={a.nome} onChange={(e) => setAreas(areas.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
              <button
                className={`${botao} text-[var(--atencao)] disabled:opacity-30`}
                disabled={usado("area", a.orig) > 0}
                title={usado("area", a.orig) ? "Tem gastos lançados, não dá para apagar" : "Apagar"}
                onClick={() => setAreas(areas.filter((_, j) => j !== i))}
              >
                Apagar
              </button>
            </div>
            <label className="flex items-center gap-3 text-base">
              <input type="checkbox" className="h-5 w-5" checked={a.comum} onChange={(e) => setAreas(areas.map((x, j) => (j === i ? { ...x, comum: e.target.checked } : x)))} />
              Dividida entre pai e tia
              <span className="ml-auto text-stone-400">{usado("area", a.orig)} gastos</span>
            </label>
            <label className="flex items-center gap-3 text-base">
              <span className="shrink-0">Previsto R$</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                placeholder="sem previsão"
                className="w-40 rounded-xl border border-stone-700 bg-stone-900 p-2 text-base tabular-nums"
                value={a.orcamento ?? ""}
                onChange={(e) => setAreas(areas.map((x, j) => (j === i ? { ...x, orcamento: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) } : x)))}
              />
            </label>
          </div>
        ))}
        <button className={botao} onClick={() => setAreas([...areas, { nome: "", comum: false }])}>+ Nova área</button>
      </Secao>

      <Secao titulo="Tipos de gasto" ajuda="O número ao lado é quantos gastos usam aquele tipo. Só dá para apagar os que estão sem uso.">
        {tipos.map((t, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className={campo} value={t.nome} onChange={(e) => setTipos(tipos.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
            <span className="shrink-0 text-sm text-stone-400">{usado("tipo", t.orig)}</span>
            <button className={`${botao} text-[var(--atencao)] disabled:opacity-30`} disabled={usado("tipo", t.orig) > 0} onClick={() => setTipos(tipos.filter((_, j) => j !== i))}>
              Apagar
            </button>
          </div>
        ))}
        <button className={botao} onClick={() => setTipos([...tipos, { nome: "" }])}>+ Novo tipo</button>
      </Secao>

      <Secao titulo="Quem paga" ajuda="Diga de qual lado é cada pessoa para o painel mostrar o acerto entre pai e tia.">
        {pessoas.map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className={campo} value={p.nome} onChange={(e) => setPessoas(pessoas.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} />
            <select
              className="shrink-0 rounded-xl border border-stone-700 bg-stone-900 p-3 text-base"
              value={p.lado ?? ""}
              onChange={(e) => setPessoas(pessoas.map((x, j) => (j === i ? { ...x, lado: (e.target.value || null) as Lado } : x)))}
            >
              <option value="">Lado?</option>
              <option value="pai">Pai</option>
              <option value="tia">Tia</option>
            </select>
            <button className={`${botao} text-[var(--atencao)]`} onClick={() => setPessoas(pessoas.filter((_, j) => j !== i))}>
              Tirar
            </button>
          </div>
        ))}
        <button className={botao} onClick={() => setPessoas([...pessoas, { nome: "", lado: null }])}>+ Nova pessoa</button>
      </Secao>

      <Secao titulo="Divisão das áreas comuns">
        <label className="flex items-center gap-3 text-lg">
          Pai
          <input type="number" min={0} max={100} className="w-24 rounded-xl border border-stone-700 bg-stone-900 p-3 text-lg" value={pai} onChange={(e) => setPai(Math.max(0, Math.min(100, Number(e.target.value))))} />
          % · Tia <b>{100 - pai}%</b>
        </label>
      </Secao>

      <Secao titulo="Unidades">
        <div className="flex flex-wrap gap-2">
          {unidades.map((u) => (
            <button key={u} className="rounded-full border border-stone-700 px-3 py-1 text-base" onClick={() => setUnidades(unidades.filter((x) => x !== u))} title="Tocar para tirar">
              {u} ×
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input className={campo} placeholder="Nova unidade, ex.: BALDE" value={novaUnidade} onChange={(e) => setNovaUnidade(e.target.value)} />
          <button
            className={botao}
            onClick={() => {
              const u = novaUnidade.trim().toUpperCase();
              if (u && !unidades.includes(u)) setUnidades([...unidades, u]);
              setNovaUnidade("");
            }}
          >
            Adicionar
          </button>
        </div>
      </Secao>

      {msg && <p className={`text-lg ${msg.ok ? "" : "text-[var(--atencao)]"}`}>{msg.texto}</p>}
      <button onClick={salvar} disabled={salvando} className="sticky bottom-20 rounded-full bg-white p-4 text-xl font-semibold text-black disabled:opacity-50 md:bottom-4">
        {salvando ? "Salvando..." : "Salvar ajustes"}
      </button>
    </main>
  );
}
