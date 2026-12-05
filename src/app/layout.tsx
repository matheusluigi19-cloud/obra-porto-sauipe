import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import { papelAtual } from "@/lib/sessao";

export const metadata: Metadata = {
  title: "Obra Porto de Sauípe",
  description: "Gastos da obra dos bangalôs",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0c0a09" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-dvh flex-col bg-stone-950 text-stone-100 antialiased">
        <Nav papel={await papelAtual()} />
        <div className="flex-1">{children}</div>
      </body>
    </html>
  );
}
