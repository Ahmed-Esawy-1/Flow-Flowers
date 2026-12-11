import type { Metadata } from 'next';
import React from 'react';
import { ShopClient } from '../../../components/storefront/ShopClient';
import {
  buildAbsoluteAssetUrl,
  fetchSiteSettingsServer,
  getSiteUrl,
} from '../../../lib/server/seo';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchSiteSettingsServer();
  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';
  const title = 'المتجر وتشكيلة البوكيهات';
  const description = `تصفح جميع بوكيهات الزفاف والخطوبة والورود الطبيعية من ${siteName} مع التصفية حسب اللون والتصنيف والسعر والشحن لجميع المحافظات.`;
  const ogImage = buildAbsoluteAssetUrl(settings.ogImageUrl || settings.logoUrl, baseUrl);

  return {
    title,
    description,
    alternates: {
      canonical: '/shop',
    },
    openGraph: {
      type: 'website',
      url: `${baseUrl}/shop`,
      title: `${title} | ${siteName}`,
      description,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${siteName}`,
      description,
      images: [ogImage],
    },
  };
}

export default function ShopPage() {
  const baseUrl = getSiteUrl();
  const shopJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'المتجر وتشكيلة البوكيهات',
        url: `${baseUrl}/shop`,
        inLanguage: 'ar',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'الرئيسية',
            item: `${baseUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'المتجر',
            item: `${baseUrl}/shop`,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(shopJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ShopClient />
    </>
  );
}
