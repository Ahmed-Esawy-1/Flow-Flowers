import type { MetadataRoute } from 'next';
import { getSiteUrl } from '../lib/server/seo';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/shop', '/governorates', '/product/'],
        disallow: ['/dashboard', '/admin', '/api/', '/checkout', '/orders', '/profile'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
