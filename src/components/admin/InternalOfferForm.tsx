'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Search } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { HOME_SECTION_OPTIONS } from '../../data/homeSections';
import { fetchInternalOfferById, saveInternalOffer } from '../../services/firestoreService';
import type { InternalOffer } from '../../types';
import {
  deleteCloudinaryImages,
  isCloudinaryUrl,
  resolvePendingImagesForSave,
  revokePendingImageUrl,
} from '../../utils/imageOptimizer';
import { decodeSecureId, encodeSecureId } from '../../utils/urlCodec';
import { ImageUploaderField } from './ImageUploaderField';

interface InternalOfferFormProps {
  encodedId?: string;
}

const GENERAL_DESTINATIONS = [
  { label: 'قسم العروض والتخفيضات', url: '/shop?discounted=1' },
  { label: 'المتجر الكامل', url: '/shop' },
  { label: 'أسعار التوصيل للمحافظات', url: '/governorates' },
];

export function InternalOfferForm({ encodedId }: InternalOfferFormProps) {
  const router = useRouter();
  const { getIdToken } = useAuth();
  const { internalOffers, products, refreshCatalog, notifySuccess, notifyError } = useStore();
  const decodedId = encodedId ? decodeSecureId(encodedId) : null;
  const cachedOffer = useMemo(
    () => (decodedId ? internalOffers.find((o) => o.id === decodedId) : undefined),
    [decodedId, internalOffers]
  );
  const [fetchedOffer, setFetchedOffer] = useState<InternalOffer | undefined>(undefined);

  useEffect(() => {
    let active = true;
    if (!decodedId || cachedOffer) {
      setFetchedOffer(undefined);
      return;
    }
    fetchInternalOfferById(decodedId)
      .then((res) => {
        if (active && res) setFetchedOffer(res);
      })
      .catch(() => {
        // fallback ignored
      });
    return () => {
      active = false;
    };
  }, [decodedId, cachedOffer]);

  const existing = cachedOffer || fetchedOffer;
  const isNew = !decodedId;

  const initialProductId = useMemo(() => {
    const url = existing?.targetUrl || '';
    if (url.startsWith('/product/')) {
      const token = url.replace('/product/', '');
      const decoded = decodeSecureId(token);
      const found = products.find((p) => p.id === decoded || p.slug === token);
      return found?.id || '';
    }
    return '';
  }, [existing, products]);

  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [ctaText, setCtaText] = useState(existing?.ctaText || 'استكشف العروض');
  const [destKind, setDestKind] = useState<'product' | 'page'>(
    initialProductId ? 'product' : 'page'
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId);
  const [selectedPageUrl, setSelectedPageUrl] = useState<string>(
    !initialProductId && existing?.targetUrl ? existing.targetUrl : '/shop?discounted=1'
  );
  const [productSearch, setProductSearch] = useState('');

  const [triggerType, setTriggerType] = useState<'delay' | 'section'>(
    existing?.triggerType || 'delay'
  );
  const [triggerValue, setTriggerValue] = useState(existing?.triggerValue || '12');
  const [images, setImages] = useState<string[]>(existing?.image ? [existing.image] : []);
  const [isActive, setIsActive] = useState(existing?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!existing) return;
    setTitle(existing.title);
    setDescription(existing.description);
    setCtaText(existing.ctaText);
    setTriggerType(existing.triggerType);
    setTriggerValue(existing.triggerValue);
    setImages(existing.image ? [existing.image] : []);
    setIsActive(Boolean(existing.isActive));
    if (existing.targetUrl?.startsWith('/product/')) {
      setDestKind('product');
      const token = existing.targetUrl.replace('/product/', '');
      const decoded = decodeSecureId(token);
      const found = products.find((p) => p.id === decoded || p.slug === token);
      if (found) setSelectedProductId(found.id);
    } else if (existing.targetUrl) {
      setDestKind('page');
      setSelectedPageUrl(existing.targetUrl);
    }
  }, [existing, products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const computedTargetUrl = useMemo(() => {
    if (destKind === 'product' && selectedProductId) {
      return `/product/${encodeSecureId(selectedProductId)}`;
    }
    return selectedPageUrl || '/shop?discounted=1';
  }, [destKind, selectedProductId, selectedPageUrl]);

  const isFormValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    ctaText.trim().length > 0 &&
    (destKind === 'product' ? Boolean(selectedProductId) : Boolean(selectedPageUrl)) &&
    (triggerType === 'delay' ? Number(triggerValue) >= 5 : Boolean(triggerValue));

  const hasChanges = existing
    ? title !== existing.title ||
      description !== existing.description ||
      ctaText !== existing.ctaText ||
      computedTargetUrl !== existing.targetUrl ||
      triggerType !== existing.triggerType ||
      triggerValue !== existing.triggerValue ||
      (images[0] || '') !== (existing.image || '') ||
      isActive !== Boolean(existing.isActive)
    : true;

  const canSubmit = isFormValid && (isNew || hasChanges);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (destKind === 'product' && !selectedProductId) {
      notifyError('يرجى اختيار المنتج الذي ينتقل إليه العرض');
      return;
    }

    setSaving(true);
    let newlyUploadedUrls: string[] = [];
    let authToken: string | null = null;
    try {
      const hasPendingBlobs = images.some((img) => img.startsWith('blob:'));
      authToken = await getIdToken();
      if (hasPendingBlobs && !authToken) {
        throw new Error('يرجى إعادة تسجيل الدخول لحفظ الصورة');
      }

      const resolved = await resolvePendingImagesForSave(
        images,
        authToken || '',
        'flow-flowers'
      );
      newlyUploadedUrls = resolved.newlyUploadedUrls;
      const finalImage = resolved.resolvedUrls[0] || '';

      const id = existing?.id || `offer_${Date.now()}`;
      await saveInternalOffer(
        {
          id,
          title,
          description,
          image: finalImage,
          ctaText,
          targetUrl: computedTargetUrl,
          triggerType,
          triggerValue,
          isActive,
        },
        isNew
      );

      if (
        existing?.image &&
        isCloudinaryUrl(existing.image) &&
        existing.image !== finalImage &&
        authToken
      ) {
        await deleteCloudinaryImages([existing.image], authToken);
      }
      resolved.pendingBlobUrls.forEach(revokePendingImageUrl);

      await refreshCatalog();
      notifySuccess(isNew ? 'تمت إضافة العرض الداخلي بنجاح' : 'تم حفظ تعديلات العرض الداخلي بنجاح');
      router.push('/dashboard/offers');
    } catch (err) {
      if (newlyUploadedUrls.length > 0 && authToken) {
        await deleteCloudinaryImages(newlyUploadedUrls, authToken);
      }
      notifyError(
        err instanceof Error && err.message ? err.message : 'حدث خطأ أثناء حفظ العرض الداخلي'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-flow-ink">
          {isNew ? 'إضافة عرض داخلي جديد' : 'تعديل العرض الداخلي'}
        </h1>
        <Link
          href="/dashboard/offers"
          className="inline-flex items-center gap-2 text-xs font-semibold text-flow-muted hover:text-flow-accent"
        >
          <span>العودة للإعلانات الداخلية</span>
          <ArrowLeft className="w-4 h-4" />
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-5"
      >
        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            عنوان العرض <span className="text-flow-danger">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            نص العرض <span className="text-flow-danger">*</span>
          </label>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={600}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            نص الزر (CTA) <span className="text-flow-danger">*</span>
          </label>
          <input
            type="text"
            required
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            maxLength={60}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          />
        </div>

        {/* Visual Destination Selector */}
        <div className="bg-flow-surface border border-flow-border rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-flow-ink">
              أين ينتقل الزائر عند الضغط على العرض؟ <span className="text-flow-danger">*</span>
            </p>
            <div className="inline-flex items-center gap-1 bg-flow-card border border-flow-border rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDestKind('product')}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                  destKind === 'product' ? 'bg-flow-accent text-white' : 'text-flow-muted'
                }`}
              >
                منتج محدد
              </button>
              <button
                type="button"
                onClick={() => setDestKind('page')}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                  destKind === 'page' ? 'bg-flow-accent text-white' : 'text-flow-muted'
                }`}
              >
                قسم في المتجر
              </button>
            </div>
          </div>

          {destKind === 'product' ? (
            <div className="space-y-3">
              {selectedProduct && (
                <div className="flex items-center gap-3 p-2.5 bg-flow-card border border-flow-accent/40 rounded-lg">
                  <div className="w-12 aspect-[4/3] rounded overflow-hidden bg-flow-surface shrink-0">
                    <SafeImage
                      src={selectedProduct.images?.[0]}
                      alt={selectedProduct.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-flow-ink truncate">
                      المنتج المختار: {selectedProduct.title}
                    </p>
                    <p className="text-[11px] text-flow-accent">
                      سيتم توجيه الزائر تلقائياً إلى صفحة هذا المنتج
                    </p>
                  </div>
                  <Check className="w-4 h-4 text-flow-accent shrink-0" />
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-flow-muted absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="ابحث باسم المنتج لاختياره..."
                  className="w-full pr-9 pl-3 py-2 bg-flow-card border border-flow-border rounded-lg text-xs"
                />
              </div>

              <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-0.5">
                {filteredProducts.map((prod) => {
                  const selected = selectedProductId === prod.id;
                  const displayPrice =
                    prod.isDiscounted && prod.discountPrice ? prod.discountPrice : prod.price;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedProductId(prod.id)}
                      className={`flex items-center gap-2.5 p-2 rounded-lg border text-right transition-colors cursor-pointer ${
                        selected
                          ? 'bg-flow-card border-flow-accent ring-1 ring-flow-accent'
                          : 'bg-flow-card/70 border-flow-border hover:border-flow-accent/60'
                      }`}
                    >
                      <div className="w-12 aspect-[4/3] rounded overflow-hidden bg-flow-surface shrink-0">
                        <SafeImage
                          src={prod.images?.[0]}
                          alt={prod.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-flow-ink truncate">{prod.title}</p>
                        <p className="text-[11px] text-flow-muted tabular-nums">
                          {displayPrice.toLocaleString('en-US')} ج.م
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {GENERAL_DESTINATIONS.map((dest) => (
                <button
                  key={dest.url}
                  type="button"
                  onClick={() => setSelectedPageUrl(dest.url)}
                  className={`p-3 rounded-lg border text-xs font-semibold text-center transition-colors cursor-pointer ${
                    selectedPageUrl === dest.url
                      ? 'bg-flow-accent text-white border-flow-accent'
                      : 'bg-flow-card text-flow-ink border-flow-border hover:border-flow-accent'
                  }`}
                >
                  {dest.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Trigger Configuration: Delay seconds vs Scroll Section */}
        <div className="bg-flow-surface border border-flow-border rounded-xl p-4 space-y-3">
          <p className="text-xs font-bold text-flow-ink">متى يظهر هذا العرض؟</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="triggerType"
                checked={triggerType === 'delay'}
                onChange={() => {
                  setTriggerType('delay');
                  setTriggerValue('14');
                }}
                className="accent-flow-accent"
              />
              <span>بعد وقت معين (بالثواني)</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="triggerType"
                checked={triggerType === 'section'}
                onChange={() => {
                  setTriggerType('section');
                  setTriggerValue('packages-section');
                }}
                className="accent-flow-accent"
              />
              <span>عند الوصول لسكشن محدد</span>
            </label>
          </div>

          {triggerType === 'delay' ? (
            <div>
              <label className="block text-xs text-flow-muted mb-1">عدد الثواني قبل الظهور</label>
              <input
                type="number"
                min={5}
                max={120}
                value={triggerValue}
                onChange={(e) => setTriggerValue(e.target.value)}
                className="w-full px-3 py-2 bg-flow-card border border-flow-border rounded-lg text-sm tabular-nums"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-flow-muted mb-1">اختر القسم المستهدف</label>
              <select
                value={
                  HOME_SECTION_OPTIONS.some((s) => s.id === triggerValue)
                    ? triggerValue
                    : HOME_SECTION_OPTIONS[0].id
                }
                onChange={(e) => setTriggerValue(e.target.value)}
                className="w-full px-3 py-2 bg-flow-card border border-flow-border rounded-lg text-sm"
              >
                {HOME_SECTION_OPTIONS.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <ImageUploaderField images={images} onChange={setImages} single label="صورة العرض (اختياري)" />

        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="accent-flow-accent w-4 h-4"
          />
          <span>تفعيل العرض</span>
        </label>

        <button
          type="submit"
          disabled={saving || !canSubmit}
          className="px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {saving ? 'جاري الحفظ...' : isNew ? 'إضافة العرض' : 'حفظ التعديلات'}
        </button>
      </form>
    </div>
  );
}
