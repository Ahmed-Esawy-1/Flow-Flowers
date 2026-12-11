import type { Metadata } from 'next';
import { Amiri, Cairo, Cormorant_Garamond, IBM_Plex_Mono } from 'next/font/google';
import { AppProviders } from '../components/providers/AppProviders';
import {
  buildAbsoluteAssetUrl,
  fetchPublicCatalogServer,
  fetchSiteSettingsServer,
  getSiteUrl,
  toPlainMetaDescription,
} from '../lib/server/seo';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '600', '700'],
  variable: '--font-cairo',
  display: 'swap',
});

const amiri = Amiri({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-mono',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchSiteSettingsServer();
  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';
  const title = settings.seoTitle || 'Flow — متجر بوكيهات الزفاف والورود الفاخرة';
  const description = toPlainMetaDescription(settings.seoDescription, 160);
  const ogImage = buildAbsoluteAssetUrl(settings.ogImageUrl || settings.logoUrl, baseUrl);
  const iconUrl = settings.logoUrl || '/images/flow-logo.webp';
  const keywords = (settings.seoKeywords || '')
    .split(/[,،]/)
    .map((k) => k.trim())
    .filter(Boolean);

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: title,
      template: `%s | ${siteName}`,
    },
    description,
    keywords:
      keywords.length > 0
        ? keywords
        : [
            'Flow',
            'بوكيه زفاف',
            'مسكة عروسة',
            'بوكيه ورد',
            'ورد طبيعي',
            'هدايا زهور',
            'توصيل ورد مصر',
          ],
    alternates: {
      canonical: '/',
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    icons: {
      icon: iconUrl,
      apple: iconUrl,
    },
    openGraph: {
      type: 'website',
      locale: 'ar_EG',
      url: baseUrl,
      siteName,
      title,
      description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialCatalog = await fetchPublicCatalogServer();
  const settings = initialCatalog.settings;
  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';
  const logoUrl = buildAbsoluteAssetUrl(settings.logoUrl, baseUrl);
  const description = toPlainMetaDescription(settings.seoDescription, 160);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Florist',
        '@id': `${baseUrl}/#organization`,
        name: siteName,
        url: baseUrl,
        logo: logoUrl,
        image: buildAbsoluteAssetUrl(settings.ogImageUrl || settings.logoUrl, baseUrl),
        description,
        areaServed: {
          '@type': 'Country',
          name: 'Egypt',
        },
        priceRange: '$$',
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        url: baseUrl,
        name: siteName,
        inLanguage: 'ar',
        publisher: { '@id': `${baseUrl}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/shop?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${amiri.variable} ${cormorant.variable} ${ibmPlexMono.variable}`}
    >
      <body className="bg-flow-canvas text-flow-ink antialiased selection:bg-flow-accent selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
          }}
        />
        <AppProviders initialCatalog={initialCatalog}>{children}</AppProviders>
      </body>
    </html>
  );
}
