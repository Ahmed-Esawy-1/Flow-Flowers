import React from 'react';
import { StorefrontShell } from '../../components/storefront/StorefrontShell';

export default function ShopGroupLayout({ children }: { children: React.ReactNode }) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
