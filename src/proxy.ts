import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, papelDoToken } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  const papel = await papelDoToken(req.cookies.get(COOKIE)?.value);
  const { pathname } = req.nextUrl;
  const api = pathname.startsWith("/api/");

  if (!papel) {
    return api ? NextResponse.json({ erro: "Entre com a senha primeiro." }, { status: 401 }) : NextResponse.redirect(new URL("/entrar", req.url));
  }
  if (papel === "familia") {
    const soAdmin = pathname.startsWith("/chat") || pathname.startsWith("/ajustes") || pathname.startsWith("/historico") || pathname.startsWith("/api/chat") || (api && req.method !== "GET");
    if (soAdmin) {
      return api ? NextResponse.json({ erro: "Só o administrador pode alterar." }, { status: 403 }) : NextResponse.redirect(new URL("/", req.url));
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!entrar|sair|_next/static|_next/image|favicon.ico|icon|manifest).*)"],
};
