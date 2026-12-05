import { NextResponse } from "next/server";
import { COOKIE } from "@/lib/auth";

export async function GET(req: Request) {
  const r = NextResponse.redirect(new URL("/entrar", req.url));
  r.cookies.delete(COOKIE);
  return r;
}
