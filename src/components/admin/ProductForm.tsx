'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { fetchProductById, saveColor, saveProduct } from '../../services/firestoreService';
import type { ImageFit, ImageShape, Product } from '../../types';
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
import { sanitizeText } from '../../utils/sanitizer';
import { decodeSecureId } from '../../utils/urlCodec';
import { ImageUploaderField } from './ImageUploaderField';
import { RichDescriptionEditor } from './RichDescriptionEditor';

interface ProductFormProps {
  encodedId?: string;
  defaultHero?: boolean;
}

export function ProductForm({ encodedId, defaultHero = false }: ProductFormProps) {
  const router = useRouter();
  const { getIdToken } = useAuth();
  const {
    products,
    categories,
    colors: managedColors,
    refreshCatalog,
    notifySuccess,
    notifyError,
  } = useStore();
  const decodedId = encodedId ? decodeSecureId(encodedId) : null;
  const cachedProduct = useMemo(
    () => (decodedId ? products.find((p) => p.id === decodedId) : undefined),
    [decodedId, products]
  );
  const [fetchedProduct, setFetchedProduct] = useState<Product | undefined>(undefined);

  useEffect(() => {
    let active = true;
    if (!decodedId || cachedProduct) {
      setFetchedProduct(undefined);
      return;
    }
    fetchProductById(decodedId)
      .then((res) => {
        if (active && res) setFetchedProduct(res);
      })
      .catch(() => {
        // fallback ignored
      });
    return () => {
      active = false;
    };
  }, [decodedId, cachedProduct]);

  const existing = cachedProduct || fetchedProduct;
  const isNew = !decodedId;
  const backHref = defaultHero ? '/dashboard/hero' : '/dashboard/products';

  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [isDiscounted, setIsDiscounted] = useState(existing?.isDiscounted ?? false);
  const [discountPrice, setDiscountPrice] = useState(
    existing?.discountPrice ? String(existing.discountPrice) : ''
  );
  const [categoryId, setCategoryId] = useState(existing?.categoryId || '');
  const [colors, setColors] = useState<string[]>(existing?.colors || []);
  const [images, setImages] = useState<string[]>(existing?.images || []);
  const [imageShape, setImageShape] = useState<ImageShape>(
    resolveImageShape(existing?.imageShape)
  );
  const [imageFit, setImageFit] = useState<ImageFit>(
    resolveImageFit(existing?.imageFit)
  );
  const [stock, setStock] = useState(existing ? String(existing.stock) : '1');
  const [isHero, setIsHero] = useState(existing?.isHero ?? defaultHero);
  const [saving, setSaving] = useState(false);
  const [addingColor, setAddingColor] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setTitle(existing.title);
      setDescription(existing.description);
      setPrice(String(existing.price));
      setIsDiscounted(Boolean(existing.isDiscounted));
      setDiscountPrice(existing.discountPrice ? String(existing.discountPrice) : '');
      setCategoryId(existing.categoryId || '');
      setColors(existing.colors || []);
      setImages(existing.images || []);
      setImageShape(resolveImageShape(existing.imageShape));
      setImageFit(resolveImageFit(existing.imageFit));
      setStock(String(existing.stock));
      setIsHero(Boolean(existing.isHero));
    }
  }, [existing]);

  const availableColorOptions = useMemo(() => {
    const set = new Set<string>();
    managedColors.forEach((c) => {
      const clean = c.name.trim();
      if (clean) set.add(clean);
    });
    colors.forEach((c) => {
      const clean = c.trim();
      if (clean) set.add(clean);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [managedColors, colors]);

  const [customColor, setCustomColor] = useState('');

  const numPrice = Number(price) || 0;
  const numDiscount = isDiscounted ? Number(discountPrice) || 0 : 0;
  const isFormValid =
    title.trim().length >= 2 &&
    description.trim().length >= 2 &&
    numPrice >= 1 &&
    numPrice <= 1000000 &&
    stock !== '' &&
    !Number.isNaN(Number(stock)) &&
    Number(stock) >= 0 &&
    (!isDiscounted || (numDiscount >= 1 && numDiscount < numPrice)) &&
    images.length > 0;

  const hasChanges = existing
    ? title !== existing.title ||
      description !== existing.description ||
      price !== String(existing.price) ||
      isDiscounted !== Boolean(existing.isDiscounted) ||
      (isDiscounted ? discountPrice : '') !==
        (existing.discountPrice ? String(existing.discountPrice) : '') ||
      categoryId !== (existing.categoryId || '') ||
      stock !== String(existing.stock) ||
      isHero !== Boolean(existing.isHero) ||
      imageShape !== resolveImageShape(existing.imageShape) ||
      imageFit !== resolveImageFit(existing.imageFit) ||
      colors.length !== (existing.colors || []).length ||
      colors.some((c, i) => c !== (existing.colors || [])[i]) ||
      images.length !== (existing.images || []).length ||
      images.some((img, i) => img !== (existing.images || [])[i])
    : true;

  const canSubmit = isFormValid && (isNew || hasChanges);

  const toggleColor = (col: string) => {
    setColors((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const addCustomColor = async () => {
    const clean = sanitizeText(customColor, 50);
    if (clean.length < 2) {
      notifyError('يرجى إدخال اسم لون لا يقل عن حرفين');
      return;
    }

    const existingManaged = managedColors.find(
      (c) => c.name.trim().toLowerCase() === clean.toLowerCase()
    );
    const resolvedName = existingManaged ? existingManaged.name : clean;

    if (!existingManaged) {
      setAddingColor(true);
      try {
        await saveColor({ id: `col_${Date.now()}`, name: clean }, true);
        await refreshCatalog();
        notifySuccess(`تمت إضافة اللون «${clean}» وحفظه في صفحة الألوان`);
      } catch {
        notifyError('تعذر حفظ اللون الجديد');
        setAddingColor(false);
        return;
      } finally {
        setAddingColor(false);
      }
    }

    if (!colors.includes(resolvedName)) {
      setColors((prev) => [...prev, resolvedName]);
    }
    setCustomColor('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (images.length === 0) {
      setErrorMsg('يرجى إضافة صورة واحدة على الأقل للمنتج.');
      return;
    }

    const catObj = categoryId ? categories.find((c) => c.id === categoryId) : undefined;

    const validatedPrice = Math.max(1, Number(price) || 0);
    const validatedDiscount = isDiscounted ? Number(discountPrice) || 0 : null;
    if (isDiscounted && (!validatedDiscount || validatedDiscount >= validatedPrice)) {
      setErrorMsg('سعر الخصم يجب أن يكون أقل من السعر الأساسي.');
      return;
    }

    if (title.trim().length < 2) {
      setErrorMsg('اسم البوكيه يجب أن يكون حرفين على الأقل.');
      return;
    }
    if (description.trim().length < 2) {
      setErrorMsg('الوصف التفصيلي يجب أن يكون حرفين على الأقل.');
      return;
    }

    setSaving(true);
    let newlyUploadedUrls: string[] = [];
    let authToken: string | null = null;
    try {
      const hasPendingBlobs = images.some((img) => img.startsWith('blob:'));
      const previousImages = existing?.images || [];
      authToken = await getIdToken();

      if (hasPendingBlobs && !authToken) {
        throw new Error('يرجى إعادة تسجيل الدخول لحفظ الصور');
      }

      const resolved = await resolvePendingImagesForSave(
        images,
        authToken || '',
        'flow-flowers'
      );
      if (resolved.resolvedUrls.length === 0) {
        throw new Error('يرجى إضافة صورة صالحة واحدة على الأقل للمنتج.');
      }
      newlyUploadedUrls = resolved.newlyUploadedUrls;

      const id = existing?.id || `prod_${Date.now()}`;
      const payload: Product = {
        id,
        slug: existing?.slug || `bouquet-${id}`,
        title,
        description,
        price: validatedPrice,
        discountPrice: validatedDiscount,
        isDiscounted,
        categoryId: catObj?.id || '',
        categoryName: catObj?.name || '',
        colors,
        images: resolved.resolvedUrls,
        imageShape,
        imageFit,
        isHero,
        ...(typeof existing?.heroOrder === 'number'
          ? { heroOrder: existing.heroOrder }
          : {}),
        isFeatured: isDiscounted,
        stock: Math.max(0, Number(stock) || 0),
        salesCount: existing?.salesCount || 0,
      };
      await saveProduct(payload, isNew);

      const removedOldUrls = previousImages.filter(
        (url) => isCloudinaryUrl(url) && !resolved.resolvedUrls.includes(url)
      );
      if (removedOldUrls.length > 0 && authToken) {
        await deleteCloudinaryImages(removedOldUrls, authToken);
      }
      resolved.pendingBlobUrls.forEach(revokePendingImageUrl);

      await refreshCatalog();
      notifySuccess(isNew ? `تمت إضافة «${title}» بنجاح` : `تم حفظ تعديلات «${title}» بنجاح`);
      router.push(backHref);
    } catch (err) {
      if (newlyUploadedUrls.length > 0 && authToken) {
        await deleteCloudinaryImages(newlyUploadedUrls, authToken);
      }
      const message = err instanceof Error && err.message ? err.message : 'حدث خطأ أثناء حفظ المنتج.';
      setErrorMsg(message);
      notifyError('تعذر حفظ المنتج');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-flow-ink">
          {isNew ? (defaultHero ? 'إضافة منتج جديد للهيرو' : 'إضافة منتج جديد') : 'تعديل المنتج'}
        </h1>
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-xs font-semibold text-flow-muted hover:text-flow-accent"
        >
          <span>العودة للقائمة</span>
          <ArrowLeft className="w-4 h-4" />
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-5"
      >
        <div>
          <label className="block text-xs font-semibold text-flow-ink mb-1">
            اسم البوكيه <span className="text-flow-danger">*</span>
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
          label="الوصف التفصيلي"
          required
          value={description}
          onChange={setDescription}
          maxLength={2000}
          rows={5}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              السعر الأساسي (ج.م) <span className="text-flow-danger">*</span>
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
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              التصنيف <span className="text-flow-muted font-normal">(اختياري)</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
            >
              <option value="">بدون تصنيف</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              المخزون المتاح <span className="text-flow-danger">*</span>
            </label>
            <input
              type="number"
              required
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>

        {/* Discount & Hero flags */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-flow-surface p-4 rounded-xl border border-flow-border">
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isDiscounted}
                onChange={(e) => setIsDiscounted(e.target.checked)}
                className="accent-flow-accent w-4 h-4"
              />
              <span>تفعيل خصم على هذا المنتج</span>
            </label>
            {isDiscounted && (
              <input
                type="number"
                min={1}
                placeholder="السعر بعد الخصم"
                value={discountPrice}
                onChange={(e) => setDiscountPrice(e.target.value)}
                className="w-full px-3 py-2 bg-flow-card border border-flow-border rounded-lg text-sm tabular-nums"
              />
            )}
          </div>

          <div className="flex items-center">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isHero}
                onChange={(e) => setIsHero(e.target.checked)}
                className="accent-flow-accent w-4 h-4"
              />
              <span>عرض في سكشن الهيرو الرئيسي</span>
            </label>
          </div>
        </div>

        {/* Colors linked with Colors page */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-flow-ink">
              الألوان المتاحة <span className="text-flow-muted font-normal">(اختياري)</span>
            </label>
            <Link
              href="/dashboard/colors"
              className="text-xs font-semibold text-flow-accent hover:underline"
            >
              إدارة الألوان
            </Link>
          </div>

          {availableColorOptions.length === 0 ? (
            <div className="p-3.5 rounded-lg bg-flow-surface border border-flow-border text-xs text-flow-muted">
              لا توجد ألوان مضافة في صفحة الألوان بعد. يمكنك إضافة لون هنا مباشرة أو من{' '}
              <Link href="/dashboard/colors" className="text-flow-accent font-semibold hover:underline">
                صفحة الألوان
              </Link>
              .
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {availableColorOptions.map((col) => (
                <button
                  key={col}
                  type="button"
                  dir="auto"
                  onClick={() => toggleColor(col)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    colors.includes(col)
                      ? 'bg-flow-accent text-white border-flow-accent'
                      : 'bg-flow-canvas text-flow-ink border-flow-border'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 max-w-sm">
            <input
              type="text"
              dir={customColor ? 'auto' : 'rtl'}
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              maxLength={50}
              placeholder="إضافة لون جديد وحفظه في الألوان..."
              className="flex-1 px-3 py-1.5 bg-flow-canvas border border-flow-border rounded-lg text-xs text-start"
            />
            <button
              type="button"
              disabled={addingColor || sanitizeText(customColor, 50).length < 2}
              onClick={addCustomColor}
              className="px-3 py-1.5 bg-flow-surface border border-flow-border text-xs font-semibold rounded-lg hover:border-flow-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {addingColor ? 'جاري الإضافة...' : 'إضافة'}
            </button>
          </div>
        </div>

        {/* Image Shape & Fit Controls */}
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
          label="صور المنتج *"
          previewShape={imageShape}
          previewFit={imageFit}
        />

        {errorMsg && <p className="text-xs text-flow-danger font-medium">{errorMsg}</p>}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || !canSubmit}
            className="px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? 'جاري الحفظ...' : isNew ? 'إضافة المنتج' : 'حفظ التعديلات'}
          </button>
          <Link
            href={backHref}
            className="px-5 py-2.5 bg-flow-surface text-flow-ink text-sm font-medium rounded-lg"
          >
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
