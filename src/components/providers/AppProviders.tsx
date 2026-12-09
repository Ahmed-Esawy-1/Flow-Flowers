'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CartFeedbackOverlay } from '../common/CartFeedbackOverlay';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { ScrollToTopButton } from '../common/ScrollToTopButton';
import { Footer } from '../storefront/Footer';
import { InternalOfferManager } from '../storefront/InternalOfferManager';
import { Navbar } from '../storefront/Navbar';
import { AuthProvider } from '../../context/AuthContext';
import { StoreProvider } from '../../context/StoreContext';

function FlowShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-flow-canvas text-flow-ink">
      <Navbar />
      <div className="flex-1">{children}</div>
      <Footer />
      <ScrollToTopButton />
      <InternalOfferManager />
      <CartFeedbackOverlay />
    </div>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoreProvider>
          <FlowShell>{children}</FlowShell>
        </StoreProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
