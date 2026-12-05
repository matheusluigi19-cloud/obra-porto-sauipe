import Link from "next/link";
import { listar, lerConfig } from "@/lib/db";
import { avisos, brl, dataBR, porDia, resumo } from "@/lib/obra";
import Barras from "@/components/Barras";
import Ajuda from "@/components/Ajuda";
import EsperandoVoce from "@/components/EsperandoVoce";
import Calendario from "@/components/Calendario";
import { papelAtual } from "@/lib/sessao";

function Cartao({ titulo, ajuda, id, children, className = "" }: { titulo: string; ajuda?: React.ReactNode; id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-20 rounded-2xl border border-stone-800 bg-stone-900 p-5 ${className}`}>
      <h2 className="mb-4 flex items-center text-xl font-bold">
        {titulo}
        {ajuda && <Ajuda>{ajuda}</Ajuda>}
      </h2>
      {children}
    </section>
  );
}

const lista = (filtro: string, valor: string) => `/lancamentos?${filtro}=${encodeURIComponent(valor)}`;
const hojeBahia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia" }).format(new Date());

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
  const comPrevisto = r.porArea.filter((a) => a.orcamento);
  const previsto = comPrevisto.reduce((s, a) => s + (a.orcamento ?? 0), 0);
  const gastoNoPrevisto = comPrevisto.reduce((s, a) => s + a.valor, 0);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 p-4 pb-8 md:p-8">
      <header>
        <p className="text-lg text-stone-300">Obra Porto de Sauípe</p>
        <p className="mt-1 text-5xl font-bold tabular-nums">{brl(r.total)}</p>
        <p className="mt-1 text-lg text-stone-300">
          gastos até agora, em {r.qtd} lançamentos{ls[0] && <> · último em {dataBR(ls[0].data)}</>}
        </p>
        {previsto > 0 && (
          <div className="mt-3 max-w-md">
            <p className="text-base tabular-nums text-stone-300">
              Nas áreas com previsão: {brl(gastoNoPrevisto)} de {brl(previsto)}
            </p>
            <div className="mt-1 h-2 rounded-full bg-stone-800">
              <div
                className="h-2 rounded-full"
                style={{ width: `${Math.min(1, gastoNoPrevisto / previsto) * 100}%`, background: gastoNoPrevisto > previsto ? "var(--atencao)" : "var(--serie)" }}
              />
            </div>
          </div>
        )}
      </header>

      <EsperandoVoce avisos={avisos(ls, r, admin)} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {r.porTipo.map((t) => (
          <Link key={t.nome} href={lista("tipo", t.nome)} className="group rounded-2xl border border-stone-800 bg-stone-900 p-4 hover:bg-stone-800/60">
            <p className="flex justify-between text-base text-stone-300">
              {t.nome}
              <span aria-hidden className="text-stone-500">›</span>
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums md:text-2xl">{brl(t.valor)}</p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Cartao
          id="divisao"
          titulo="Áreas comuns (divididas)"
          ajuda={<>O que é gasto em {nomesComuns.join(", ")} é dividido entre pai e tia. O percentual e as áreas que entram mudam em Ajustes.</>}
        >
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
                  {Math.abs(a.saldo) < 0.01 ? "em dia" : a.saldo > 0 ? <b>tem {brl(a.saldo)} a receber</b> : <b className="text-[var(--espera)]">falta pagar {brl(-a.saldo)}</b>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-base text-stone-400">O acerto entre os lados aparece aqui quando for definido de qual lado é cada pagador.</p>
          )}
        </Cartao>

        {admin && (
          <Cartao titulo="Quem pagou">
            <Barras
              itens={r.porPessoa.map((p) => ({
                nome: p.nome,
                valor: p.valor,
                href: p.nome === "NÃO INFORMADO" ? "/lancamentos?pendentes=1" : lista("pessoa", p.nome),
              }))}
            />
          </Cartao>
        )}

        <Cartao titulo="Gasto por área" ajuda="Toque numa área para ver os gastos dela. Quando a área tem valor previsto (em Ajustes), a barra mostra quanto já foi usado do previsto.">
          <Barras itens={r.porArea.filter((a) => a.comum).map((a) => ({ nome: a.nome, valor: a.valor, orcamento: a.orcamento, href: lista("area", a.nome) }))} />
        </Cartao>

        <Cartao titulo="Gasto por dia" ajuda="Cada quadrado é um dia. Quanto mais forte o verde, mais se gastou naquele dia. Toque num dia para ver o que foi comprado.">
          <Calendario dias={porDia(ls)} hoje={hojeBahia()} />
        </Cartao>
      </div>

      <Cartao titulo="Kitnets e outras áreas" ajuda="Não entram na divisão entre pai e tia.">
        <p className="mb-4 text-base text-stone-300">
          Total: <b className="tabular-nums">{brl(r.totalOutras)}</b>
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {outras.map((a) => {
            const passou = !!a.orcamento && a.valor > a.orcamento;
            return (
              <Link key={a.nome} href={lista("area", a.nome)} className="flex flex-col rounded-xl bg-stone-800/60 p-4 hover:bg-stone-800">
                <p className="flex justify-between text-lg font-semibold">
                  {a.nome}
                  <span aria-hidden className="text-stone-500">›</span>
                </p>
                <p className={`text-xl font-bold tabular-nums ${a.valor ? "" : "text-stone-500"}`}>{brl(a.valor)}</p>
                {a.orcamento ? (
                  <>
                    <div className="mt-2 h-2 rounded-full bg-stone-800">
                      <div className="h-2 rounded-full" style={{ width: `${Math.min(1, a.valor / a.orcamento) * 100}%`, background: passou ? "var(--atencao)" : "var(--serie)", minWidth: a.valor ? 4 : 0 }} />
                    </div>
                    <p className="mt-1 text-sm tabular-nums text-stone-400">
                      de {brl(a.orcamento)} {passou && <span className="font-semibold text-[var(--atencao)]">· passou</span>}
                    </p>
                  </>
                ) : null}
                <p className="mt-2 text-sm text-stone-400">
                  {a.ultimo ? <>Último: {dataBR(a.ultimo.data).slice(0, 5)} · {a.ultimo.descricao}</> : "Nenhum gasto ainda"}
                </p>
              </Link>
            );
          })}
        </div>
      </Cartao>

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
        <Link href="/lancamentos" className="mt-3 inline-block text-lg font-semibold underline">
          Ver todos os {r.qtd} gastos
        </Link>
      </Cartao>

      <p className="text-center text-sm text-stone-400">
        {r.semComprovante} de {r.qtd} gastos sem foto de comprovante.
        {admin && (
          <>
            {" "}
            · <Link href="/historico" className="underline">Histórico de alterações</Link>
          </>
        )}
      </p>
    </main>
  );
}
