import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ALIFAH AI — AI Studio",
  description: "Asisten AI untuk chat, gambar, dan video.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
