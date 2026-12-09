import type { MetadataRoute } from 'next';

function getSiteUrl(): string {
  const raw =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';
  const cleaned = raw.trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(cleaned) ? cleaned : 'http://localhost:3000';
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();
  const lastModified = new Date();

  return [
    { url: `${baseUrl}/`, lastModified, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/shop`, lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/governorates`, lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/cart`, lastModified, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${baseUrl}/login`, lastModified, changeFrequency: 'monthly', priority: 0.5 },
  ];
}
