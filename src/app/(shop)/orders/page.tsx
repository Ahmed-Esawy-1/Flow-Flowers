import type { Metadata } from 'next';
import React from 'react';
import { OrdersClient } from '../../../components/storefront/OrdersClient';

export const metadata: Metadata = {
  title: 'طلباتي',
  robots: { index: false, follow: false },
};

export default function OrdersPage() {
  return <OrdersClient />;
}
