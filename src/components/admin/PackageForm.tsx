'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { fetchPackageById, savePackage } from '../../services/firestoreService';
import type { BouquetPackage, ImageFit, ImageShape } from '../../types';
import {
  IMAGE_FIT_OPTIONS,
  IMAGE_SHAPE_OPTIONS,
  resolveImageFit,
  resolveImageShape,
} from '../../utils/imageDisplay';
import {
  deleteCloudinaryImages,
  isCloudinaryUrl,
  resolvePendingImagesForSave,
  revokePendingImageUrl,
} from '../../utils/imageOptimizer';
import { decodeSecureId } from '../../utils/urlCodec';
import { ImageUploaderField } from './ImageUploaderField';
import { RichDescriptionEditor } from './RichDescriptionEditor';

interface PackageFormProps {
  encodedId?: string;
}

export function PackageForm({ encodedId }: PackageFormProps) {
  const router = useRouter();
  const { getIdToken } = useAuth();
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
  const [imageShape, setImageShape] = useState<ImageShape>(
    resolveImageShape(existing?.imageShape)
  );
  const [imageFit, setImageFit] = useState<ImageFit>(
    resolveImageFit(existing?.imageFit)
  );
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
      setImageShape(resolveImageShape(existing.imageShape));
      setImageFit(resolveImageFit(existing.imageFit));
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
      imageShape !== resolveImageShape(existing.imageShape) ||
      imageFit !== resolveImageFit(existing.imageFit) ||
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
      if (!finalImage) {
        throw new Error('يرجى إضافة صورة للباقة');
      }

      const id = existing?.id || `pkg_${Date.now()}`;
      await savePackage(
        {
          id,
          title,
          description,
          price: Math.max(1, Number(price) || 0),
          discountPrice: Number(discountPrice) > 0 ? Number(discountPrice) : null,
          image: finalImage,
          imageShape,
          imageFit,
          items: existing?.items?.length ? existing.items : [title.trim() || 'باقة زفاف'],
          order: Math.max(1, Number(order) || 1),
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
      notifySuccess(isNew ? `تمت إضافة باقة «${title}» بنجاح` : `تم حفظ تعديلات باقة «${title}» بنجاح`);
      router.push('/dashboard/packages');
    } catch (err) {
      if (newlyUploadedUrls.length > 0 && authToken) {
        await deleteCloudinaryImages(newlyUploadedUrls, authToken);
      }
      notifyError(err instanceof Error && err.message ? err.message : 'حدث خطأ أثناء حفظ الباقة');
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
          href="/dashboard/packages"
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
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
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

        <div className="bg-flow-surface p-4 rounded-xl border border-flow-border space-y-4">
          <div>
            <p className="text-xs font-semibold text-flow-ink mb-2">
              التحكم في شكل الصورة الظاهر في المتجر
            </p>
            <div className="flex flex-wrap gap-2">
              {IMAGE_SHAPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setImageShape(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    imageShape === opt.value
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
            <p className="text-xs font-semibold text-flow-ink mb-2">طريقة عرض الصورة داخل الإطار</p>
            <div className="flex flex-wrap gap-2">
              {IMAGE_FIT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setImageFit(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    imageFit === opt.value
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

        <ImageUploaderField
          images={images}
          onChange={setImages}
          single
          label="صورة الباقة *"
          previewShape={imageShape}
          previewFit={imageFit}
        />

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
