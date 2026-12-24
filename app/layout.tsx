import type { Metadata } from "next";
import { IBM_Plex_Sans, Old_Standard_TT } from "next/font/google";
import "./globals.css";

const oldStandard = Old_Standard_TT({
  variable: "--font-old-standard",
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const NAME = "Agentic Consultants by Doyle";
const DESCRIPTION =
  "Sherlock, Watson and Moriarty: three specialists your AI agent can hire by the question, paid in USDC.";

export const metadata: Metadata = {
  metadataBase: new URL("https://acdoyle.dev"),
  title: { default: NAME, template: `%s | ${NAME}` },
  description: DESCRIPTION,
  openGraph: { siteName: NAME, type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${oldStandard.variable} ${plexSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
