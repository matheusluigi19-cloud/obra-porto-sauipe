"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Papel } from "@/lib/auth";

export default function Nav({ papel }: { papel: Papel | null }) {
  const p = usePathname();
  if (!papel || p.startsWith("/entrar")) return null;
  const itens = [
    { href: "/", rotulo: "Painel" },
    { href: "/lancamentos", rotulo: "Gastos" },
    ...(papel === "admin" ? [{ href: "/chat", rotulo: "Registrar" }, { href: "/ajustes", rotulo: "Ajustes" }] : []),
  ];
  return (
    <nav className="sticky bottom-0 z-10 order-last flex border-t border-stone-700 bg-stone-900 text-center text-lg font-semibold md:top-0 md:order-first md:border-b md:border-t-0">
      {itens.map((i) => {
        const ativo = i.href === "/" ? p === "/" : p.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={`flex-1 px-2 py-4 ${ativo ? "bg-blue-950 text-blue-300" : "text-stone-300"}`}>
            {i.rotulo}
          </Link>
        );
      })}
      <a href="/sair" className="p-4 text-base font-normal text-stone-400">Sair</a>
    </nav>
  );
}
