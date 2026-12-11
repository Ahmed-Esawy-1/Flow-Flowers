import { NextResponse } from 'next/server';
import { fetchPublicProductsServer } from '../../../lib/server/seo';
import { encodeSecureId } from '../../../utils/urlCodec';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const products = await fetchPublicProductsServer({ fresh: true, maxCount: 500 });
    const payload = products.map((product) => ({
      token: encodeSecureId(product.id),
      title: product.title,
      slug: product.slug || '',
      updatedAt:
        typeof product.updatedAt === 'string'
          ? product.updatedAt
          : product._docUpdateTime || undefined,
    }));

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
