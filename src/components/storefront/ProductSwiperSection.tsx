'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../../types';
import { ProductCard } from './ProductCard';

interface ProductSwiperSectionProps {
  sectionId?: string;
  title: string;
  subtitle: string;
  products: Product[];
  emptyMessage?: string;
  viewAllPath?: string;
}

export function ProductSwiperSection({
  sectionId,
  title,
  subtitle,
  products,
  emptyMessage = 'لم يتم إضافة منتجات بعد',
  viewAllPath = '/shop',
}: ProductSwiperSectionProps) {
  // Max 15 items per swiper section
  const pool = useMemo(() => products.slice(0, 15), [products]);

  // Progressive loading: starts at 5, loads +5 at item 4 (index 3), +5 at item 9 (index 8)
  const [loadedCount, setLoadedCount] = useState(5);
  const [activeIndex, setActiveIndex] = useState(0);
  const [cardsPerView, setCardsPerView] = useState(4);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const pointerStartX = useRef<number | null>(null);
  const movedDistRef = useRef(0);

  useEffect(() => {
    const updatePerView = () => {
      if (window.innerWidth < 640) setCardsPerView(2);
      else if (window.innerWidth < 1024) setCardsPerView(3);
      else setCardsPerView(4);
    };
    updatePerView();
    window.addEventListener('resize', updatePerView);
    return () => window.removeEventListener('resize', updatePerView);
  }, []);

  const visibleProducts = pool.slice(0, Math.min(loadedCount, pool.length));
  const maxReachableIndex = Math.max(0, pool.length - cardsPerView);
  const safeActiveIndex = Math.min(activeIndex, maxReachableIndex);
  const canGoPrev = safeActiveIndex > 0;
  const canGoNext = safeActiveIndex < maxReachableIndex;
  const canSwipe = maxReachableIndex > 0;

  const maybeLoadMore = (nextIdx: number) => {
    // When reaching item #4 (index 3 -> second-to-last of 5), load 5 more
    if (nextIdx >= 3 && loadedCount < 10 && pool.length > 5) {
      setLoadedCount(10);
    }
    // When reaching item #9 (index 8 -> second-to-last of 10), load 5 more
    if (nextIdx >= 8 && loadedCount < 15 && pool.length > 10) {
      setLoadedCount(15);
    }
  };

  const goTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(nextIdx, maxReachableIndex));
    if (clamped === safeActiveIndex) return;
    maybeLoadMore(clamped + cardsPerView - 1);
    maybeLoadMore(clamped);
    setActiveIndex(clamped);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canSwipe) return;
    pointerStartX.current = e.clientX;
    movedDistRef.current = 0;
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!canSwipe || !isDragging || pointerStartX.current === null) return;
    let diff = e.clientX - pointerStartX.current;
    if (!canGoNext && diff > 0) diff = 0;
    if (!canGoPrev && diff < 0) diff = 0;
    movedDistRef.current = Math.max(movedDistRef.current, Math.abs(diff));
    setDragOffsetPx(diff);
  };

  const handlePointerEnd = () => {
    if (!isDragging || pointerStartX.current === null) return;
    const diff = dragOffsetPx;
    pointerStartX.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);

    if (canSwipe && Math.abs(diff) > 40) {
      if (diff > 0 && canGoNext) {
        goTo(safeActiveIndex + 1);
      } else if (diff < 0 && canGoPrev) {
        goTo(safeActiveIndex - 1);
      }
    }
  };

  const handleClickCapture = (e: React.MouseEvent) => {
    if (movedDistRef.current > 8) {
      e.preventDefault();
      e.stopPropagation();
      movedDistRef.current = 0;
    }
  };

  const stepPercent = 100 / cardsPerView;
  const translatePercent = safeActiveIndex * stepPercent;

  return (
    <section id={sectionId} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium text-flow-gold mb-1.5">{subtitle}</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-flow-ink">{title}</h2>
        </div>

        {/* Navigation Arrows on the LEFT side in natural RTL direction */}
        {pool.length > 0 && (
          <div className="flex items-center gap-3 self-end sm:self-auto">
            <Link
              href={viewAllPath}
              className="text-xs font-semibold text-flow-accent hover:underline whitespace-nowrap shrink-0"
            >
              عرض الكل
            </Link>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (canGoPrev) goTo(safeActiveIndex - 1);
                }}
                disabled={!canGoPrev}
                aria-disabled={!canGoPrev}
                aria-label="السابق"
                className="w-10 h-10 rounded-lg border border-flow-border bg-flow-card text-flow-ink hover:border-flow-accent disabled:opacity-35 disabled:bg-flow-surface disabled:text-flow-muted disabled:hover:border-flow-border disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (canGoNext) goTo(safeActiveIndex + 1);
                }}
                disabled={!canGoNext}
                aria-disabled={!canGoNext}
                aria-label="التالي"
                className="w-10 h-10 rounded-lg border border-flow-border bg-flow-card text-flow-ink hover:border-flow-accent disabled:opacity-35 disabled:bg-flow-surface disabled:text-flow-muted disabled:hover:border-flow-border disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {pool.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-flow-muted">{emptyMessage}</p>
        </div>
      ) : (
        /* Scrollbar-free overflow-hidden Swiper Track */
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          onClickCapture={handleClickCapture}
          className={`overflow-hidden select-none touch-pan-y ${
            canSwipe ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        >
          <div
            className="flex items-stretch"
            style={{
              transform: `translateX(calc(${translatePercent}% + ${dragOffsetPx}px))`,
              transition: isDragging ? 'none' : 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {visibleProducts.map((product) => (
              <div
                key={product.id}
                className="shrink-0 px-1.5 sm:px-2.5 flex"
                style={{ width: `${100 / cardsPerView}%` }}
              >
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
