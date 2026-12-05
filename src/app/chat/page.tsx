"use client";
import { useEffect, useRef, useState } from "react";
import { CONFIG_PADRAO, brl, dataBR, type Config } from "@/lib/obra";
import FormLancamento, { type Rascunho } from "@/components/FormLancamento";
import type { Mudanca } from "@/lib/ajustes";

type Proposta = Rascunho & { estado?: "pendente" | "gravado" | "descartado" | "editando"; hora?: string };
type Ajuste = Mudanca & { estado: "pendente" | "feito" | "descartado"; erro?: string; hora?: string };
const agora = () => new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Bahia", hour: "2-digit", minute: "2-digit" });
type Msg = { papel: "pessoa" | "agente"; texto: string; imagem?: string; foto?: string; propostas?: Proposta[]; ajustes?: Ajuste[] };

const CHAVE = "obra_chat_v1";
const BOAS_VINDAS: Msg = {
  papel: "agente",
  texto: "Olá! Me mande a foto da nota ou escreva o gasto. Exemplo: \"comprei 10 sacos de cimento na Contrupassos por 485 reais, para o quiosque, paguei eu (Matheus)\". Também posso responder quanto já foi gasto e mudar os Ajustes, como criar uma área nova.",
};

// Reduz a foto para no máximo 1600px e JPEG, para subir rápido no celular
async function prepararFoto(arquivo: File): Promise<string> {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8).split(",")[1];
}

