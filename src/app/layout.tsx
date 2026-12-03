import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "aivaluate — AI answer-sheet evaluation for teachers",
    template: "%s · aivaluate",
  },
  description:
    "Scan any marksheet, map every answer, and get evidence-backed marks in one AI pass. Built for Indian teachers and schools.",
  applicationName: "aivaluate",
  keywords: [
    "AI answer sheet evaluation",
    "marksheet grading",
    "teacher tools",
    "Indian schools",
    "exam evaluation",
  ],
  authors: [{ name: "aivaluate" }],
  openGraph: {
    type: "website",
    siteName: "aivaluate",
    title: "aivaluate — Grade smarter, not longer",
    description:
      "One AI pass turns a stack of answer sheets into mapped, evidence-backed marks. Reopening a result costs zero tokens.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "aivaluate — Grade smarter, not longer",
    description:
      "AI answer-sheet evaluation with evidence, overrides, and zero-token cached results.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1020",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
