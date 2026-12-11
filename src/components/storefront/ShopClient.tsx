'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { PageSizeSelector, PaginationBar } from '../common/PaginationControls';
import { stripRichFormatting } from '../common/RichDescriptionView';
import { useStore } from '../../context/StoreContext';
import { sanitizeText } from '../../utils/sanitizer';
import { smartSearchScore } from '../../utils/smartSearch';
import { DualPriceRange } from './DualPriceRange';
import { ProductCard } from './ProductCard';

function ShopContent() {
  const searchParams = useSearchParams();
  const initialDiscountedOnly = searchParams.get('discounted') === '1';
  const initialQueryParam = searchParams.get('q') || '';
  const initialCategoryParam = searchParams.get('category') || 'all';
  const { products, categories, colors: managedColors } = useStore();
  const productsTopRef = useRef<HTMLDivElement | null>(null);

  const priceBounds = useMemo(() => {
    const prices = products.map((p) =>
      p.isDiscounted && p.discountPrice ? p.discountPrice : p.price
    );
    if (prices.length === 0) return { min: 0, max: 5000 };
    const min = Math.floor(Math.min(...prices) / 50) * 50;
    const max = Math.ceil(Math.max(...prices) / 50) * 50;
    return { min, max };
  }, [products]);

  const allColors = useMemo(() => {
    const set = new Set<string>();
    managedColors.forEach((c) => {
      const clean = c.name.trim();
      if (clean) set.add(clean);
    });
    products.forEach((p) =>
      p.colors.forEach((c) => {
        const clean = c.trim();
        if (clean) set.add(clean);
      })
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [managedColors, products]);

  const [query, setQuery] = useState(initialQueryParam);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryParam);
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [onlyDiscounted, setOnlyDiscounted] = useState(initialDiscountedOnly);

  useEffect(() => {
    setOnlyDiscounted(initialDiscountedOnly);
  }, [initialDiscountedOnly]);

  useEffect(() => {
    setSelectedCategory(initialCategoryParam);
  }, [initialCategoryParam]);

  useEffect(() => {
    if (initialQueryParam) {
      setQuery(initialQueryParam);
    }
  }, [initialQueryParam]);

  const [minPrice, setMinPrice] = useState<number>(priceBounds.min);
  const [maxPrice, setMaxPrice] = useState<number>(priceBounds.max);
  const [pageSize, setPageSize] = useState<number>(12);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const filteredProducts = useMemo(() => {
    const cleanQ = sanitizeText(query, 100);
    return products
      .map((p) => {
        const effPrice = p.isDiscounted && p.discountPrice ? p.discountPrice : p.price;
        if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return null;
        if (selectedColor !== 'all' && !p.colors.includes(selectedColor)) return null;
        if (onlyDiscounted && !p.isDiscounted) return null;
        if (effPrice < minPrice || effPrice > maxPrice) return null;

        const score = cleanQ
          ? smartSearchScore(cleanQ, [
              p.title,
              stripRichFormatting(p.description),
              p.categoryName,
              ...p.colors,
            ])
          : 1;

        if (score <= 0) return null;
        return { product: p, score };
      })
      .filter((item): item is { product: (typeof products)[number]; score: number } => item !== null)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.product);
  }, [products, query, selectedCategory, selectedColor, onlyDiscounted, minPrice, maxPrice]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safePage, pageSize]);

  const scrollToFilteredProducts = () => {
    setTimeout(() => {
      productsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const applyAndScrollTop = () => {
    setDrawerOpen(false);
    setCurrentPage(1);
    scrollToFilteredProducts();
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedColor('all');
    setOnlyDiscounted(false);
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
    setCurrentPage(1);
    scrollToFilteredProducts();
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 relative">
      {/* Header & Smart Search Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6 pb-6 border-b border-flow-border">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-flow-gold mb-1">كتالوج Flow الكامل</p>
          <h1 className="text-3xl font-bold text-flow-ink mb-2">المتجر وتشكيلة البوكيهات</h1>
          <p className="text-sm text-flow-muted leading-relaxed">
            اكتشف باقات الزفاف ومسكات العرائس والورود الطبيعية والمجففة، مع إمكانية التصفية حسب التصنيف واللون والميزانية{' '}
            <Link href="/governorates" className="text-flow-accent font-medium hover:underline">
              والتوصيل لجميع محافظات مصر
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <Search className="w-4 h-4 text-flow-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              dir={query ? 'auto' : 'rtl'}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ابحث بالاسم أو النوع..."
              className="w-full pr-10 pl-8 py-2.5 bg-flow-card border border-flow-border rounded-lg text-sm text-flow-ink text-start focus:outline-none focus:border-flow-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCurrentPage(1);
                }}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-flow-muted hover:text-flow-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <PageSizeSelector
            id="shop-page-size"
            pageSize={pageSize}
            onChange={(nextSize) => {
              setPageSize(nextSize);
              setCurrentPage(1);
            }}
            totalCount={filteredProducts.length}
            itemLabel="منتج"
            options={[12, 24, 48, 96]}
          />
        </div>
      </div>

      {/* Crawl-friendly Category Links Strip */}
      {categories.length > 0 && (
        <nav
          aria-label="تصفح تصنيفات المتجر"
          className="flex flex-wrap items-center gap-2 mb-6"
        >
          <Link
            href="/shop"
            onClick={() => {
              setSelectedCategory('all');
              setOnlyDiscounted(false);
              setCurrentPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              selectedCategory === 'all' && !onlyDiscounted
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
            }`}
          >
            جميع البوكيهات
          </Link>
          <Link
            href="/shop?discounted=1"
            onClick={() => {
              setSelectedCategory('all');
              setOnlyDiscounted(true);
              setCurrentPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              onlyDiscounted
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
            }`}
          >
            العروض والخصومات
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/shop?category=${encodeURIComponent(cat.id)}`}
              onClick={() => {
                setSelectedCategory(cat.id);
                setOnlyDiscounted(false);
                setCurrentPage(1);
              }}
              dir="auto"
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                selectedCategory === cat.id && !onlyDiscounted
                  ? 'bg-flow-accent text-white border-flow-accent'
                  : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
              }`}
            >
              {cat.name}
            </Link>
          ))}
        </nav>
      )}

      {/* Fixed Middle-Right Floating Filter Tab Button */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label="فتح الفلترة"
        className="fixed right-0 top-1/2 -translate-y-1/2 z-30 flex items-center gap-2 py-3 px-3.5 bg-flow-accent text-white text-xs sm:text-sm font-semibold rounded-l-xl shadow-lg hover:bg-flow-accent-hover transition-all cursor-pointer"
      >
        <SlidersHorizontal className="w-4 h-4 shrink-0" />
        <span>الفلترة</span>
      </button>

      {/* Right-to-Left Slide-Over Filter Drawer */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      >
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setDrawerOpen(false)}
        />

        <aside
          className={`fixed top-0 right-0 h-full w-80 max-w-[88vw] bg-flow-card border-l border-flow-border shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
            drawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          aria-label="تصفية المنتجات"
        >
          <div className="px-5 py-4 border-b border-flow-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-flow-accent" />
              <h2 className="text-base font-bold text-flow-ink">تصفية النتائج</h2>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="إغلاق الفلترة"
              className="w-8 h-8 rounded-lg bg-flow-surface text-flow-ink hover:bg-flow-border/70 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6 overscroll-contain">
            {/* Category Filter */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-flow-muted">التصنيف</h3>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setCurrentPage(1);
                    scrollToFilteredProducts();
                  }}
                  className={`text-right px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-flow-accent text-white font-semibold'
                      : 'text-flow-ink hover:bg-flow-surface'
                  }`}
                >
                  جميع التصنيفات
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    dir="auto"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setCurrentPage(1);
                      scrollToFilteredProducts();
                    }}
                    className={`text-start px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                      selectedCategory === cat.id
                        ? 'bg-flow-accent text-white font-semibold'
                        : 'text-flow-ink hover:bg-flow-surface'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Filter */}
            <div className="space-y-2.5 pt-4 border-t border-flow-border/70">
              <h3 className="text-xs font-semibold text-flow-muted">اللون</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedColor('all');
                    setCurrentPage(1);
                    scrollToFilteredProducts();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    selectedColor === 'all'
                      ? 'bg-flow-accent text-white border-flow-accent'
                      : 'bg-flow-surface text-flow-ink border-flow-border hover:border-flow-accent'
                  }`}
                >
                  الكل
                </button>
                {allColors.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => {
                      setSelectedColor(col);
                      setCurrentPage(1);
                      scrollToFilteredProducts();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selectedColor === col
                        ? 'bg-flow-accent text-white border-flow-accent'
                        : 'bg-flow-surface text-flow-ink border-flow-border hover:border-flow-accent'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>

            {/* RTL Dual-Thumb Single Range Price Filter */}
            <div className="space-y-2.5 pt-4 border-t border-flow-border/70">
              <h3 className="text-xs font-semibold text-flow-muted">نطاق السعر</h3>
              <DualPriceRange
                minBound={priceBounds.min}
                maxBound={priceBounds.max}
                minValue={minPrice}
                maxValue={maxPrice}
                onChange={(min, max) => {
                  setMinPrice(min);
                  setMaxPrice(max);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Discounted Toggle */}
            <div className="pt-4 border-t border-flow-border/70">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-sm font-medium text-flow-ink">المنتجات المخفضة فقط</span>
                <input
                  type="checkbox"
                  checked={onlyDiscounted}
                  onChange={(e) => {
                    setOnlyDiscounted(e.target.checked);
                    setCurrentPage(1);
                    scrollToFilteredProducts();
                  }}
                  className="w-4 h-4 accent-flow-accent"
                />
              </label>
            </div>
          </div>

          <div className="p-4 border-t border-flow-border bg-flow-surface/60 flex items-center gap-2.5">
            <button
              type="button"
              onClick={applyAndScrollTop}
              className="flex-1 py-2.5 px-4 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
            >
              عرض المنتجات ({filteredProducts.length})
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="py-2.5 px-4 bg-flow-card border border-flow-border text-flow-ink text-sm font-medium rounded-lg hover:bg-flow-surface cursor-pointer"
            >
              مسح
            </button>
          </div>
        </aside>
      </div>

      {/* Product Grid Top Anchor */}
      <div ref={productsTopRef} className="scroll-mt-24 space-y-6">
        <div className="flex items-center justify-between text-xs text-flow-muted tabular-nums">
          <span>عدد النتائج: {filteredProducts.length} منتج</span>
          {query && <span>نتائج البحث عن «{sanitizeText(query, 40)}»</span>}
        </div>

        {products.length === 0 ? (
          <div className="bg-flow-card border border-flow-border rounded-xl p-12 text-center">
            <p className="text-base font-semibold text-flow-ink">
              {onlyDiscounted ? 'لم يتم إضافة خصومات بعد' : 'لم يتم إضافة منتجات بعد'}
            </p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-flow-card border border-flow-border rounded-xl p-12 text-center">
            <p className="text-base font-semibold text-flow-ink mb-2">
              لم يتم العثور على بوكيهات مطابقة لهذه التصفية
            </p>
            <p className="text-sm text-flow-muted mb-5">
              جرّب تعديل نطاق السعر أو مسح كلمات البحث
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
            >
              عرض جميع البوكيهات
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
              {paginatedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredProducts.length}
              pageSize={pageSize}
              itemLabel="منتج"
              onPageChange={(nextPage) => {
                setCurrentPage(nextPage);
                scrollToFilteredProducts();
              }}
            />
          </>
        )}
      </div>
    </main>
  );
}

export function ShopClient() {
  return (
    <Suspense
      fallback={
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-flow-muted">
          جاري تحميل المتجر...
        </main>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