export default function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([BOAS_VINDAS]);
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [cfg, setCfg] = useState<Config>(CONFIG_PADRAO);
  const fim = useRef<HTMLDivElement>(null);
  const inputFoto = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const s = localStorage.getItem(CHAVE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- carrega histórico salvo no aparelho
      if (s) setMsgs(JSON.parse(s));
    } catch {}
    fetch("/api/config").then((r) => r.json()).then((d) => setCfg(d.cfg));
  }, []);
  useEffect(() => {
    // fotos antigas não ficam guardadas no celular, só o texto
    localStorage.setItem(CHAVE, JSON.stringify(msgs.slice(-40).map(({ imagem, ...m }) => (void imagem, m))));
    fim.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  async function enviar() {
    if (!texto.trim() && !foto) return;
    const nova: Msg = { papel: "pessoa", texto: texto.trim(), imagem: foto ?? undefined, foto: foto ? `data:image/jpeg;base64,${foto}` : undefined };
    const lista = [...msgs, nova];
    setMsgs(lista);
    setTexto("");
    setFoto(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mensagens: lista.filter((m) => m !== BOAS_VINDAS).map((m) => ({
            papel: m.papel,
            texto:
              m.texto +
              (m.propostas?.length ? `\n[propus: ${m.propostas.map((p) => `${p.descricao} ${brl(p.valor)} (${p.estado ?? "pendente"})`).join("; ")}]` : "") +
              (m.ajustes?.length ? `\n[propus ajustes: ${m.ajustes.map((a) => `${a.resumo} (${a.estado}${a.erro ? ": " + a.erro : ""})`).join("; ")}]` : ""),
            imagem: m.imagem,
          })),
        }),
      });
      const d = await r.json();
      setMsgs((x) => [
        ...x.map((m) => (m === nova && d.imagemUrl ? { ...m, imagem: undefined, foto: d.imagemUrl } : m === nova ? { ...m, imagem: undefined } : m)),
        { papel: "agente", texto: d.resposta ?? d.erro ?? "Erro.", propostas: (d.lancamentos ?? []).map((p: Proposta) => ({ ...p, estado: "pendente" })), ajustes: (d.ajustes ?? []).map((a: Mudanca) => ({ ...a, estado: "pendente" })) },
      ]);
    } catch {
      setMsgs((x) => [...x, { papel: "agente", texto: "Sem conexão. Tente de novo." }]);
    } finally {
      setEnviando(false);
    }
  }

  function mudar(iMsg: number, iProp: number, p: Partial<Proposta>) {
    setMsgs((x) => x.map((m, i) => (i !== iMsg ? m : { ...m, propostas: m.propostas!.map((q, j) => (j === iProp ? { ...q, ...p } : q)) })));
  }

  async function gravar(iMsg: number, iProp: number, p: Proposta) {
    const { estado, id, ...dados } = p;
    void estado; void id;
    const r = await fetch("/api/lancamentos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...dados, origem: "chat" }),
    });
    if (r.ok) mudar(iMsg, iProp, { ...p, estado: "gravado", hora: agora() });
    else alert((await r.json().catch(() => ({}))).erro ?? "Não consegui gravar. Toque em Corrigir e confira os campos.");
  }

  function mudarAjuste(iMsg: number, iA: number, a: Partial<Ajuste>) {
    setMsgs((x) => x.map((m, i) => (i !== iMsg ? m : { ...m, ajustes: m.ajustes!.map((q, j) => (j === iA ? { ...q, ...a } : q)) })));
  }

  async function aplicarAjuste(iMsg: number, iA: number, a: Ajuste) {
    const { estado, erro, ...mudanca } = a;
    void estado; void erro;
    const r = await fetch("/api/config", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(mudanca) });
    if (r.ok) {
      mudarAjuste(iMsg, iA, { estado: "feito", erro: undefined, hora: agora() });
      fetch("/api/config").then((r) => r.json()).then((d) => setCfg(d.cfg));
    } else {
      mudarAjuste(iMsg, iA, { erro: (await r.json().catch(() => ({}))).erro ?? "Não deu certo." });
    }
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4 pb-40">
      {msgs.map((m, i) => (
        <div key={i} className={`flex flex-col gap-2 ${m.papel === "pessoa" ? "items-end" : "items-start"}`}>
          <div className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-4 text-lg ${m.papel === "pessoa" ? "bg-stone-700 text-white" : "border border-stone-800 bg-stone-900"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.foto && <img src={m.foto} alt="Foto enviada" className="mb-2 max-h-64 rounded-xl" />}
            {m.texto}
          </div>
          {m.propostas?.map((p, j) => (
            <div key={j} className="w-full rounded-2xl border border-stone-700 bg-stone-900 p-4 text-base">
              {p.estado === "editando" ? (
                <FormLancamento cfg={cfg} inicial={p} textoSalvar="Confirmar e gravar" onSalvar={(l) => gravar(i, j, l)} onCancelar={() => mudar(i, j, { estado: "pendente" })} />
              ) : (
                <>
                  <p className="text-lg font-bold">{p.descricao} · {brl(p.valor)}</p>
                  <p className="text-stone-300">
                    {dataBR(p.data)} · {p.tipo} · {p.area}
                    <br />
                    {p.quantidade != null && `${String(p.quantidade).replace(".", ",")} ${p.unidade ?? ""} · `}
                    {p.fornecedor ?? "sem fornecedor"} · pago por {p.pago_por ?? "?"}
                  </p>
                  {p.estado === "pendente" && (
                    <div className="mt-3 flex gap-2">
                      <button onClick={() => gravar(i, j, p)} className="flex-1 rounded-full bg-white p-3 text-lg font-semibold text-black">Confirmar</button>
                      <button onClick={() => mudar(i, j, { estado: "editando" })} className="rounded-xl border border-stone-700 bg-stone-900 p-3 text-lg">Corrigir</button>
                      <button onClick={() => mudar(i, j, { estado: "descartado" })} className="rounded-xl border border-stone-700 bg-stone-900 p-3 text-lg">Descartar</button>
                    </div>
                  )}
                  {p.estado === "gravado" && <p className="mt-2 font-semibold">Gravado às {p.hora}: {p.descricao}, {brl(p.valor)}.</p>}
                  {p.estado === "descartado" && <p className="mt-2 text-stone-400">Descartado.</p>}
                </>
              )}
            </div>
          ))}
          {m.ajustes?.map((a, j) => (
            <div key={`a${j}`} className="w-full rounded-2xl border border-stone-700 bg-stone-900 p-4 text-base">
              <p className="text-base font-semibold text-[var(--espera)]">Mudança nos Ajustes</p>
              <p className="mt-1 text-lg font-bold">{a.resumo}</p>
              {a.erro && <p className="mt-2 text-[var(--atencao)]">{a.erro}</p>}
              {a.estado === "pendente" && (
                <div className="mt-3 flex gap-2">
                  <button onClick={() => aplicarAjuste(i, j, a)} className="flex-1 rounded-full bg-white p-3 text-lg font-semibold text-black">Confirmar</button>
                  <button onClick={() => mudarAjuste(i, j, { estado: "descartado" })} className="rounded-xl border border-stone-700 bg-stone-900 p-3 text-lg">Descartar</button>
                </div>
              )}
              {a.estado === "feito" && <p className="mt-2 font-semibold">Feito às {a.hora}.</p>}
              {a.estado === "descartado" && <p className="mt-2 text-stone-400">Descartado.</p>}
            </div>
          ))}
        </div>
      ))}
      {enviando && <p className="text-lg text-stone-400">Lendo...</p>}
      <div ref={fim} />

      <div className="fixed inset-x-0 bottom-[60px] border-t border-stone-700 bg-stone-900 p-3 md:bottom-0">
        <div className="mx-auto flex max-w-2xl flex-col gap-2">
          {foto && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:image/jpeg;base64,${foto}`} alt="" className="h-16 rounded-lg" />
              <button onClick={() => setFoto(null)} className="text-base text-[var(--atencao)] underline">Tirar foto</button>
            </div>
          )}
          <div className="flex gap-2">
            <input ref={inputFoto} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFoto(await prepararFoto(f)); e.target.value = ""; }} />
            <button onClick={() => inputFoto.current?.click()} className="rounded-xl border border-stone-700 px-4 text-base font-semibold" aria-label="Mandar foto">Foto</button>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={1} placeholder="Escreva aqui" className="min-w-0 flex-1 resize-none rounded-xl border border-stone-700 p-3 text-lg" />
            <button onClick={enviar} disabled={enviando} className="rounded-full bg-white px-5 text-lg font-semibold text-black disabled:opacity-50">Enviar</button>
          </div>
        </div>
      </div>
    </main>
  );
}
