import { NextResponse } from "next/server";
import { listar, inserir, atualizar, apagar } from "@/lib/db";
import { LancamentoSchema } from "@/lib/validar";

export async function GET() {
  return NextResponse.json(await listar());
}

export async function POST(req: Request) {
  const p = LancamentoSchema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ erro: "Dados inválidos", detalhes: p.error.issues }, { status: 400 });
  return NextResponse.json(await inserir(p.data));
}

export async function PATCH(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  const p = LancamentoSchema.partial().safeParse(await req.json());
  if (!id || !p.success) return NextResponse.json({ erro: "Dados inválidos" }, { status: 400 });
  const r = await atualizar(id, p.data);
  return r ? NextResponse.json(r) : NextResponse.json({ erro: "Não encontrado" }, { status: 404 });
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return NextResponse.json({ erro: "Sem id" }, { status: 400 });
  await apagar(id);
  return NextResponse.json({ ok: true });
}
