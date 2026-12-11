import type { Metadata } from 'next';
import React from 'react';
import { GovernoratesClient } from '../../../components/storefront/GovernoratesClient';
import {
  buildAbsoluteAssetUrl,
  fetchSiteSettingsServer,
  getSiteUrl,
} from '../../../lib/server/seo';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchSiteSettingsServer();
  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';
  const title = 'المحافظات وأسعار التوصيل';
  const description = `تعرف على أسعار الشحن ومدة التوصيل المتوقعة لجميع محافظات مصر عند طلب بوكيهات الزفاف والورود من ${siteName}.`;
  const ogImage = buildAbsoluteAssetUrl(settings.ogImageUrl || settings.logoUrl, baseUrl);

  return {
    title,
    description,
    alternates: {
      canonical: '/governorates',
    },
    openGraph: {
      type: 'website',
      url: `${baseUrl}/governorates`,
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

export default function GovernoratesPage() {
  const baseUrl = getSiteUrl();
  const govJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: 'المحافظات وأسعار التوصيل',
        url: `${baseUrl}/governorates`,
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
            name: 'المحافظات وأسعار التوصيل',
            item: `${baseUrl}/governorates`,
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
          __html: JSON.stringify(govJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <GovernoratesClient />
    </>
  );
}
