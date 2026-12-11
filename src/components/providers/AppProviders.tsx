'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { AuthProvider } from '../../context/AuthContext';
import { StoreProvider } from '../../context/StoreContext';
import type { InitialStoreCatalog } from '../../lib/server/seo';

function RouteScrollReset({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

  return <>{children}</>;
}

export function AppProviders({
  children,
  initialCatalog,
}: {
  children: React.ReactNode;
  initialCatalog?: InitialStoreCatalog;
}) {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoreProvider initialCatalog={initialCatalog}>
          <RouteScrollReset>{children}</RouteScrollReset>
        </StoreProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
