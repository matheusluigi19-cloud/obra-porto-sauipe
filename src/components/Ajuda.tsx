// O "?" do Gerente: a explicação fica escondida e abre ao tocar.
export default function Ajuda({ children }: { children: React.ReactNode }) {
  return (
    <details className="group relative inline-block align-middle">
      <summary
        aria-label="O que é isto?"
        className="ml-2 flex h-6 w-6 cursor-pointer list-none items-center justify-center rounded-full bg-stone-800 text-sm font-semibold text-stone-300 [&::-webkit-details-marker]:hidden"
      >
        ?
      </summary>
      <div className="absolute left-0 z-20 mt-2 w-72 rounded-xl border border-stone-700 bg-stone-900 p-3 text-base font-normal text-stone-200 shadow-lg">
        {children}
      </div>
    </details>
  );
}
