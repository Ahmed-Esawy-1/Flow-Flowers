'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types';
import { getImageFrameClasses } from '../../utils/imageDisplay';
import { encodeSecureId } from '../../utils/urlCodec';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useStore();
  const effectivePrice =
    product.isDiscounted && product.discountPrice ? product.discountPrice : product.price;
  const discountPct =
    product.isDiscounted && product.discountPrice && product.price > product.discountPrice
      ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
      : 0;

  const productHref = `/product/${encodeSecureId(product.id)}`;
  const frameClasses = getImageFrameClasses(product.imageShape, product.imageFit);
  const hasCategory = Boolean(product.categoryName?.trim());
  const firstColor = product.colors?.[0]?.trim() || '';

  return (
    <article className="group bg-flow-card border border-flow-border rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <Link
        href={productHref}
        className={`relative block ${frameClasses.outerClass}`}
      >
        <div className={frameClasses.innerClass}>
          <SafeImage
            src={product.images?.[0]}
            alt={product.title}
            className={`${frameClasses.imgClass} transition-transform duration-300 group-hover:scale-[1.03]`}
          />
        </div>
        {discountPct > 0 && (
          <span className="absolute top-3 right-3 px-2.5 py-1 text-xs font-semibold bg-flow-accent text-white rounded-md tabular-nums">
            خصم {discountPct}%
          </span>
        )}
      </Link>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          {(hasCategory || firstColor) && (
            <div className="text-xs text-flow-muted mb-1 flex items-center gap-1.5 truncate">
              {hasCategory && <bdi dir="auto">{product.categoryName}</bdi>}
              {hasCategory && firstColor && <span aria-hidden="true">·</span>}
              {firstColor && <bdi dir="auto">{firstColor}</bdi>}
            </div>
          )}
          <Link href={productHref} className="block">
            <h3
              dir="auto"
              className="text-base font-semibold text-flow-ink leading-snug line-clamp-2 group-hover:text-flow-accent transition-colors text-start"
            >
              {product.title}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-flow-border/70">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-bold text-flow-accent">
              {effectivePrice.toLocaleString('en-US')} ج.م
            </span>
            {product.isDiscounted && product.discountPrice && (
              <span className="text-xs text-flow-muted line-through">
                {product.price.toLocaleString('en-US')}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) =>
              addToCart(
                {
                  id: product.id,
                  title: product.title,
                  price: effectivePrice,
                  image: product.images?.[0] || '',
                  selectedColor: product.colors?.[0] || '',
                },
                1,
                e.currentTarget
              )
            }
            aria-label={`إضافة ${product.title} إلى السلة`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-flow-surface text-flow-ink hover:bg-flow-accent hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>أضف</span>
          </button>
        </div>
      </div>
    </article>
  );
}
