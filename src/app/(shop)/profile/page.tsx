import type { Metadata } from 'next';
import React from 'react';
import { ProfileClient } from '../../../components/storefront/ProfileClient';

export const metadata: Metadata = {
  title: 'الملف الشخصي',
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <ProfileClient />;
}
