// Duas senhas, guardadas nas variáveis da Vercel:
//   SENHA_FAMILIA -> só vê o painel e a lista de gastos
//   SENHA_ADMIN   -> vê, edita, apaga e usa o chat do agente
// O cookie guarda o papel + um HMAC da senha daquele papel, então trocar a senha
// derruba quem estava entrando com a antiga.

export const COOKIE = "obra_sessao";
export type Papel = "admin" | "familia";

const senhaDe = (p: Papel) => (p === "admin" ? process.env.SENHA_ADMIN : process.env.SENHA_FAMILIA) ?? "";

async function hmac(texto: string) {
  const segredo = process.env.SESSION_SECRET || "";
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const tokenDe = async (p: Papel) => `${p}.${await hmac(`${p}:${senhaDe(p)}`)}`;

export function papelDaSenha(senha: string): Papel | null {
  if (process.env.SENHA_ADMIN && senha === process.env.SENHA_ADMIN) return "admin";
  if (process.env.SENHA_FAMILIA && senha === process.env.SENHA_FAMILIA) return "familia";
  return null;
}

export async function papelDoToken(token: string | undefined): Promise<Papel | null> {
  if (!token || !process.env.SESSION_SECRET) return null;
  const p = token.split(".")[0] as Papel;
  if (p !== "admin" && p !== "familia") return null;
  if (!senhaDe(p)) return null;
  return token === (await tokenDe(p)) ? p : null;
}
