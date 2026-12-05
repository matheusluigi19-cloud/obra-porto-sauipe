import { cookies } from "next/headers";
import { COOKIE, papelDoToken } from "./auth";

export async function papelAtual() {
  return papelDoToken((await cookies()).get(COOKIE)?.value);
}
