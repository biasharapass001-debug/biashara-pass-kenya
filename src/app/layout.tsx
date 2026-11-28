import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Biashara Pass Kenya | Find shops near you", description: "Discover trusted, agent-verified local shops and products across Kenya." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
