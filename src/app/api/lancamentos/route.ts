import { NextResponse } from "next/server";
import { listar, inserir, atualizar, apagar, lerConfig } from "@/lib/db";
import { LancamentoSchema, foraDosAjustes } from "@/lib/validar";
import { papelAtual } from "@/lib/sessao";

export async function GET() {
  const ls = await listar();
  // a família não vê quem pagou cada gasto
  if ((await papelAtual()) !== "admin") return NextResponse.json(ls.map((l) => ({ ...l, pago_por: null })));
  return NextResponse.json(ls);
}

export async function POST(req: Request) {
  const p = LancamentoSchema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ erro: "Dados inválidos", detalhes: p.error.issues }, { status: 400 });
  const erro = foraDosAjustes(p.data, await lerConfig());
  if (erro) return NextResponse.json({ erro }, { status: 400 });
  return NextResponse.json(await inserir(p.data, p.data.origem === "chat" ? "chat" : "tela"));
}

export async function PATCH(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  const p = LancamentoSchema.partial().safeParse(await req.json());
  if (!id || !p.success) return NextResponse.json({ erro: "Dados inválidos" }, { status: 400 });
  const erro = foraDosAjustes(p.data, await lerConfig());
  if (erro) return NextResponse.json({ erro }, { status: 400 });
  const r = await atualizar(id, p.data);
  return r ? NextResponse.json(r) : NextResponse.json({ erro: "Não encontrado" }, { status: 404 });
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return NextResponse.json({ erro: "Sem id" }, { status: 400 });
  await apagar(id);
  return NextResponse.json({ ok: true });
}
