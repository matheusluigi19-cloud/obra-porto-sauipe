import { Suspense } from "react";
import Lista from "./Lista";
import { papelAtual } from "@/lib/sessao";

export default async function Pagina() {
  const podeEditar = (await papelAtual()) === "admin";
  return (
    <Suspense>
      <Lista podeEditar={podeEditar} />
    </Suspense>
  );
}
