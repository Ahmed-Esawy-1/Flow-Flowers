'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { MapPin, Search } from 'lucide-react';
import { PageSizeSelector, PaginationBar } from '../common/PaginationControls';
import { useStore } from '../../context/StoreContext';
import { normalizeArabicText } from '../../utils/smartSearch';

export function GovernoratesClient() {
  const { governorates } = useStore();
  const [search, setSearch] = useState('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const sortedGovernorates = useMemo(() => {
    const active = governorates.filter((g) => g.isActive);
    return [...active].sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar'));
  }, [governorates]);

  const filtered = useMemo(() => {
    const norm = normalizeArabicText(search);
    if (!norm) return sortedGovernorates;
    return sortedGovernorates.filter((g) => normalizeArabicText(g.nameAr).includes(norm));
  }, [sortedGovernorates, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedGovernorates = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const scrollToGovernorate = (govId: string) => {
    setHighlightedId(govId);
    const idx = filtered.findIndex((g) => g.id === govId);
    if (idx >= 0) {
      const targetPage = Math.floor(idx / pageSize) + 1;
      setCurrentPage(targetPage);
    }
    setTimeout(() => {
      const el = document.getElementById(`gov-row-${govId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs font-medium text-flow-gold mb-1.5">التوصيل المبرد لجميع أنحاء مصر</p>
        <h1 className="text-3xl font-bold text-flow-ink mb-2">المحافظات وأسعار التوصيل</h1>
        <p className="text-sm text-flow-muted">
          جميع المحافظات مرتبة أبجدياً؛ يمكنك البحث بالاسم أو الضغط على اسم المحافظة للانتقال المباشر إليها.
        </p>
      </div>

      {sortedGovernorates.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-12 text-center">
          <MapPin className="w-8 h-8 text-flow-muted mx-auto mb-3" />
          <p className="text-base font-semibold text-flow-ink">
            لم يتم إتاحة التوصيل للمحافظات بعد
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Search by Name & Page Size */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md min-w-[220px]">
              <Search className="w-4 h-4 text-flow-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                dir={search ? 'auto' : 'rtl'}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="ابحث باسم المحافظة..."
                className="w-full pr-10 pl-4 py-2.5 bg-flow-card border border-flow-border rounded-lg text-sm text-flow-ink text-start focus:outline-none focus:border-flow-accent"
              />
            </div>

            <PageSizeSelector
              id="gov-page-size"
              pageSize={pageSize}
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              totalCount={filtered.length}
              itemLabel="محافظة"
            />
          </div>

          {/* Quick Jump Buttons (click to scroll) */}
          <div className="bg-flow-surface border border-flow-border rounded-xl p-4">
            <p className="text-xs font-semibold text-flow-muted mb-3">انتقال سريع بالضغط على المحافظة:</p>
            <div className="flex flex-wrap gap-2">
              {sortedGovernorates.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => scrollToGovernorate(g.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    highlightedId === g.id
                      ? 'bg-flow-accent text-white border-flow-accent'
                      : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
                  }`}
                >
                  {g.nameAr}
                </button>
              ))}
            </div>
          </div>

          {/* Alphabetical Table / List */}
          <div className="bg-flow-card border border-flow-border rounded-xl overflow-hidden">
            <div className="grid grid-cols-12 px-5 py-3.5 bg-flow-surface text-xs font-semibold text-flow-muted border-b border-flow-border">
              <div className="col-span-5">المحافظة</div>
              <div className="col-span-4">مدة التوصيل التقديرية</div>
              <div className="col-span-3 text-left">سعر التوصيل</div>
            </div>

            <div className="divide-y divide-flow-border">
              {paginatedGovernorates.length === 0 ? (
                <div className="p-8 text-center text-sm text-flow-muted">
                  لا توجد محافظة مطابقة لبحثك.
                </div>
              ) : (
                paginatedGovernorates.map((gov) => {
                  const isHighlighted = highlightedId === gov.id;
                  return (
                    <div
                      key={gov.id}
                      id={`gov-row-${gov.id}`}
                      onClick={() => setHighlightedId(gov.id)}
                      className={`grid grid-cols-12 items-center px-5 py-4 text-sm transition-colors cursor-pointer ${
                        isHighlighted ? 'bg-flow-gold-soft/70' : 'hover:bg-flow-surface/50'
                      }`}
                    >
                      <div className="col-span-5 font-semibold text-flow-ink flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-flow-accent shrink-0" />
                        <span>{gov.nameAr}</span>
                      </div>
                      <div className="col-span-4 text-flow-muted text-xs sm:text-sm">
                        {gov.estimatedDays}
                      </div>
                      <div className="col-span-3 text-left font-bold text-flow-accent tabular-nums">
                        {gov.deliveryPrice.toLocaleString('en-US')} ج.م
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            itemLabel="محافظة"
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      <section className="mt-10 bg-flow-surface border border-flow-border rounded-xl p-6 space-y-3">
        <h2 className="text-lg font-bold text-flow-ink">إرشادات التوصيل وتجهيز الطلبات</h2>
        <p className="text-sm text-flow-muted leading-relaxed">
          يتم تغليف بوكيهات الزفاف والورود الطبيعية بعناية فائقة لحمايتها أثناء الشحن، مع
          التواصل الهاتفي قبل موعد التسليم لتنسيق الاستلام في الوقت المناسب. يُفضل الحجز قبل
          موعد المناسبة بوقت كافٍ خاصة لباقات الزفاف المخصصة.
        </p>
        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm font-semibold">
          <Link href="/shop" className="text-flow-accent hover:underline">
            تصفح المتجر واختيار البوكيه
          </Link>
          <Link href="/shop?discounted=1" className="text-flow-ink hover:text-flow-accent hover:underline">
            مشاهدة العروض والباقات
          </Link>
          <Link href="/" className="text-flow-muted hover:text-flow-ink hover:underline">
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </section>
    </main>
  );
}
