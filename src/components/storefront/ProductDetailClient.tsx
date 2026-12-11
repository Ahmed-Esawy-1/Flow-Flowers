'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, MapPin, Minus, Phone, Plus, ShoppingBag } from 'lucide-react';
import { RichDescriptionView } from '../common/RichDescriptionView';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import { fetchProductById } from '../../services/firestoreService';
import type { Product } from '../../types';
import { getImageFitClass, getImageFrameClasses } from '../../utils/imageDisplay';
import { decodeSecureId } from '../../utils/urlCodec';
import { buildWhatsAppLink, formatSingleItemWhatsAppMessage } from '../../utils/whatsapp';
import { ProductCard } from './ProductCard';
import { ZoomableProductImage } from './ZoomableProductImage';

interface ProductDetailClientProps {
  encodedToken: string;
  initialProduct?: Product;
}

export function ProductDetailClient({
  encodedToken,
  initialProduct,
}: ProductDetailClientProps) {
  const { products, settings, addToCart } = useStore();
  const decodedId = useMemo(() => decodeSecureId(encodedToken), [encodedToken]);
  const cachedProduct = useMemo(
    () => products.find((p) => p.id === decodedId || p.slug === encodedToken),
    [products, decodedId, encodedToken]
  );
  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(false);

  useEffect(() => {
    let active = true;
    if (cachedProduct || initialProduct || !decodedId) {
      setFetchedProduct(null);
      setLoadingProduct(false);
      return;
    }
    setLoadingProduct(true);
    fetchProductById(decodedId)
      .then((res) => {
        if (active) setFetchedProduct(res);
      })
      .catch(() => {
        if (active) setFetchedProduct(null);
      })
      .finally(() => {
        if (active) setLoadingProduct(false);
      });
    return () => {
      active = false;
    };
  }, [cachedProduct, initialProduct, decodedId]);

  const product = cachedProduct || fetchedProduct || initialProduct || undefined;

  const relatedProducts = useMemo(() => {
    if (!product || products.length <= 1) return [];
    const others = products.filter((p) => p.id !== product.id);
    const sameCategory = others.filter((p) => p.categoryId === product.categoryId);
    const fallbackOthers = others.filter((p) => p.categoryId !== product.categoryId);
    return [...sameCategory, ...fallbackOthers].slice(0, 4);
  }, [product, products]);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState(product?.colors?.[0] || '');
  const [qty, setQty] = useState(1);

  if (!product && loadingProduct) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-flow-muted">
        جاري تحميل تفاصيل المنتج...
      </main>
    );
  }

  if (!product) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-flow-ink mb-3">المنتج غير متوفر أو الرابط غير صالح</h1>
        <p className="text-sm text-flow-muted mb-6">تحقق من الرابط أو تصفح تشكيلة Flow الكاملة.</p>
        <Link
          href="/shop"
          className="inline-block px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg"
        >
          العودة للمتجر
        </Link>
      </main>
    );
  }

  const effectivePrice =
    product.isDiscounted && product.discountPrice ? product.discountPrice : product.price;
  const activeColor = selectedColor || product.colors?.[0] || '';
  const whatsappMsg = formatSingleItemWhatsAppMessage({
    siteName: settings.siteName || 'Flow',
    title: product.title,
    price: effectivePrice,
    quantity: qty,
    selectedColor: activeColor,
  });
  const whatsappUrl = buildWhatsAppLink(settings.whatsappNumber, whatsappMsg);

  const frameClasses = getImageFrameClasses(product.imageShape, product.imageFit);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <nav
        aria-label="مسار التنقل"
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-flow-muted mb-6"
      >
        <Link href="/" className="hover:text-flow-accent transition-colors">
          الرئيسية
        </Link>
        <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
        <Link href="/shop" className="hover:text-flow-accent transition-colors">
          المتجر
        </Link>
        {product.categoryId && product.categoryName?.trim() && (
          <>
            <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
            <Link
              href={`/shop?category=${encodeURIComponent(product.categoryId)}`}
              className="hover:text-flow-accent transition-colors"
            >
              <bdi dir="auto">{product.categoryName}</bdi>
            </Link>
          </>
        )}
        <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
        <span dir="auto" className="text-flow-ink font-medium truncate max-w-[240px] sm:max-w-md">
          {product.title}
        </span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Multi-image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <ZoomableProductImage
            images={product.images}
            selectedIndex={selectedImageIdx}
            onSelectIndex={setSelectedImageIdx}
            alt={product.title}
            outerClass={frameClasses.outerClass}
            innerClass={frameClasses.innerClass}
            imgClass={frameClasses.imgClass}
            imageFit={product.imageFit}
          />
          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(i)}
                  className={`w-24 aspect-[4/3] rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    i === selectedImageIdx ? 'border-flow-accent' : 'border-flow-border opacity-75'
                  }`}
                >
                  <SafeImage
                    src={img}
                    alt={`${product.title} ${i + 1}`}
                    className={`w-full h-full ${getImageFitClass(product.imageFit)}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 bg-flow-card border border-flow-border rounded-xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
          <div>
            <p className="text-xs text-flow-muted mb-2">
              {product.categoryName?.trim() ? (
                <>
                  <bdi dir="auto">{product.categoryName}</bdi> ·{' '}
                </>
              ) : null}
              {product.stock > 0 ? 'متاح للتجهيز' : 'غير متوفر حالياً'}
            </p>
            <h1 dir="auto" className="text-2xl sm:text-3xl font-bold text-flow-ink leading-snug mb-3 text-start">
              {product.title}
            </h1>
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-bold text-flow-accent">
                {effectivePrice.toLocaleString('en-US')} ج.م
              </span>
              {product.isDiscounted && product.discountPrice && (
                <span className="text-sm text-flow-muted line-through">
                  {product.price.toLocaleString('en-US')} ج.م
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-flow-border/70 pt-4">
            <RichDescriptionView text={product.description} />
          </div>

          {/* Colors */}
          {product.colors.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-flow-muted">درجة اللون:</span>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    dir="auto"
                    onClick={() => setSelectedColor(c)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      activeColor === c
                        ? 'bg-flow-accent text-white border-flow-accent'
                        : 'bg-flow-surface text-flow-ink border-flow-border hover:border-flow-accent'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center gap-4">
              <div className="flex items-center border border-flow-border rounded-lg bg-flow-surface">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  aria-label="تقليل الكمية"
                  className="w-10 h-10 flex items-center justify-center text-flow-ink hover:text-flow-accent disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(5, q + 1))}
                  disabled={qty >= 5}
                  aria-label="زيادة الكمية"
                  className="w-10 h-10 flex items-center justify-center text-flow-ink hover:text-flow-accent disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  addToCart(
                    {
                      id: product.id,
                      title: product.title,
                      price: effectivePrice,
                      image: product.images?.[0] || '',
                      selectedColor: activeColor,
                    },
                    qty,
                    e.currentTarget
                  );
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>أضف للسلة</span>
              </button>
            </div>
            <p className="text-xs text-flow-muted">
              الحد الأقصى للطلب عبر الموقع 5 قطع؛ للكميات الأكبر تواصل معنا عبر واتساب.
            </p>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-flow-surface border border-flow-border text-flow-ink text-sm font-medium rounded-lg hover:border-flow-accent transition-colors"
          >
            <Phone className="w-4 h-4 text-flow-accent" />
            <span>استفسار أو طلب كميات عبر واتساب</span>
          </a>

          <div className="pt-3 border-t border-flow-border/70 flex items-center justify-between gap-3 text-xs text-flow-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-flow-accent shrink-0" />
              <span>توصيل مبرد لجميع محافظات مصر</span>
            </span>
            <Link
              href="/governorates"
              className="font-semibold text-flow-accent hover:underline shrink-0"
            >
              أسعار التوصيل
            </Link>
          </div>
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <section
          aria-label="بوكيهات ومنتجات مشابهة"
          className="mt-16 pt-12 border-t border-flow-border"
        >
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium text-flow-gold mb-1">تنسيقات مختارة لك</p>
              <h2 className="text-xl sm:text-2xl font-bold text-flow-ink">
                بوكيهات ومنتجات مشابهة
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs sm:text-sm font-semibold text-flow-accent hover:underline whitespace-nowrap shrink-0"
            >
              تصفح المتجر الكامل
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
