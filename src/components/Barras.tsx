import { brl } from "@/lib/obra";

// Barras horizontais de uma série só. Nome e valor sempre escritos ao lado.
export default function Barras({ itens }: { itens: { nome: string; valor: number; nota?: string }[] }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="flex flex-col gap-3">
      {itens.map((i) => (
        <li key={i.nome} title={`${i.nome}: ${brl(i.valor)}`}>
          <div className="flex justify-between gap-3 text-base">
            <span>
              {i.nome}
              {i.nota && <span className="ml-2 text-sm text-stone-500">{i.nota}</span>}
            </span>
            <span className="font-semibold tabular-nums">{brl(i.valor)}</span>
          </div>
          <div className="mt-1 h-3 w-full rounded-r bg-stone-100">
            <div className="h-3 rounded-r-[4px]" style={{ width: `${(i.valor / max) * 100}%`, background: "var(--serie)", minWidth: i.valor > 0 ? 2 : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
