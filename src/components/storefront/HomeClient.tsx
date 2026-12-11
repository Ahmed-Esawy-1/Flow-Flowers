'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Flower2, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { HeroSection } from './HeroSection';
import { PackagesSection } from './PackagesSection';
import { ProductSwiperSection } from './ProductSwiperSection';
import { ReviewsSection } from './ReviewsSection';

export function HomeClient() {
  const { products, categories, governorates, settings } = useStore();
  const brandName = settings.siteName || 'Flow';
  const activeGovCount = useMemo(
    () => governorates.filter((g) => g.isActive).length,
    [governorates]
  );

  const discountedProducts = useMemo(
    () => products.filter((p) => p.isDiscounted).slice(0, 15),
    [products]
  );

  const regularProducts = useMemo(
    () => products.filter((p) => !p.isDiscounted).slice(0, 15),
    [products]
  );

  return (
    <main>
      <HeroSection />

      {/* Section 1: Discounts Swiper (max 15, 5->10->15 progressive loading) */}
      <ProductSwiperSection
        sectionId="discounts-section"
        title="الخصومات والعروض"
        subtitle="تخفيضات موسم الزفاف"
        products={discountedProducts}
        emptyMessage="لم يتم إضافة خصومات بعد"
        viewAllPath="/shop?discounted=1"
      />

      {/* Section 2: Separate Products Swiper (max 15, 5->10->15 progressive loading) */}
      <div className="border-t border-flow-border/70">
        <ProductSwiperSection
          sectionId="featured-products-section"
          title="المنتجات المختارة"
          subtitle="بوكيهات الزفاف والهدايا الفاخرة"
          products={regularProducts}
          emptyMessage="لم يتم إضافة منتجات بعد"
          viewAllPath="/shop"
        />
      </div>

      <PackagesSection />

      {/* Editorial Storefront Context & Category/Delivery Internal Links */}
      <section
        aria-label={`عن أتيليه ${brandName} وتنسيقات الزفاف`}
        className="border-b border-flow-border bg-flow-canvas py-14"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl space-y-2.5">
            <p className="text-xs font-medium text-flow-gold">
              حرفة تنسيق الزهور وتجهيز العرائس
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-flow-ink">
              لماذا تختارين <bdi dir="auto">{brandName}</bdi> لبوكيه زفافك ومناسباتك؟
            </h2>
            <p className="text-sm sm:text-base text-flow-muted leading-relaxed">
              في <bdi dir="auto">{brandName}</bdi> نهتم بأدق تفاصيل البوكيه من اختيار ألوان الورد
              الطبيعي والمجفف وحتى التغليف النهائي، لتصلك الباقة بنفس النضارة والشكل المعتمد في
              الصور مع متابعة مباشرة لموعد التسليم.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <article className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-2.5">
              <Flower2 className="w-6 h-6 text-flow-accent" />
              <h3 className="text-base font-bold text-flow-ink">
                تنسيقات مصممة خصيصاً لذوقك
              </h3>
              <p className="text-sm text-flow-muted leading-relaxed">
                مسكات عرائس وبوكيهات خطوبة وهدايا زهور بألوان متناسقة تناسب الفستان وقاعة الحفل،
                مع تفاصيل واضحة ومقاسات دقيقة لكل منتج.
              </p>
              <Link
                href="/shop"
                className="inline-block text-xs font-semibold text-flow-accent hover:underline pt-1"
              >
                تصفح جميع البوكيهات
              </Link>
            </article>

            <article className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-2.5">
              <Truck className="w-6 h-6 text-flow-accent" />
              <h3 className="text-base font-bold text-flow-ink">
                توصيل لجميع المحافظات
              </h3>
              <p className="text-sm text-flow-muted leading-relaxed">
                نغطي {activeGovCount > 0 ? `${activeGovCount} محافظة` : 'مختلف محافظات مصر'} مع
                توضيح تكلفة الشحن ومدة التوصيل التقديرية مسبقاً قبل تأكيد الطلب.
              </p>
              <Link
                href="/governorates"
                className="inline-block text-xs font-semibold text-flow-accent hover:underline pt-1"
              >
                عرض المحافظات وأسعار التوصيل
              </Link>
            </article>

            <article className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-2.5">
              <ShieldCheck className="w-6 h-6 text-flow-accent" />
              <h3 className="text-base font-bold text-flow-ink">
                عروض وباقات متكاملة للعرائس
              </h3>
              <p className="text-sm text-flow-muted leading-relaxed">
                يمكنك اختيار باقة زفاف كاملة أو الاستفادة من الخصومات الموسمية وطلب التنسيق
                مباشرة عبر الموقع أو بالتواصل الفوري عبر واتساب.
              </p>
              <Link
                href="/shop?discounted=1"
                className="inline-block text-xs font-semibold text-flow-accent hover:underline pt-1"
              >
                مشاهدة العروض الحالية
              </Link>
            </article>
          </div>

          {categories.length > 0 && (
            <div className="pt-2 border-t border-flow-border/70">
              <h3 className="text-sm font-semibold text-flow-ink mb-3">
                أقسام المتجر السريعة
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/shop?category=${encodeURIComponent(cat.id)}`}
                    dir="auto"
                    className="px-4 py-2 bg-flow-surface border border-flow-border rounded-lg text-xs sm:text-sm font-medium text-flow-ink hover:border-flow-accent hover:text-flow-accent transition-colors"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <ReviewsSection />
    </main>
  );
}
