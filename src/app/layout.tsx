import type { Metadata } from "next";
import {
  Amiri,
  Cairo,
  Cormorant_Garamond,
  IBM_Plex_Mono,
} from "next/font/google";
import { AppProviders } from "../components/providers/AppProviders";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-cairo",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-mono",
  display: "swap",
});

function resolveMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://localhost:3000";
  const cleaned = raw.trim();
  try {
    return new URL(
      /^https?:\/\//i.test(cleaned) ? cleaned : "http://localhost:3000",
    );
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "Flow — متجر بوكيهات الزفاف والورود الفاخرة",
  description:
    "اكتشف تشكيلة Flow الفاخرة من بوكيهات الزفاف والخطوبة والورود الطبيعية والمجففة مع توصيل سريع لجميع محافظات مصر والدفع عند الاستلام.",
  keywords: [
    "flow",
    "flowers",
    "flow flowers",
    "flow-flowers",
    "بوكيه",
    "بوكية",
    "بوكيهات",
    "بوكيه زفاف",
    "مسكة عروسة",
    "بوكيه ورد",
    "ورد طبيعي",
    "هدايا زهور",
    "توصيل ورد مصر",
  ],
  verification: {
    google: "fjbbZTAImv1c4b1sp0G8AzZyTOBYKWqO5qC4-kPLuss",
  },
  openGraph: {
    type: "website",
    siteName: "Flow",
    title: "Flow — متجر بوكيهات الزفاف والورود الفاخرة",
    description:
      "بوكيهات زفاف ملكية وورود طبيعية فاخرة مصممة بعناية ليومك المميز مع شحن لجميع المحافظات.",
    images: ["/images/flow-logo.webp"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Flow — متجر بوكيهات الزفاف والورود الفاخرة",
    description:
      "بوكيهات زفاف ملكية وورود طبيعية فاخرة مصممة بعناية ليومك المميز.",
    images: ["/images/flow-logo.webp"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${amiri.variable} ${cormorant.variable} ${ibmPlexMono.variable}`}
    >
      <body className="bg-flow-canvas text-flow-ink antialiased selection:bg-flow-accent selection:text-white">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
