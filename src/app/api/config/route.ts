import { NextResponse } from "next/server";
import { lerConfig, contarUso } from "@/lib/db";
import { papelAtual } from "@/lib/sessao";
import { aplicarMudanca, checarESalvar, MudancaSchema } from "@/lib/ajustes";

export async function GET() {
  const cfg = await lerConfig();
  if ((await papelAtual()) !== "admin") {
    // a família não vê os pagadores
    return NextResponse.json({ cfg: { ...cfg, pessoas: [] }, uso: [] });
  }
  return NextResponse.json({ cfg, uso: await contarUso() });
}

// Tela Ajustes: manda tudo de uma vez
export async function PUT(req: Request) {
  const corpo = await req.json();
  const erro = await checarESalvar(corpo.cfg, corpo.renomear);
  return erro ? NextResponse.json({ erro }, { status: 400 }) : NextResponse.json({ ok: true });
}

// Chat: uma mudança confirmada pela pessoa
export async function POST(req: Request) {
  const p = MudancaSchema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ erro: "Mudança inválida." }, { status: 400 });
  const erro = await aplicarMudanca(p.data);
  return erro ? NextResponse.json({ erro }, { status: 400 }) : NextResponse.json({ ok: true });
}
