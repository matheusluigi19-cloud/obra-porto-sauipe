import { NextResponse } from "next/server";
import { lerConfig, salvarConfig, contarUso } from "@/lib/db";
import { ConfigSchema } from "@/lib/validar";
import { papelAtual } from "@/lib/sessao";

export async function GET() {
  const cfg = await lerConfig();
  if ((await papelAtual()) !== "admin") {
    // a família não vê os pagadores
    return NextResponse.json({ cfg: { ...cfg, pessoas: [] }, uso: [] });
  }
  return NextResponse.json({ cfg, uso: await contarUso() });
}

export async function PUT(req: Request) {
  const corpo = await req.json();
  const p = ConfigSchema.safeParse(corpo.cfg);
  if (!p.success) return NextResponse.json({ erro: p.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
  const cfg = p.data;
  const repetido = (xs: string[]) => xs.find((x, i) => xs.findIndex((y) => y.toLowerCase() === x.toLowerCase()) !== i);
  const dup = repetido(cfg.areas.map((a) => a.nome)) ?? repetido(cfg.tipos) ?? repetido(cfg.pessoas.map((x) => x.nome));
  if (dup) return NextResponse.json({ erro: `"${dup}" aparece duas vezes.` }, { status: 400 });

  const renomear = Array.isArray(corpo.renomear) ? corpo.renomear.filter((r: { campo: string }) => ["area", "tipo", "pago_por"].includes(r.campo)) : [];
  // não deixa sumir com área ou tipo que já tem gasto (a não ser que tenha sido renomeado)
  const uso = await contarUso();
  const renomeados = new Set(renomear.map((r: { campo: string; de: string }) => `${r.campo}:${r.de}`));
  for (const u of uso) {
    if (u.campo === "pago_por") continue;
    const existe = u.campo === "area" ? cfg.areas.some((a) => a.nome === u.nome) : cfg.tipos.includes(u.nome);
    if (!existe && !renomeados.has(`${u.campo}:${u.nome}`)) {
      return NextResponse.json({ erro: `"${u.nome}" tem ${u.n} gasto(s) lançados e não pode ser apagado. Renomeie em vez de apagar.` }, { status: 400 });
    }
  }
  await salvarConfig(cfg, renomear);
  return NextResponse.json({ ok: true });
}
