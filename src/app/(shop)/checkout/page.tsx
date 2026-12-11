import type { Metadata } from 'next';
import React from 'react';
import { CheckoutClient } from '../../../components/storefront/CheckoutClient';

export const metadata: Metadata = {
  title: 'إتمام الطلب',
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
