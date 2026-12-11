'use client';

import React from 'react';
import { CartFeedbackOverlay } from '../common/CartFeedbackOverlay';
import { ScrollToTopButton } from '../common/ScrollToTopButton';
import { Footer } from './Footer';
import { InternalOfferManager } from './InternalOfferManager';
import { Navbar } from './Navbar';

export function StorefrontShell({ children }: { children: React.ReactNode }) {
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
