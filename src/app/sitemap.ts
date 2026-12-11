import type { MetadataRoute } from 'next';
import {
  buildAbsoluteAssetUrl,
  fetchPublicProductsServer,
  getSiteUrl,
} from '../lib/server/seo';
import { encodeSecureId } from '../utils/urlCodec';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/shop`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/governorates`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
  ];

  const products = await fetchPublicProductsServer({ fresh: true, maxCount: 1000 });
  const productPages: MetadataRoute.Sitemap = products.map((product) => {
    const rawDate =
      typeof product.updatedAt === 'string'
        ? product.updatedAt
        : product._docUpdateTime;
    const parsedDate = rawDate ? new Date(rawDate) : now;
    const lastModified = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;
    const firstImg = product.images?.[0]
      ? [buildAbsoluteAssetUrl(product.images[0], baseUrl)]
      : undefined;

    return {
      url: `${baseUrl}/product/${encodeSecureId(product.id)}`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.8,
      ...(firstImg ? { images: firstImg } : {}),
    };
  });

  return [...staticPages, ...productPages];
}
