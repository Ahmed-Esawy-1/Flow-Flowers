'use client';

import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { HeroSection } from '../components/storefront/HeroSection';
import { PackagesSection } from '../components/storefront/PackagesSection';
import { ProductSwiperSection } from '../components/storefront/ProductSwiperSection';
import { ReviewsSection } from '../components/storefront/ReviewsSection';

export default function HomePage() {
  const { products } = useStore();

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
      <ReviewsSection />
    </main>
  );
}
