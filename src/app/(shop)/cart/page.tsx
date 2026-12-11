import type { Metadata } from 'next';
import React from 'react';
import { CartClient } from '../../../components/storefront/CartClient';

export const metadata: Metadata = {
  title: 'سلة المشتريات',
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return <CartClient />;
}
