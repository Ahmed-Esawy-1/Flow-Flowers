import type { Metadata } from 'next';
import React from 'react';
import { LoginClient } from '../../../components/storefront/LoginClient';

export const metadata: Metadata = {
  title: 'تسجيل الدخول',
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <LoginClient />;
}
