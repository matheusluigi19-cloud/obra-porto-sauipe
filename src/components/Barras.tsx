import Link from "next/link";
import { brl } from "@/lib/obra";

type Item = { nome: string; valor: number; nota?: string; href?: string; orcamento?: number | null };

// Barras horizontais de uma série só. Nome e valor sempre escritos ao lado.
// Item com orçamento vira barra de andamento própria: "R$ X de R$ Y previsto".
export default function Barras({ itens }: { itens: Item[] }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="flex flex-col gap-1">
      {itens.map((i) => {
        const prev = i.orcamento ?? 0;
        const passou = prev > 0 && i.valor > prev;
        const largura = prev > 0 ? Math.min(1, i.valor / prev) : i.valor / max;
        const conteudo = (
          <>
            <div className="flex justify-between gap-3 text-base">
              <span>
                {i.nome}
                {i.nota && <span className="ml-2 text-sm text-stone-400">{i.nota}</span>}
              </span>
              <span className="flex items-center gap-2 font-semibold tabular-nums">
                {brl(i.valor)}
                {i.href && <span aria-hidden className="text-stone-500">›</span>}
              </span>
            </div>
            <div className="mt-1 h-3 w-full rounded-full bg-stone-800">
              <div
                className="h-3 rounded-full"
                style={{ width: `${largura * 100}%`, background: passou ? "var(--atencao)" : "var(--serie)", minWidth: i.valor > 0 ? 4 : 0 }}
              />
            </div>
            {prev > 0 && (
              <p className="mt-1 text-sm tabular-nums text-stone-400">
                {brl(i.valor)} de {brl(prev)} previsto ·{" "}
                {passou ? <span className="font-semibold text-[var(--atencao)]">passou {brl(i.valor - prev)}</span> : <>faltam {brl(prev - i.valor)}</>}
              </p>
            )}
          </>
        );
        return (
          <li key={i.nome} title={`${i.nome}: ${brl(i.valor)}${prev ? ` de ${brl(prev)} previsto` : ""}`}>
            {i.href ? (
              <Link href={i.href} className="-mx-2 block rounded-xl px-2 py-2 hover:bg-stone-800/60">
                {conteudo}
              </Link>
            ) : (
              <div className="py-2">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
