'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { fetchPackageById, savePackage } from '../../services/firestoreService';
import type { BouquetPackage } from '../../types';
import { decodeSecureId } from '../../utils/urlCodec';
import { ImageUploaderField } from './ImageUploaderField';
import { RichDescriptionEditor } from './RichDescriptionEditor';

interface PackageFormProps {
  encodedId?: string;
}

export function PackageForm({ encodedId }: PackageFormProps) {
  const router = useRouter();
  const { packages, refreshCatalog, notifySuccess, notifyError } = useStore();
  const decodedId = encodedId ? decodeSecureId(encodedId) : null;
  const cachedPackage = useMemo(
    () => (decodedId ? packages.find((p) => p.id === decodedId) : undefined),
    [decodedId, packages]
  );
  const [fetchedPackage, setFetchedPackage] = useState<BouquetPackage | undefined>(undefined);

  useEffect(() => {
    let active = true;
    if (!decodedId || cachedPackage) {
      setFetchedPackage(undefined);
      return;
    }
    fetchPackageById(decodedId)
      .then((res) => {
        if (active && res) setFetchedPackage(res);
      })
      .catch(() => {
        // fallback ignored
      });
    return () => {
      active = false;
    };
  }, [decodedId, cachedPackage]);

  const existing = cachedPackage || fetchedPackage;
  const isNew = !decodedId;

  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [discountPrice, setDiscountPrice] = useState(
    existing?.discountPrice ? String(existing.discountPrice) : ''
  );
  const [images, setImages] = useState<string[]>(existing?.image ? [existing.image] : []);
  const [order, setOrder] = useState(
    existing ? String(existing.order) : String(packages.length + 1)
  );
  const [isActive, setIsActive] = useState(existing?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setTitle(existing.title);
      setDescription(existing.description);
      setPrice(String(existing.price));
      setDiscountPrice(existing.discountPrice ? String(existing.discountPrice) : '');
      setImages(existing.image ? [existing.image] : []);
      setOrder(String(existing.order));
      setIsActive(Boolean(existing.isActive));
    }
  }, [existing]);

  const numPrice = Number(price) || 0;
  const numDiscount = Number(discountPrice) || 0;
  const isFormValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    numPrice >= 1 &&
    (!discountPrice || (numDiscount >= 0 && numDiscount < numPrice)) &&
    Number(order) >= 1 &&
    images.length > 0;

  const hasChanges = existing
    ? title !== existing.title ||
      description !== existing.description ||
      price !== String(existing.price) ||
      (discountPrice || '') !== (existing.discountPrice ? String(existing.discountPrice) : '') ||
      order !== String(existing.order) ||
      isActive !== Boolean(existing.isActive) ||
      (images[0] || '') !== (existing.image || '')
    : true;

  const canSubmit = isFormValid && (isNew || hasChanges);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!images[0]) {
      notifyError('يرجى إضافة صورة للباقة');
      return;
    }

    setSaving(true);
    try {
      const id = existing?.id || `pkg_${Date.now()}`;
      await savePackage(
        {
          id,
          title,
          description,
          price: Math.max(1, Number(price) || 0),
          discountPrice: Number(discountPrice) > 0 ? Number(discountPrice) : null,
          image: images[0],
          items: existing?.items?.length ? existing.items : [title.trim() || 'باقة زفاف'],
          order: Math.max(1, Number(order) || 1),
          isActive,
        },
        isNew
      );
      await refreshCatalog();
      notifySuccess(isNew ? `تمت إضافة باقة «${title}» بنجاح` : `تم حفظ تعديلات باقة «${title}» بنجاح`);
      router.push('/admin/packages');
    } catch {
      notifyError('حدث خطأ أثناء حفظ الباقة');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-flow-ink">
          {isNew ? 'إضافة باقة جديدة' : 'تعديل الباقة'}
        </h1>
        <Link
          href="/admin/packages"
          className="inline-flex items-center gap-2 text-xs font-semibold text-flow-muted hover:text-flow-accent"
        >
          <span>العودة لعروض الباقات</span>
          <ArrowLeft className="w-4 h-4" />
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-5"
      >
        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            اسم الباقة <span className="text-flow-danger">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
          />
        </div>

        <RichDescriptionEditor
          label="وصف الباقة"
          required
          value={description}
          onChange={setDescription}
          maxLength={1200}
          rows={5}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              السعر الأساسي <span className="text-flow-danger">*</span>
            </label>
            <input
              type="number"
              required
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">سعر العرض</label>
            <input
              type="number"
              min={0}
              value={discountPrice}
              onChange={(e) => setDiscountPrice(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">الترتيب</label>
            <input
              type="number"
              min={1}
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>

        <ImageUploaderField images={images} onChange={setImages} single label="صورة الباقة *" />

        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="accent-flow-accent w-4 h-4"
          />
          <span>نشطة وتظهر في المتجر</span>
        </label>

        <button
          type="submit"
          disabled={saving || !canSubmit}
          className="px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {saving ? 'جاري الحفظ...' : isNew ? 'إضافة الباقة' : 'حفظ التعديلات'}
        </button>
      </form>
    </div>
  );
}
