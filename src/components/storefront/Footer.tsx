'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_LOGO_URL } from '../../services/firestoreService';
import { buildWhatsAppLink } from '../../utils/whatsapp';

export function Footer() {
  const { settings, categories } = useStore();
  const topCategories = categories.slice(0, 4);
  const whatsappUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    `مرحباً ${settings.siteName || 'Flow'}، أود التواصل معكم للاستفسار أو الطلب.`
  );

  return (
    <footer className="bg-flow-surface border-t border-flow-border mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span className="w-10 h-10 rounded-full overflow-hidden border border-flow-border bg-flow-card shrink-0">
                <SafeImage
                  src={settings.logoUrl || DEFAULT_LOGO_URL}
                  alt={settings.siteName || 'Flow'}
                  className="w-full h-full object-cover"
                />
              </span>
              <h3
                dir="auto"
                className="text-2xl font-bold text-flow-ink text-start"
                style={{ fontFamily: 'var(--font-brand)' }}
              >
                {settings.siteName || 'Flow'}
              </h3>
            </div>
            <p className="text-sm text-flow-muted leading-relaxed max-w-sm">
              {settings.seoDescription}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-flow-ink mb-3">روابط سريعة وأقسام المتجر</h4>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm text-flow-muted">
              <li>
                <Link href="/" className="hover:text-flow-accent">
                  الصفحة الرئيسية
                </Link>
              </li>
              <li>
                <Link href="/shop" className="hover:text-flow-accent">
                  المتجر الكامل
                </Link>
              </li>
              <li>
                <Link href="/shop?discounted=1" className="hover:text-flow-accent">
                  العروض والخصومات
                </Link>
              </li>
              <li>
                <Link href="/governorates" className="hover:text-flow-accent">
                  أسعار التوصيل للمحافظات
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-flow-accent">
                  سلة المشتريات
                </Link>
              </li>
              {topCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/shop?category=${encodeURIComponent(cat.id)}`}
                    dir="auto"
                    className="hover:text-flow-accent"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-flow-ink mb-3">التواصل والطلبات السريعة</h4>
            <p className="text-sm text-flow-muted mb-3">
              متاحون يومياً لتنسيق بوكيهات الزفاف والمناسبات الخاصة.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-medium rounded-lg hover:bg-flow-accent-hover transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>التواصل عبر الواتس</span>
            </a>
          </div>
        </div>

        <div className="border-t border-flow-border mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-flow-muted">
          <span>© {new Date().getFullYear()} <bdi dir="auto">{settings.siteName || 'Flow'}</bdi>. جميع الحقوق محفوظة.</span>
          <span>توصيل لجميع محافظات مصر مع إمكانية الطلب عبر الموقع أو واتساب</span>
        </div>
      </div>
    </footer>
  );
}
