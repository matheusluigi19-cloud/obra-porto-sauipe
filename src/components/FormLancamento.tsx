"use client";
import { useState } from "react";
import type { Config, Lancamento } from "@/lib/obra";

export type Rascunho = Omit<Lancamento, "id" | "criado_em" | "origem"> & { id?: number };

const campo = "mt-1 w-full rounded-xl border border-stone-700 bg-stone-900 p-3 text-lg";

export default function FormLancamento({
  inicial,
  onSalvar,
  onCancelar,
  textoSalvar = "Salvar",
  cfg,
}: {
  cfg: Config;
  inicial: Rascunho;
  onSalvar: (l: Rascunho) => Promise<void> | void;
  onCancelar?: () => void;
  textoSalvar?: string;
}) {
  const [l, setL] = useState<Rascunho>(inicial);
  const [salvando, setSalvando] = useState(false);
  const set = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => setL((x) => ({ ...x, [k]: v }));
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));
  const fmt = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));

  return (
    <form
      className="grid grid-cols-2 gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
          await onSalvar(l);
        } finally {
          setSalvando(false);
        }
      }}
    >
      <label className="col-span-2">
        Descrição
        <input className={campo} value={l.descricao} onChange={(e) => set("descricao", e.target.value)} required />
      </label>
      <label className="col-span-2">
        Valor total (R$)
        <input className={campo} inputMode="decimal" defaultValue={fmt(l.valor)} onChange={(e) => set("valor", num(e.target.value))} />
      </label>
      <label>
        Data
        <input type="date" className={campo} value={l.data} onChange={(e) => set("data", e.target.value)} required />
      </label>
      <label>
        Tipo
        <select className={campo} value={l.tipo} onChange={(e) => set("tipo", e.target.value)}>
          {[...new Set([...cfg.tipos, l.tipo])].map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <label className="col-span-2">
        Área
        <select className={campo} value={l.area} onChange={(e) => set("area", e.target.value)}>
          {[...new Set([...cfg.areas.map((a) => a.nome), l.area])].map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      <label className="col-span-2">
        Fornecedor ou profissional
        <input className={campo} value={l.fornecedor ?? ""} onChange={(e) => set("fornecedor", e.target.value)} />
      </label>
      <label>
        Quantidade
        <input className={campo} inputMode="decimal" defaultValue={fmt(l.quantidade)} onChange={(e) => set("quantidade", num(e.target.value))} />
      </label>
      <label>
        Unidade
        <input className={campo} list="unidades" value={l.unidade ?? ""} onChange={(e) => set("unidade", e.target.value)} />
        <datalist id="unidades">{cfg.unidades.map((u) => <option key={u} value={u} />)}</datalist>
      </label>
      <label className="col-span-2">
        Quem pagou
        <input className={campo} list="pessoas" value={l.pago_por ?? ""} onChange={(e) => set("pago_por", e.target.value)} />
        <datalist id="pessoas">{cfg.pessoas.map((p) => <option key={p.nome} value={p.nome} />)}</datalist>
      </label>
      <label className="col-span-2">
        Observações
        <input className={campo} value={l.obs ?? ""} onChange={(e) => set("obs", e.target.value)} />
      </label>
      <div className="col-span-2 flex gap-3">
        <button disabled={salvando} className="flex-1 rounded-xl bg-blue-700 p-4 text-lg font-semibold text-white disabled:opacity-50">
          {salvando ? "Salvando..." : textoSalvar}
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} className="rounded-xl border border-stone-700 p-4 text-lg">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
