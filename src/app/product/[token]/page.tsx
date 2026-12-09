import React from 'react';
import { ProductDetailClient } from '../../../components/storefront/ProductDetailClient';

export default async function ProductDetailRoutePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ProductDetailClient encodedToken={decodeURIComponent(token)} />;
}
