import Link from "next/link";
import { listar, lerConfig } from "@/lib/db";
import { brl, dataBR, resumo } from "@/lib/obra";
import Barras from "@/components/Barras";
import { papelAtual } from "@/lib/sessao";


function Cartao({ titulo, children, className = "" }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-stone-700 bg-stone-900 p-5 ${className}`}>
      <h2 className="mb-4 text-xl font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

export const dynamic = "force-dynamic";

export default async function Painel() {
  const ls = await listar();
  const admin = (await papelAtual()) === "admin";
  const cfg = await lerConfig();
  const r = resumo(ls, cfg);
  const RATEIO = cfg.rateio;
  const nomesComuns = r.porArea.filter((a) => a.comum).map((a) => a.nome.toLowerCase());
  const ultimos = ls.slice(0, 5);
  const outras = r.porArea.filter((a) => !a.comum);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 p-4 pb-8 md:p-8">
      <header>
        <p className="text-lg text-stone-300">Obra Porto de Sauípe</p>
        <p className="mt-1 text-5xl font-bold tabular-nums">{brl(r.total)}</p>
        <p className="mt-1 text-lg text-stone-300">
          gastos até agora, em {r.qtd} lançamentos{ls[0] && <> · último em {dataBR(ls[0].data)}</>}
        </p>
      </header>

      {r.pendencias.length > 0 && (
        <section className="rounded-2xl border border-amber-700 bg-amber-950 p-5">
          <h2 className="text-xl font-bold">Atenção: falta informação em {r.pendencias.length} gasto{r.pendencias.length > 1 ? "s" : ""}</h2>
          <ul className="mt-2 text-base">
            {r.pendencias.map((l) => (
              <li key={l.id}>
                {dataBR(l.data)} · {l.descricao} {l.fornecedor && `(${l.fornecedor})`}: {l.valor == null ? "sem valor" : admin ? "sem quem pagou" : "falta informação"}
              </li>
            ))}
          </ul>
          {admin && (
            <Link href="/lancamentos?pendentes=1" className="mt-3 inline-block text-lg font-semibold text-blue-300 underline">
              Corrigir
            </Link>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {r.porTipo.map((t) => (
          <div key={t.nome} className="rounded-2xl border border-stone-700 bg-stone-900 p-4">
            <p className="text-base text-stone-300">{t.nome}</p>
            <p className="mt-1 text-xl font-bold tabular-nums md:text-2xl">{brl(t.valor)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Cartao titulo="Áreas comuns (divididas)">
          <p className="text-base text-stone-300">{nomesComuns.join(", ").replace(/^./, (c) => c.toUpperCase())}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{brl(r.totalComum)}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-stone-800 p-3">
              <p className="text-base text-stone-300">Parte do pai ({Math.round(RATEIO.pai * 100)}%)</p>
              <p className="text-xl font-bold tabular-nums">{brl(r.totalComum * RATEIO.pai)}</p>
            </div>
            <div className="rounded-xl bg-stone-800 p-3">
              <p className="text-base text-stone-300">Parte da tia ({Math.round(RATEIO.tia * 100)}%)</p>
              <p className="text-xl font-bold tabular-nums">{brl(r.totalComum * RATEIO.tia)}</p>
            </div>
          </div>
          {!admin ? null : r.acerto ? (
            <ul className="mt-4 flex flex-col gap-2 text-base">
              {r.acerto.map((a) => (
                <li key={a.lado}>
                  Lado {a.lado === "pai" ? "do pai" : "da tia"} já pagou <b>{brl(a.pagou)}</b> de {brl(a.deve)}:{" "}
                  {Math.abs(a.saldo) < 0.01 ? "em dia" : a.saldo > 0 ? <b className="text-green-400">tem {brl(a.saldo)} a receber</b> : <b className="text-red-400">falta pagar {brl(-a.saldo)}</b>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-base text-stone-400">O acerto entre os lados aparece aqui quando for definido de qual lado é cada pagador.</p>
          )}
        </Cartao>

        {admin && (
          <Cartao titulo="Quem pagou">
            <Barras itens={r.porPessoa.map((p) => ({ nome: p.nome, valor: p.valor }))} />
          </Cartao>
        )}

        <Cartao titulo="Gasto por área">
          <Barras itens={r.porArea.filter((a) => a.comum).map((a) => ({ nome: a.nome, valor: a.valor }))} />
        </Cartao>

        <Cartao titulo="Kitnets e outras áreas">
          <p className="mb-3 text-base text-stone-300">Não entram na divisão entre pai e tia. Total: <b>{brl(r.totalOutras)}</b></p>
          {outras.some((a) => a.valor > 0) ? (
            <Barras itens={outras.map((a) => ({ nome: a.nome, valor: a.valor }))} />
          ) : (
            <p className="text-base text-stone-400">Nenhum gasto lançado nessas áreas ainda.</p>
          )}
        </Cartao>
      </div>

      <Cartao titulo="Últimos gastos">
        <ul className="divide-y divide-stone-800">
          {ultimos.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-3 text-base">
              <span>
                <b>{l.descricao}</b>
                <br />
                <span className="text-stone-300">
                  {dataBR(l.data)} · {l.area}
                  {admin && <> · {l.pago_por ?? "?"}</>}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{brl(l.valor)}</span>
            </li>
          ))}
        </ul>
        <Link href="/lancamentos" className="mt-3 inline-block text-lg font-semibold text-blue-300 underline">
          Ver todos os {r.qtd} gastos
        </Link>
      </Cartao>

      <p className="text-center text-sm text-stone-400">{r.semComprovante} de {r.qtd} gastos sem foto de comprovante.</p>
    </main>
  );
}
