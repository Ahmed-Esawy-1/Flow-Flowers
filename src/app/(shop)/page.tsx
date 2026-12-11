import type { Metadata } from 'next';
import React from 'react';
import { HomeClient } from '../../components/storefront/HomeClient';
import {
  buildAbsoluteAssetUrl,
  fetchSiteSettingsServer,
  getSiteUrl,
  toPlainMetaDescription,
} from '../../lib/server/seo';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchSiteSettingsServer();
  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';
  const title = settings.seoTitle || 'Flow — متجر بوكيهات الزفاف والورود الفاخرة';
  const description = toPlainMetaDescription(settings.seoDescription, 160);
  const ogImage = buildAbsoluteAssetUrl(settings.ogImageUrl || settings.logoUrl, baseUrl);

  return {
    title: {
      absolute: title,
    },
    description,
    alternates: {
      canonical: '/',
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

export default function HomePage() {
  return <HomeClient />;
}
