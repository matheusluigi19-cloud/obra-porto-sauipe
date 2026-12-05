import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, papelDaSenha, tokenDe } from "@/lib/auth";

async function entrar(form: FormData) {
  "use server";
  const papel = papelDaSenha(String(form.get("senha") ?? ""));
  if (!papel || !process.env.SESSION_SECRET) redirect("/entrar?erro=1");
  const lembrar = form.get("lembrar") === "on";
  (await cookies()).set(COOKIE, await tokenDe(papel), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // marcado: fica entrado por 1 ano neste aparelho; desmarcado: sai ao fechar o navegador
    ...(lembrar ? { maxAge: 60 * 60 * 24 * 365 } : {}),
  });
  redirect("/");
}

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-bold">Obra Porto de Sauípe</h1>
      <form action={entrar} className="flex flex-col gap-4" autoComplete="on">
        {/* campo de usuário escondido: ajuda o celular a oferecer "salvar senha" */}
        <input type="text" name="usuario" autoComplete="username" defaultValue="obra-porto" className="hidden" aria-hidden />
        <label className="text-lg">
          Senha
          <input name="senha" type="password" autoComplete="current-password" autoFocus className="mt-2 w-full rounded-xl border border-stone-300 p-4 text-xl" />
        </label>
        <label className="flex items-center gap-3 text-lg">
          <input type="checkbox" name="lembrar" defaultChecked className="h-6 w-6" /> Lembrar neste aparelho
        </label>
        {erro && <p className="text-lg text-red-700">Senha errada. Tente de novo.</p>}
        <button className="rounded-xl bg-blue-700 p-4 text-xl font-semibold text-white">Entrar</button>
      </form>
    </main>
  );
}
