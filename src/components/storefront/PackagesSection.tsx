'use client';

import React from 'react';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { RichDescriptionView } from '../common/RichDescriptionView';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import { getImageFrameClasses } from '../../utils/imageDisplay';
import { buildWhatsAppLink, formatSingleItemWhatsAppMessage } from '../../utils/whatsapp';

export function PackagesSection() {
  const { packages, settings, addToCart } = useStore();
  // Stacked vertically, max 10 items
  const visiblePackages = packages.filter((p) => p.isActive).slice(0, 10);

  if (visiblePackages.length === 0) {
    return null;
  }

  return (
    <section
      id="packages-section"
      className="bg-flow-surface/70 border-y border-flow-border py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <p className="text-xs font-medium text-flow-gold mb-1.5">
            تجهيز متكامل ليوم الزفاف والخطوبة
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-flow-ink">
            الباقات والعروض الخاصة
          </h2>
        </div>

        <div className="flex flex-col gap-6">
          {visiblePackages.map((pkg, idx) => {
            const finalPrice =
              pkg.discountPrice && pkg.discountPrice > 0 ? pkg.discountPrice : pkg.price;
            const frameClasses = getImageFrameClasses(pkg.imageShape, pkg.imageFit);
            return (
              <article
                key={pkg.id}
                className="bg-flow-card border border-flow-border rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center"
              >
                <div className="md:col-span-4 w-full bg-flow-surface flex items-center justify-center">
                  <div className={frameClasses.outerClass}>
                    <div className={frameClasses.innerClass}>
                      <SafeImage
                        src={pkg.image}
                        alt={pkg.title}
                        className={frameClasses.imgClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="md:col-span-8 p-6 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-flow-muted mb-1 tabular-nums">
                      باقة {String(idx + 1).padStart(2, '0')} · عرض متكامل
                    </div>
                    <h3 dir="auto" className="text-xl font-bold text-flow-ink mb-2 text-start">
                      {pkg.title}
                    </h3>
                    <RichDescriptionView text={pkg.description} className="text-flow-muted" />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-flow-border/70">
                    <div className="flex items-baseline gap-2.5 tabular-nums">
                      <span className="text-xl font-bold text-flow-accent">
                        {finalPrice.toLocaleString('en-US')} ج.م
                      </span>
                      {pkg.discountPrice && pkg.discountPrice < pkg.price && (
                        <span className="text-sm text-flow-muted line-through">
                          {pkg.price.toLocaleString('en-US')} ج.م
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={(e) =>
                          addToCart(
                            {
                              id: pkg.id,
                              title: pkg.title,
                              price: finalPrice,
                              image: pkg.image,
                              isPackage: true,
                            },
                            1,
                            e.currentTarget
                          )
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>أضف الباقة للسلة</span>
                      </button>

                      <a
                        href={buildWhatsAppLink(
                          settings.whatsappNumber,
                          formatSingleItemWhatsAppMessage({
                            siteName: settings.siteName || 'Flow',
                            title: pkg.title,
                            price: finalPrice,
                            isPackage: true,
                          })
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-surface border border-flow-border text-flow-ink text-sm font-medium rounded-lg hover:border-flow-accent transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4 text-flow-accent" />
                        <span>طلب عبر واتساب</span>
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
