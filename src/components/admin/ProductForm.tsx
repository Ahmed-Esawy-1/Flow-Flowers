'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { fetchProductById, saveProduct } from '../../services/firestoreService';
import type { Product } from '../../types';
import { decodeSecureId } from '../../utils/urlCodec';
import { ImageUploaderField } from './ImageUploaderField';
import { RichDescriptionEditor } from './RichDescriptionEditor';

interface ProductFormProps {
  encodedId?: string;
  defaultHero?: boolean;
}

const AVAILABLE_COLORS = [
  'أبيض عاجي',
  'وردي ناعم',
  'أحمر مخملي',
  'شامبين',
  'أخضر مريمية',
  'بيج بوهيمي',
];

export function ProductForm({ encodedId, defaultHero = false }: ProductFormProps) {
  const router = useRouter();
  const { products, categories, refreshCatalog, notifySuccess, notifyError } = useStore();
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
  const backHref = defaultHero ? '/admin/hero' : '/admin/products';

  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [isDiscounted, setIsDiscounted] = useState(existing?.isDiscounted ?? false);
  const [discountPrice, setDiscountPrice] = useState(
    existing?.discountPrice ? String(existing.discountPrice) : ''
  );
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId || categories[0]?.id || ''
  );
  const [colors, setColors] = useState<string[]>(existing?.colors || ['أبيض عاجي']);
  const [images, setImages] = useState<string[]>(existing?.images || []);
  const [stock, setStock] = useState(existing ? String(existing.stock) : '1');
  const [isHero, setIsHero] = useState(existing?.isHero ?? defaultHero);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setTitle(existing.title);
      setDescription(existing.description);
      setPrice(String(existing.price));
      setIsDiscounted(Boolean(existing.isDiscounted));
      setDiscountPrice(existing.discountPrice ? String(existing.discountPrice) : '');
      setCategoryId(existing.categoryId);
      setColors(existing.colors || ['أبيض عاجي']);
      setImages(existing.images || []);
      setStock(String(existing.stock));
      setIsHero(Boolean(existing.isHero));
    }
  }, [existing]);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categoryId, categories]);

  const availableColorOptions = useMemo(() => {
    const set = new Set<string>(AVAILABLE_COLORS);
    products.forEach((p) => p.colors.forEach((c) => set.add(c)));
    colors.forEach((c) => set.add(c));
    return Array.from(set);
  }, [products, colors]);

  const [customColor, setCustomColor] = useState('');

  const numPrice = Number(price) || 0;
  const numDiscount = isDiscounted ? Number(discountPrice) || 0 : 0;
  const isFormValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    numPrice >= 1 &&
    Boolean(categoryId) &&
    categories.length > 0 &&
    stock !== '' &&
    !Number.isNaN(Number(stock)) &&
    Number(stock) >= 0 &&
    (!isDiscounted || (numDiscount >= 1 && numDiscount < numPrice)) &&
    colors.length > 0 &&
    images.length > 0;

  const hasChanges = existing
    ? title !== existing.title ||
      description !== existing.description ||
      price !== String(existing.price) ||
      isDiscounted !== Boolean(existing.isDiscounted) ||
      (isDiscounted ? discountPrice : '') !==
        (existing.discountPrice ? String(existing.discountPrice) : '') ||
      categoryId !== existing.categoryId ||
      stock !== String(existing.stock) ||
      isHero !== Boolean(existing.isHero) ||
      colors.length !== (existing.colors || []).length ||
      colors.some((c, i) => c !== (existing.colors || [])[i]) ||
      images.length !== (existing.images || []).length ||
      images.some((img, i) => img !== (existing.images || [])[i])
    : true;

  const canSubmit = isFormValid && (isNew || hasChanges);

  const toggleColor = (col: string) => {
    setColors((prev) =>
      prev.includes(col) ? (prev.length > 1 ? prev.filter((c) => c !== col) : prev) : [...prev, col]
    );
  };

  const addCustomColor = () => {
    const clean = customColor.trim().slice(0, 50);
    if (!clean) return;
    if (!colors.includes(clean)) {
      setColors((prev) => [...prev, clean]);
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

    const catObj = categories.find((c) => c.id === categoryId) || categories[0];
    if (!catObj) {
      setErrorMsg('يرجى إضافة تصنيف أولاً قبل إضافة منتج.');
      return;
    }

    const validatedPrice = Math.max(1, Number(price) || 0);
    const validatedDiscount = isDiscounted ? Number(discountPrice) || 0 : null;
    if (isDiscounted && (!validatedDiscount || validatedDiscount >= validatedPrice)) {
      setErrorMsg('سعر الخصم يجب أن يكون أقل من السعر الأساسي.');
      return;
    }

    setSaving(true);
    try {
      const id = existing?.id || `prod_${Date.now()}`;
      const payload: Product = {
        id,
        slug: existing?.slug || `bouquet-${id}`,
        title,
        description,
        price: validatedPrice,
        discountPrice: validatedDiscount,
        isDiscounted,
        categoryId: catObj.id,
        categoryName: catObj.name,
        colors,
        images,
        isHero,
        isFeatured: isDiscounted,
        stock: Math.max(0, Number(stock) || 0),
        salesCount: existing?.salesCount || 0,
      };
      await saveProduct(payload, isNew);
      await refreshCatalog();
      notifySuccess(isNew ? `تمت إضافة «${title}» بنجاح` : `تم حفظ تعديلات «${title}» بنجاح`);
      router.push(backHref);
    } catch {
      setErrorMsg('حدث خطأ أثناء حفظ المنتج.');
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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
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
              التصنيف <span className="text-flow-danger">*</span>
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
            >
              {categories.length === 0 ? (
                <option value="">لا توجد تصنيفات مضافة</option>
              ) : (
                categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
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

        {/* Colors */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-flow-ink">
            الألوان المتاحة <span className="text-flow-danger">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {availableColorOptions.map((col) => (
              <button
                key={col}
                type="button"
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
          <div className="flex items-center gap-2 max-w-sm">
            <input
              type="text"
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              maxLength={50}
              placeholder="إضافة لون جديد..."
              className="flex-1 px-3 py-1.5 bg-flow-canvas border border-flow-border rounded-lg text-xs"
            />
            <button
              type="button"
              disabled={!customColor.trim()}
              onClick={addCustomColor}
              className="px-3 py-1.5 bg-flow-surface border border-flow-border text-xs font-semibold rounded-lg hover:border-flow-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              إضافة
            </button>
          </div>
        </div>

        <ImageUploaderField images={images} onChange={setImages} label="صور المنتج *" />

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
            href="/admin/products"
            className="px-5 py-2.5 bg-flow-surface text-flow-ink text-sm font-medium rounded-lg"
          >
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
