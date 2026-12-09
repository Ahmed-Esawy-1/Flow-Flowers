'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Flower2, ShoppingBag } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { RichDescriptionView } from '../common/RichDescriptionView';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_HERO_DESCRIPTION,
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_TITLE,
} from '../../services/firestoreService';
import type { Product } from '../../types';
import { encodeSecureId } from '../../utils/urlCodec';

export function HeroSection() {
  const router = useRouter();
  const { products, settings, addToCart } = useStore();
  const heroProducts = products.filter((p) => p.isHero);
  const slides = heroProducts.length > 0 ? heroProducts : products.slice(0, 5);

  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const [selectedColor, setSelectedColor] = useState('');

  const dragStartX = useRef<number | null>(null);
  const movedDist = useRef(0);

  useEffect(() => {
    if (slides.length <= 1 || modalProduct) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [slides.length, modalProduct]);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  const active = slides.length > 0 ? slides[index] || slides[0] : null;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!active) return;
    dragStartX.current = e.clientX;
    movedDist.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!active || dragStartX.current === null) return;
    const diff = e.clientX - dragStartX.current;
    movedDist.current = Math.abs(diff);
    setDragOffset(diff);
  };

  const handlePointerEnd = () => {
    if (!active || dragStartX.current === null) return;
    const diff = dragOffset;
    dragStartX.current = null;
    setDragOffset(0);

    if (slides.length > 1 && Math.abs(diff) > 45) {
      if (diff > 0) {
        setIndex((prev) => (prev + 1) % slides.length);
      } else {
        setIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
    }
  };

  const openDetailsModal = () => {
    if (!active || movedDist.current > 10) return;
    setSelectedColor(active.colors?.[0] || '');
    setModalProduct(active);
  };

  const modalPrice =
    modalProduct && modalProduct.isDiscounted && modalProduct.discountPrice
      ? modalProduct.discountPrice
      : modalProduct?.price || 0;

  const heroEyebrow =
    settings.heroEyebrow !== undefined
      ? settings.heroEyebrow.trim()
      : DEFAULT_HERO_EYEBROW;
  const heroTitle =
    settings.heroTitle !== undefined
      ? settings.heroTitle.trim()
      : DEFAULT_HERO_TITLE;
  const heroDescription =
    settings.heroDescription !== undefined
      ? settings.heroDescription.trim()
      : DEFAULT_HERO_DESCRIPTION;

  return (
    <>
      <section
        id="hero-section"
        aria-label={`معرض بوكيهات ${settings.siteName || 'Flow'} الرئيسي`}
        className="relative bg-flow-surface border-b border-flow-border overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Editorial Hero Copy & Text */}
            <div className="lg:col-span-5 space-y-5 text-right">
              {heroEyebrow && (
                <p className="text-xs sm:text-sm font-semibold text-flow-gold">{heroEyebrow}</p>
              )}
              {heroTitle && (
                <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-flow-ink leading-tight">
                  {heroTitle}
                </h1>
              )}
              {heroDescription && (
                <p className="text-sm sm:text-base text-flow-muted leading-relaxed">
                  {heroDescription}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/shop"
                  className="px-6 py-3 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover transition-colors"
                >
                  تصفح المتجر
                </Link>
                <Link
                  href="/shop?discounted=1"
                  className="px-5 py-3 bg-flow-card border border-flow-border text-flow-ink text-sm font-medium rounded-lg hover:border-flow-accent transition-colors"
                >
                  عروض الزفاف
                </Link>
              </div>
            </div>

            {/* Pure Swipeable Hero Image Showcase (no overlaid details, no nav arrows) */}
            <div className="lg:col-span-7 select-none">
              {active ? (
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  onPointerLeave={handlePointerEnd}
                  onClick={openDetailsModal}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') openDetailsModal();
                  }}
                  aria-label={`عرض تفاصيل ${active.title}`}
                  className="relative w-full aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden border border-flow-border bg-flow-card cursor-pointer touch-pan-y shadow-sm"
                >
                  <div
                    className="w-full h-full transition-transform duration-300 ease-out"
                    style={{
                      transform: `translateX(${dragOffset * 0.35}px)`,
                    }}
                  >
                    <SafeImage
                      src={active.images?.[0]}
                      alt={active.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden border border-flow-border bg-gradient-to-br from-flow-surface via-flow-canvas to-flow-gold-soft flex flex-col items-center justify-center p-6 text-center shadow-sm">
                  <Flower2 className="w-10 h-10 text-flow-accent/60 mb-3" strokeWidth={1.5} />
                  <p className="text-sm font-semibold text-flow-ink">لم يتم إضافة منتجات بعد</p>
                </div>
              )}

              {/* Subtle Proportional Indicators Only (no arrows, no overlaid product details) */}
              {slides.length > 1 && (
                <div className="flex items-center justify-center gap-2 mt-4">
                  {slides.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setIndex(i)}
                      aria-label={`الانتقال إلى ${s.title}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        i === index ? 'w-7 bg-flow-accent' : 'w-2 bg-flow-border hover:bg-flow-muted'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Hero Product Details Modal (Locks screen scroll & close button outside on top) */}
      <ModalShell
        isOpen={Boolean(modalProduct)}
        onClose={() => setModalProduct(null)}
        maxWidthClass="max-w-2xl"
      >
        {modalProduct && (
          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6 aspect-[4/3] md:aspect-auto bg-flow-surface">
              <SafeImage
                src={modalProduct.images?.[0]}
                alt={modalProduct.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-6 p-6 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-flow-muted mb-1">{modalProduct.categoryName}</p>
                <h2 className="text-xl font-bold text-flow-ink mb-2">{modalProduct.title}</h2>
                <RichDescriptionView text={modalProduct.description} className="text-flow-muted mb-4" />

                {modalProduct.colors.length > 0 && (
                  <div className="space-y-1.5 mb-4">
                    <span className="text-xs font-semibold text-flow-ink">اللون:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {modalProduct.colors.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setSelectedColor(c)}
                          className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                            (selectedColor || modalProduct.colors[0]) === c
                              ? 'bg-flow-accent text-white border-flow-accent'
                              : 'bg-flow-surface text-flow-ink border-flow-border'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-flow-border">
                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-xl font-bold text-flow-accent">
                    {modalPrice.toLocaleString('en-US')} ج.م
                  </span>
                  {modalProduct.isDiscounted && modalProduct.discountPrice && (
                    <span className="text-xs text-flow-muted line-through">
                      {modalProduct.price.toLocaleString('en-US')} ج.م
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      const ok = addToCart(
                        {
                          id: modalProduct.id,
                          title: modalProduct.title,
                          price: modalPrice,
                          image: modalProduct.images?.[0] || '',
                          selectedColor: selectedColor || modalProduct.colors?.[0] || '',
                        },
                        1,
                        e.currentTarget
                      );
                      if (ok) setModalProduct(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>أضف للسلة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = `/product/${encodeSecureId(modalProduct.id)}`;
                      setModalProduct(null);
                      router.push(target);
                    }}
                    className="py-2.5 px-4 bg-flow-surface text-flow-ink text-xs font-semibold rounded-lg hover:bg-flow-border/60 cursor-pointer"
                  >
                    صفحة المنتج
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalShell>
    </>
  );
}
