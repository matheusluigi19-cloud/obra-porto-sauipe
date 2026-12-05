import Link from "next/link";
import { listar } from "@/lib/db";
import { brl, dataBR, resumo, RATEIO, KITNETS } from "@/lib/obra";
import Barras from "@/components/Barras";
import { papelAtual } from "@/lib/sessao";


function Cartao({ titulo, children, className = "" }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-stone-200 bg-white p-5 ${className}`}>
      <h2 className="mb-4 text-xl font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

export const dynamic = "force-dynamic";

export default async function Painel() {
  const ls = await listar();
  const admin = (await papelAtual()) === "admin";
  const r = resumo(ls);
  const ultimos = ls.slice(0, 5);
  const kitnetsComGasto = r.porArea.filter((a) => !a.comum && a.valor > 0);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 p-4 pb-8 md:p-8">
      <header>
        <p className="text-lg text-stone-600">Obra Porto de Sauípe</p>
        <p className="mt-1 text-5xl font-bold tabular-nums">{brl(r.total)}</p>
        <p className="mt-1 text-lg text-stone-600">
          gastos até agora, em {r.qtd} lançamentos{ls[0] && <> · último em {dataBR(ls[0].data)}</>}
        </p>
      </header>

      {r.pendencias.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
          <h2 className="text-xl font-bold">Atenção: falta informação em {r.pendencias.length} gasto{r.pendencias.length > 1 ? "s" : ""}</h2>
          <ul className="mt-2 text-base">
            {r.pendencias.map((l) => (
              <li key={l.id}>
                {dataBR(l.data)} · {l.descricao} {l.fornecedor && `(${l.fornecedor})`}: {l.valor == null ? "sem valor" : "sem quem pagou"}
              </li>
            ))}
          </ul>
          {admin && (
            <Link href="/lancamentos?pendentes=1" className="mt-3 inline-block text-lg font-semibold text-blue-800 underline">
              Corrigir
            </Link>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {r.porTipo.map((t) => (
          <div key={t.nome} className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-base text-stone-600">{t.nome}</p>
            <p className="mt-1 text-xl font-bold tabular-nums md:text-2xl">{brl(t.valor)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Cartao titulo="Áreas comuns (divididas)">
          <p className="text-base text-stone-600">Preparação do terreno, quiosque e piscina</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{brl(r.totalComum)}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-base text-stone-600">Parte do pai ({RATEIO.pai * 100}%)</p>
              <p className="text-xl font-bold tabular-nums">{brl(r.totalComum * RATEIO.pai)}</p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-base text-stone-600">Parte da tia ({RATEIO.tia * 100}%)</p>
              <p className="text-xl font-bold tabular-nums">{brl(r.totalComum * RATEIO.tia)}</p>
            </div>
          </div>
          {r.acerto ? (
            <ul className="mt-4 flex flex-col gap-2 text-base">
              {r.acerto.map((a) => (
                <li key={a.lado}>
                  Lado {a.lado === "pai" ? "do pai" : "da tia"} já pagou <b>{brl(a.pagou)}</b> de {brl(a.deve)}:{" "}
                  {Math.abs(a.saldo) < 0.01 ? "em dia" : a.saldo > 0 ? <b className="text-green-800">tem {brl(a.saldo)} a receber</b> : <b className="text-red-800">falta pagar {brl(-a.saldo)}</b>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-base text-stone-500">O acerto entre os lados aparece aqui quando for definido de qual lado é cada pagador.</p>
          )}
        </Cartao>

        <Cartao titulo="Quem pagou">
          <Barras itens={r.porPessoa.map((p) => ({ nome: p.nome, valor: p.valor }))} />
        </Cartao>

        <Cartao titulo="Gasto por área">
          <Barras itens={r.porArea.filter((a) => a.comum).map((a) => ({ nome: a.nome, valor: a.valor }))} />
        </Cartao>

        <Cartao titulo="Kitnets">
          <p className="mb-3 text-base text-stone-600">Não entram na divisão das áreas comuns. Total: <b>{brl(r.totalKitnets)}</b></p>
          {kitnetsComGasto.length ? (
            <Barras itens={KITNETS.map((k) => ({ nome: k, valor: r.porArea.find((a) => a.nome === k)?.valor ?? 0 }))} />
          ) : (
            <p className="text-base text-stone-500">Nenhum gasto lançado nas kitnets ainda.</p>
          )}
        </Cartao>
      </div>

      <Cartao titulo="Últimos gastos">
        <ul className="divide-y divide-stone-100">
          {ultimos.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-3 text-base">
              <span>
                <b>{l.descricao}</b>
                <br />
                <span className="text-stone-600">
                  {dataBR(l.data)} · {l.area} · {l.pago_por ?? "?"}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{brl(l.valor)}</span>
            </li>
          ))}
        </ul>
        <Link href="/lancamentos" className="mt-3 inline-block text-lg font-semibold text-blue-800 underline">
          Ver todos os {r.qtd} gastos
        </Link>
      </Cartao>

      <p className="text-center text-sm text-stone-500">{r.semComprovante} de {r.qtd} gastos sem foto de comprovante.</p>
    </main>
  );
}
