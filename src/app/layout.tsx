import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Biashara Pass Kenya | Find shops near you", description: "Discover trusted, agent-verified local shops and products across Kenya." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body><div className="christmas-season">{children}<div className="christmas-corner christmas-corner-left" aria-hidden="true">🎄 ✨</div><div className="christmas-corner christmas-corner-right" aria-hidden="true">✨ 🎄</div></div></body></html>; }
