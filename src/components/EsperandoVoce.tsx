"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Aviso } from "@/lib/obra";

const GUARDA = "obra_avisos_dispensados";

// Lista "Esperando você": uma linha por pendência, com um botão e um X para dispensar.
// O que foi dispensado fica guardado neste aparelho; se a situação mudar, o aviso volta.
export default function EsperandoVoce({ avisos }: { avisos: Aviso[] }) {
  const [fora, setFora] = useState<string[] | null>(null);

  useEffect(() => {
    let salvo: string[] = [];
    try {
      salvo = JSON.parse(localStorage.getItem(GUARDA) ?? "[]");
    } catch {}
    // guarda só as chaves que ainda existem, para a lista não crescer para sempre
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o que foi dispensado neste aparelho
    setFora(salvo.filter((c) => avisos.some((a) => a.chave === c)));
  }, [avisos]);

  function guardar(xs: string[]) {
    setFora(xs);
    localStorage.setItem(GUARDA, JSON.stringify(xs));
  }

  if (!avisos.length) return null;
  const visiveis = avisos.filter((a) => !fora?.includes(a.chave));
  const escondidos = avisos.length - visiveis.length;

  return (
    <section aria-label="Esperando você" className="flex flex-col gap-2">
      {visiveis.map((a) => (
        <div key={a.chave} className="flex items-start gap-3 rounded-2xl md:items-center border border-stone-800 bg-stone-900 p-4">
          <span
            aria-hidden
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-base font-bold text-black"
            style={{ background: a.nivel === "atencao" ? "var(--atencao)" : "var(--espera)" }}
          >
            !
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold">{a.titulo}</p>
            <p className="text-base text-stone-300">{a.frase}</p>
            <Link href={a.href} className="mt-2 inline-block rounded-full bg-stone-800 px-4 py-2 text-base font-semibold md:hidden">
              {a.botao}
            </Link>
          </div>
          <Link href={a.href} className="hidden shrink-0 rounded-full bg-stone-800 px-4 py-2 text-base font-semibold md:block">
            {a.botao}
          </Link>
          <button
            onClick={() => guardar([...(fora ?? []), a.chave])}
            aria-label={`Dispensar: ${a.titulo}`}
            title="Dispensar"
            className="shrink-0 rounded-full px-2 py-1 text-xl text-stone-400"
          >
            ×
          </button>
        </div>
      ))}
      {escondidos > 0 && (
        <button onClick={() => guardar([])} className="self-start text-base text-stone-400 underline">
          {escondidos === 1 ? "1 aviso dispensado" : `${escondidos} avisos dispensados`} · mostrar de novo
        </button>
      )}
    </section>
  );
}
