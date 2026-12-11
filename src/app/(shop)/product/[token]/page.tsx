import type { Metadata } from 'next';
import React from 'react';
import {
  buildAbsoluteAssetUrl,
  fetchPublicProductByIdServer,
  fetchSiteSettingsServer,
  getSiteUrl,
  toPlainMetaDescription,
} from '../../../../lib/server/seo';
import { ProductDetailClient } from '../../../../components/storefront/ProductDetailClient';
import { decodeSecureId } from '../../../../utils/urlCodec';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const decodedToken = decodeURIComponent(token);
  const productId = decodeSecureId(decodedToken);
  const [product, settings] = await Promise.all([
    productId ? fetchPublicProductByIdServer(productId) : Promise.resolve(null),
    fetchSiteSettingsServer(),
  ]);

  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';

  if (!product) {
    return {
      title: 'تفاصيل المنتج',
      robots: { index: false, follow: true },
    };
  }

  const effectivePrice =
    product.isDiscounted && product.discountPrice ? product.discountPrice : product.price;
  const rawDescription = toPlainMetaDescription(product.description, 140);
  const description = `${rawDescription} — السعر ${effectivePrice.toLocaleString('en-US')} ج.م مع توصيل لجميع محافظات مصر.`;
  const canonicalPath = `/product/${encodeURIComponent(decodedToken)}`;
  const productImages = (product.images || [])
    .filter(Boolean)
    .map((img) => buildAbsoluteAssetUrl(img, baseUrl));
  const fallbackImage = buildAbsoluteAssetUrl(settings.ogImageUrl || settings.logoUrl, baseUrl);
  const ogImages = productImages.length > 0 ? productImages : [fallbackImage];

  return {
    title: product.title,
    description,
    keywords: [
      product.title,
      product.categoryName || 'بوكيه ورد',
      ...(product.colors || []),
      siteName,
    ].filter(Boolean),
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: 'website',
      url: `${baseUrl}${canonicalPath}`,
      title: `${product.title} | ${siteName}`,
      description,
      images: ogImages.map((url) => ({
        url,
        alt: product.title,
      })),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.title} | ${siteName}`,
      description,
      images: [ogImages[0]],
    },
  };
}

export default async function ProductDetailRoutePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const decodedToken = decodeURIComponent(token);
  const productId = decodeSecureId(decodedToken);
  const [product, settings] = await Promise.all([
    productId ? fetchPublicProductByIdServer(productId) : Promise.resolve(null),
    fetchSiteSettingsServer(),
  ]);

  const baseUrl = getSiteUrl();
  const siteName = settings.siteName || 'Flow';
  const productUrl = `${baseUrl}/product/${encodeURIComponent(decodedToken)}`;

  let productJsonLd: Record<string, unknown> | null = null;
  if (product) {
    const effectivePrice =
      product.isDiscounted && product.discountPrice ? product.discountPrice : product.price;
    const productImages = (product.images || [])
      .filter(Boolean)
      .map((img) => buildAbsoluteAssetUrl(img, baseUrl));

    productJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          name: product.title,
          description: toPlainMetaDescription(product.description, 300),
          image: productImages.length > 0 ? productImages : undefined,
          sku: product.id,
          category: product.categoryName || 'بوكيهات زفاف وهدايا زهور',
          brand: {
            '@type': 'Brand',
            name: siteName,
          },
          offers: {
            '@type': 'Offer',
            url: productUrl,
            priceCurrency: 'EGP',
            price: String(effectivePrice),
            availability:
              product.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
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
            {
              '@type': 'ListItem',
              position: 3,
              name: product.title,
              item: productUrl,
            },
          ],
        },
      ],
    };
  }

  const serializedInitialProduct = product
    ? (() => {
        const { _docUpdateTime: _ignored, ...rest } = product;
        return {
          ...rest,
          colors: Array.isArray(rest.colors) ? rest.colors : [],
          images: Array.isArray(rest.images) ? rest.images : [],
        };
      })()
    : undefined;

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <ProductDetailClient
        encodedToken={decodedToken}
        initialProduct={serializedInitialProduct}
      />
    </>
  );
}
