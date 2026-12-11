import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: {
    default: 'لوحة التحكم',
    template: '%s | لوحة تحكم Flow',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
