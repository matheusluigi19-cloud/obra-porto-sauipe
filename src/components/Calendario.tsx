"use client";
import { useState } from "react";
import { brl } from "@/lib/obra";

type Dia = { total: number; itens: { descricao: string; area: string; valor: number }[] };
const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const DIA_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const mesDe = (iso: string) => iso.slice(0, 7);
const nomeMes = (ym: string) => `${NOMES_MES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
const curtoMes = (ym: string) => `${NOMES_MES[Number(ym.slice(5, 7)) - 1].slice(0, 3)}/${ym.slice(2, 4)}`;
function somaMes(ym: string, n: number) {
  const [a, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

// Calendário do mês como a tela Ganhos do Gerente: cada dia pinta mais forte quanto mais gastou.
export default function Calendario({ dias, hoje }: { dias: Record<string, Dia>; hoje: string }) {
  const datas = Object.keys(dias).sort();
  const primeiro = datas.length ? mesDe(datas[0]) : mesDe(hoje);
  const ultimo = mesDe(hoje) > (datas.length ? mesDe(datas[datas.length - 1]) : "") ? mesDe(hoje) : mesDe(datas[datas.length - 1]);
  const inicial = datas.length ? mesDe(datas[datas.length - 1]) : mesDe(hoje);
  const [mes, setMes] = useState(inicial);
  const [escolhido, setEscolhido] = useState<string | null>(datas.length ? datas[datas.length - 1] : null);

  const doMes = datas.filter((d) => mesDe(d) === mes);
  const totalMes = doMes.reduce((s, d) => s + dias[d].total, 0);
  const maior = doMes.reduce<string | null>((m, d) => (!m || dias[d].total > dias[m].total ? d : m), null);
  const maxMes = maior ? dias[maior].total : 0;

  // tons do calendário: 4 degraus pelo tamanho do gasto em relação ao maior dia do mês
  const tom = (v: number) => (v <= 0 ? null : v >= maxMes * 0.75 ? 4 : v >= maxMes * 0.4 ? 3 : v >= maxMes * 0.15 ? 2 : 1);

  const [a, m] = mes.split("-").map(Number);
  const vazios = new Date(Date.UTC(a, m - 1, 1)).getUTCDay();
  const nDias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const casas = [...Array(vazios).fill(null), ...Array.from({ length: nDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`)];

  const meses: string[] = [];
  for (let x = primeiro; x <= ultimo; x = somaMes(x, 1)) meses.push(x);
  const totalPorMes = meses.map((x) => ({ mes: x, total: datas.filter((d) => mesDe(d) === x).reduce((s, d) => s + dias[d].total, 0) }));
  const maxPorMes = Math.max(1, ...totalPorMes.map((t) => t.total));

  const dia = escolhido && mesDe(escolhido) === mes ? escolhido : null;
  const ir = (n: number) => {
    setMes(somaMes(mes, n));
    setEscolhido(null);
  };
  const dataLonga = (iso: string) => `${DIA_SEMANA[new Date(iso + "T12:00:00Z").getUTCDay()]}, ${Number(iso.slice(8))} de ${NOMES_MES[Number(iso.slice(5, 7)) - 1]}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => ir(-1)} disabled={mes <= primeiro} aria-label="Mês anterior" className="rounded-full bg-stone-800 px-4 py-2 text-lg disabled:opacity-30">‹</button>
        <p className="text-lg font-semibold">{maiuscula(nomeMes(mes))}</p>
        <button onClick={() => ir(1)} disabled={mes >= ultimo} aria-label="Próximo mês" className="rounded-full bg-stone-800 px-4 py-2 text-lg disabled:opacity-30">›</button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <p className="text-sm text-stone-400">Gasto no mês</p>
          <p className="text-xl font-bold tabular-nums">{brl(totalMes)}</p>
        </div>
        <div>
          <p className="text-sm text-stone-400">Dias com gasto</p>
          <p className="text-xl font-bold tabular-nums">{doMes.length} {doMes.length === 1 ? "dia" : "dias"}</p>
        </div>
        <div>
          <p className="text-sm text-stone-400">Dia mais caro</p>
          <p className="text-xl font-bold tabular-nums">{maior ? `${maior.slice(8)}/${maior.slice(5, 7)}` : "—"}</p>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm text-stone-400">
          {SEMANA.map((s, i) => <span key={i}>{s}</span>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {casas.map((iso, i) => {
            if (!iso) return <span key={`v${i}`} />;
            const v = dias[iso]?.total ?? 0;
            const t = tom(v);
            const sel = iso === dia;
            return (
              <button
                key={iso}
                onClick={() => setEscolhido(iso)}
                title={`${dataLonga(iso)}: ${v ? brl(v) : "sem gasto"}`}
                className={`flex aspect-square flex-col items-start justify-between rounded-lg p-1 text-left text-xs tabular-nums md:p-2 md:text-sm ${sel ? "ring-2 ring-white" : ""} ${iso === hoje ? "underline" : ""}`}
                style={{ background: t ? `var(--cal-${t})` : "#292524", color: t && t >= 4 ? "#000" : undefined }}
              >
                <span>{Number(iso.slice(8))}</span>
                {v > 0 && <span className="hidden whitespace-nowrap font-semibold md:block">{v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k` : Math.round(v)}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 text-sm text-stone-400">
          menos
          {[0, 1, 2, 3, 4].map((t) => (
            <span key={t} className="h-3 w-3 rounded-sm" style={{ background: t ? `var(--cal-${t})` : "#292524" }} />
          ))}
          mais
        </div>
      </div>

      {dia && (
        <div className="rounded-xl bg-stone-800/60 p-4">
          <p className="text-base font-semibold">{maiuscula(dataLonga(dia))}</p>
          <p className="text-2xl font-bold tabular-nums">{brl(dias[dia]?.total ?? 0)}</p>
          {dias[dia] ? (
            <ul className="mt-2 flex flex-col gap-1 text-base">
              {dias[dia].itens.map((it, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>
                    {it.descricao} <span className="text-stone-400">· {it.area}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{brl(it.valor)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base text-stone-400">Nenhum gasto neste dia.</p>
          )}
        </div>
      )}

      {meses.length > 1 && (
        <div>
          <p className="mb-2 text-base font-semibold">Por mês</p>
          <ul className="flex flex-col gap-1">
            {totalPorMes.map((t) => (
              <li key={t.mes}>
                <button onClick={() => { setMes(t.mes); setEscolhido(null); }} className={`w-full rounded-xl px-2 py-2 text-left ${t.mes === mes ? "ring-1 ring-stone-600" : "hover:bg-stone-800/60"}`} title={`${nomeMes(t.mes)}: ${brl(t.total)}`}>
                  <div className="flex justify-between text-base">
                    <span>{curtoMes(t.mes)}</span>
                    <span className="font-semibold tabular-nums">{brl(t.total)}</span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded-full bg-stone-800">
                    <div className="h-2 rounded-full" style={{ width: `${(t.total / maxPorMes) * 100}%`, background: "var(--serie)", minWidth: t.total > 0 ? 4 : 0 }} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
