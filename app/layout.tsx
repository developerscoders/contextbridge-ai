import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ContextBridge AI",
  description: "Your conversations, portable across AI assistants.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
