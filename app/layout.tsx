import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpendOps — Finance follow-ups",
  description: "A clear, persistent queue for finance operations follow-ups.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
