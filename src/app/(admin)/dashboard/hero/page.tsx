'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Pencil, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { PageSizeSelector, PaginationBar } from '../../../../components/common/PaginationControls';
import { SafeImage } from '../../../../components/common/SafeImage';
import { useStore } from '../../../../context/StoreContext';
import {
  DEFAULT_HERO_DESCRIPTION,
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_TITLE,
  saveHeroProductsOrder,
  saveProduct,
  saveSiteSettings,
  sortHeroProducts,
} from '../../../../services/firestoreService';
import type { ImageFit, ImageShape, Product } from '../../../../types';
import {
  getImageAspectClass,
  getImageFitClass,
  IMAGE_FIT_OPTIONS,
  IMAGE_SHAPE_OPTIONS,
  resolveImageFit,
  resolveImageShape,
} from '../../../../utils/imageDisplay';
import { encodeSecureId } from '../../../../utils/urlCodec';

export default function HeroProductsPage() {
  const { products, settings, refreshCatalog, notifySuccess, notifyError } = useStore();
  const heroProducts = useMemo(() => sortHeroProducts(products), [products]);
  const nonHeroProducts = useMemo(() => products.filter((p) => !p.isHero), [products]);
  const [selectedToAdd, setSelectedToAdd] = useState(nonHeroProducts[0]?.id || '');
  const [busy, setBusy] = useState(false);

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(heroProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedHero = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return heroProducts.slice(start, start + pageSize);
  }, [heroProducts, safePage, pageSize]);

  const [heroEyebrow, setHeroEyebrow] = useState(
    settings.heroEyebrow !== undefined ? settings.heroEyebrow : DEFAULT_HERO_EYEBROW
  );
  const [heroTitle, setHeroTitle] = useState(
    settings.heroTitle !== undefined ? settings.heroTitle : DEFAULT_HERO_TITLE
  );
  const [heroDescription, setHeroDescription] = useState(
    settings.heroDescription !== undefined ? settings.heroDescription : DEFAULT_HERO_DESCRIPTION
  );
  const [savingCopy, setSavingCopy] = useState(false);

  useEffect(() => {
    setHeroEyebrow(
      settings.heroEyebrow !== undefined ? settings.heroEyebrow : DEFAULT_HERO_EYEBROW
    );
    setHeroTitle(settings.heroTitle !== undefined ? settings.heroTitle : DEFAULT_HERO_TITLE);
    setHeroDescription(
      settings.heroDescription !== undefined ? settings.heroDescription : DEFAULT_HERO_DESCRIPTION
    );
  }, [settings.heroEyebrow, settings.heroTitle, settings.heroDescription]);

  const initialHeroEyebrow =
    settings.heroEyebrow !== undefined ? settings.heroEyebrow : DEFAULT_HERO_EYEBROW;
  const initialHeroTitle =
    settings.heroTitle !== undefined ? settings.heroTitle : DEFAULT_HERO_TITLE;
  const initialHeroDescription =
    settings.heroDescription !== undefined
      ? settings.heroDescription
      : DEFAULT_HERO_DESCRIPTION;

  const hasHeroCopyChanges =
    heroEyebrow !== initialHeroEyebrow ||
    heroTitle !== initialHeroTitle ||
    heroDescription !== initialHeroDescription;

  const effectiveSelectedToAdd = nonHeroProducts.some((p) => p.id === selectedToAdd)
    ? selectedToAdd
    : nonHeroProducts[0]?.id || '';

  const handleSaveHeroCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCopy(true);
    try {
      await saveSiteSettings({
        ...settings,
        heroEyebrow,
        heroTitle,
        heroDescription,
      });
      await refreshCatalog();
      notifySuccess('تم حفظ نصوص الواجهة الرئيسية بنجاح');
    } catch {
      notifyError('تعذر حفظ نصوص الهيرو');
    } finally {
      setSavingCopy(false);
    }
  };

  const handleResetDefaultCopy = () => {
    setHeroEyebrow(DEFAULT_HERO_EYEBROW);
    setHeroTitle(DEFAULT_HERO_TITLE);
    setHeroDescription(DEFAULT_HERO_DESCRIPTION);
  };

  const toggleHeroStatus = async (productId: string, nextHero: boolean) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setBusy(true);
    try {
      await saveProduct(
        {
          ...prod,
          isHero: nextHero,
          ...(nextHero ? { heroOrder: heroProducts.length + 1 } : {}),
        },
        false
      );
      await refreshCatalog();
      notifySuccess(
        nextHero
          ? `تمت إضافة «${prod.title}» إلى واجهة الهيرو`
          : `تمت إزالة «${prod.title}» من واجهة الهيرو`
      );
    } catch {
      notifyError('تعذر تحديث حالة الهيرو');
    } finally {
      setBusy(false);
    }
  };

  const moveHeroProduct = async (productId: string, direction: -1 | 1) => {
    const currentIdx = heroProducts.findIndex((p) => p.id === productId);
    const targetIdx = currentIdx + direction;
    if (currentIdx < 0 || targetIdx < 0 || targetIdx >= heroProducts.length) return;

    const reordered = [...heroProducts];
    const [moved] = reordered.splice(currentIdx, 1);
    reordered.splice(targetIdx, 0, moved);

    setBusy(true);
    try {
      await saveHeroProductsOrder(
        reordered.map((item, idx) => ({ id: item.id, heroOrder: idx + 1 }))
      );
      await refreshCatalog();
      notifySuccess('تم تحديث ترتيب منتجات الهيرو بنجاح');
    } catch {
      notifyError('تعذر حفظ ترتيب منتجات الهيرو');
    } finally {
      setBusy(false);
    }
  };

  const updateHeroImageDisplay = async (
    prod: Product,
    updates: { imageShape?: ImageShape; imageFit?: ImageFit }
  ) => {
    setBusy(true);
    try {
      await saveProduct(
        {
          ...prod,
          imageShape: updates.imageShape ?? resolveImageShape(prod.imageShape),
          imageFit: updates.imageFit ?? resolveImageFit(prod.imageFit),
        },
        false
      );
      await refreshCatalog();
      notifySuccess(`تم تحديث شكل عرض صورة «${prod.title}» في الهيرو`);
    } catch {
      notifyError('تعذر حفظ شكل عرض الصورة');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">إدارة الهيرو والواجهة الرئيسية</h1>
          <p className="text-xs text-flow-muted mt-1">
            تعديل أو حذف نصوص الواجهة الرئيسية والتحكم في البوكيهات المعروضة في الهيرو
          </p>
        </div>

        <PageSizeSelector
          id="hero-page-size"
          pageSize={pageSize}
          onChange={(nextSize) => {
            setPageSize(nextSize);
            setCurrentPage(1);
          }}
          totalCount={heroProducts.length}
          itemLabel="منتج"
        />
      </div>

      {/* Editable/Deletable Hero Texts */}
      <form
        onSubmit={handleSaveHeroCopy}
        className="bg-flow-card border border-flow-border rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-flow-ink">نصوص الهيرو (الواجهة الرئيسية)</h2>
            <p className="text-xs text-flow-muted mt-0.5">
              يمكنك تعديل أي نص أو مسحه تماماً لإخفائه من الواجهة الرئيسية
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDefaultCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-flow-surface border border-flow-border text-flow-ink text-xs font-medium rounded-lg hover:border-flow-accent cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-flow-ink">
              النص الأول (العنوان العلوي الصغير)
            </label>
            {heroEyebrow && (
              <button
                type="button"
                onClick={() => setHeroEyebrow('')}
                className="text-[11px] font-medium text-flow-danger hover:underline cursor-pointer"
              >
                حذف النص
              </button>
            )}
          </div>
          <input
            type="text"
            dir={heroEyebrow ? 'auto' : 'rtl'}
            value={heroEyebrow}
            onChange={(e) => setHeroEyebrow(e.target.value)}
            maxLength={200}
            placeholder="اتركه فارغاً لإخفائه"
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-flow-ink">
              النص الثاني (العنوان الرئيسي)
            </label>
            {heroTitle && (
              <button
                type="button"
                onClick={() => setHeroTitle('')}
                className="text-[11px] font-medium text-flow-danger hover:underline cursor-pointer"
              >
                حذف النص
              </button>
            )}
          </div>
          <input
            type="text"
            dir={heroTitle ? 'auto' : 'rtl'}
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
            maxLength={220}
            placeholder="اتركه فارغاً لإخفائه"
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-flow-ink">
              النص الثالث (الوصف التفصيلي)
            </label>
            {heroDescription && (
              <button
                type="button"
                onClick={() => setHeroDescription('')}
                className="text-[11px] font-medium text-flow-danger hover:underline cursor-pointer"
              >
                حذف النص
              </button>
            )}
          </div>
          <textarea
            rows={3}
            value={heroDescription}
            onChange={(e) => setHeroDescription(e.target.value)}
            maxLength={600}
            placeholder="اتركه فارغاً لإخفائه"
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={savingCopy || !hasHeroCopyChanges}
          className="px-5 py-2.5 bg-flow-accent text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {savingCopy ? 'جاري الحفظ...' : 'حفظ نصوص الهيرو'}
        </button>
      </form>

      {/* Promote existing product to Hero */}
      {nonHeroProducts.length > 0 && (
        <div className="bg-flow-card border border-flow-border rounded-xl p-5 flex flex-wrap items-center gap-3">
          <Sparkles className="w-5 h-5 text-flow-gold shrink-0" />
          <select
            value={effectiveSelectedToAdd}
            onChange={(e) => setSelectedToAdd(e.target.value)}
            className="flex-1 min-w-[220px] px-3 py-2 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          >
            {nonHeroProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !effectiveSelectedToAdd}
            onClick={() => toggleHeroStatus(effectiveSelectedToAdd, true)}
            className="px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
          >
            إضافة للهيرو
          </button>
        </div>
      )}

      {/* Active Hero Items */}
      <div className="bg-flow-card border border-flow-border rounded-xl divide-y divide-flow-border">
        {heroProducts.length === 0 ? (
          <div className="p-8 text-center text-sm text-flow-muted">
            لا توجد منتجات مضافة في الهيرو حالياً.
          </div>
        ) : (
          paginatedHero.map((prod, pageIdx) => {
            const globalIdx = (safePage - 1) * pageSize + pageIdx;
            const currentShape = resolveImageShape(prod.imageShape);
            const currentFit = resolveImageFit(prod.imageFit);
            const aspectCls = getImageAspectClass(currentShape);
            return (
              <div key={prod.id} className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-flow-surface border border-flow-border text-xs font-bold text-flow-accent flex items-center justify-center shrink-0 tabular-nums">
                      {globalIdx + 1}
                    </span>
                    <div
                      className={`w-20 ${aspectCls || 'aspect-[4/3]'} rounded-lg overflow-hidden bg-flow-surface border border-flow-border shrink-0`}
                    >
                      <SafeImage
                        src={prod.images?.[0]}
                        alt={prod.title}
                        className={`w-full h-full ${getImageFitClass(currentFit)}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p dir="auto" className="text-sm font-bold text-flow-ink truncate text-start">
                        {prod.title}
                      </p>
                      <p className="text-xs text-flow-muted tabular-nums">
                        {(prod.discountPrice || prod.price).toLocaleString('en-US')} ج.م
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 bg-flow-surface border border-flow-border rounded-lg p-0.5">
                      <button
                        type="button"
                        disabled={busy || globalIdx === 0}
                        onClick={() => moveHeroProduct(prod.id, -1)}
                        aria-label={`تقديم ${prod.title}`}
                        title="تحريك للأعلى"
                        className="p-1.5 rounded-md text-flow-ink hover:bg-flow-card disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || globalIdx === heroProducts.length - 1}
                        onClick={() => moveHeroProduct(prod.id, 1)}
                        aria-label={`تأخير ${prod.title}`}
                        title="تحريك للأسفل"
                        className="p-1.5 rounded-md text-flow-ink hover:bg-flow-card disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <Link
                      href={`/dashboard/products/edit/${encodeSecureId(prod.id)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-flow-ink bg-flow-surface border border-flow-border hover:border-flow-accent rounded-lg"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل / قص الصورة</span>
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleHeroStatus(prod.id, false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-flow-danger hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة من الهيرو</span>
                    </button>
                  </div>
                </div>

                {/* Hero Image Shape & Fit Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-flow-surface/70 border border-flow-border rounded-xl p-3.5">
                  <div>
                    <p className="text-[11px] font-semibold text-flow-ink mb-2">
                      شكل أبعاد الصورة في الهيرو
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {IMAGE_SHAPE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            updateHeroImageDisplay(prod, { imageShape: opt.value })
                          }
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors disabled:opacity-50 ${
                            currentShape === opt.value
                              ? 'bg-flow-accent text-white border-flow-accent'
                              : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-flow-ink mb-2">
                      طريقة احتواء الصورة داخل الهيرو
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {IMAGE_FIT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            updateHeroImageDisplay(prod, { imageFit: opt.value })
                          }
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors disabled:opacity-50 ${
                            currentFit === opt.value
                              ? 'bg-flow-accent text-white border-flow-accent'
                              : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={heroProducts.length}
        pageSize={pageSize}
        itemLabel="منتج"
        onPageChange={setCurrentPage}
      />
    </div>
  );
}
