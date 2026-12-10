'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types';
import { resolveImageFit } from '../../utils/imageDisplay';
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
  const safeFit = resolveImageFit(product.imageFit);
  const hasCategory = Boolean(product.categoryName?.trim());
  const firstColor = product.colors?.[0]?.trim() || '';

  const imgClass =
    safeFit === 'contain'
      ? 'w-full h-full object-contain block transition-transform duration-300 group-hover:scale-[1.03]'
      : 'w-full h-full object-cover block transition-transform duration-300 group-hover:scale-[1.03]';

  return (
    <article className="group w-full h-full bg-flow-card border border-flow-border rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <Link
        href={productHref}
        className="relative w-full h-48 sm:h-64 lg:h-72 bg-flow-surface overflow-hidden block shrink-0"
      >
        <SafeImage
          src={product.images?.[0]}
          alt={product.title}
          className={imgClass}
        />
        {discountPct > 0 && (
          <span className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold bg-flow-accent text-white rounded-md tabular-nums">
            خصم {discountPct}%
          </span>
        )}
      </Link>

      <div className="px-3 pt-2 pb-3 sm:px-4 sm:pt-2.5 sm:pb-4 flex flex-col flex-1 justify-between gap-2 min-w-0">
        <div className="min-w-0">
          {(hasCategory || firstColor) && (
            <div className="text-[11px] sm:text-xs text-flow-muted mb-0.5 leading-tight flex items-center gap-1.5 truncate">
              {hasCategory && <bdi dir="auto">{product.categoryName}</bdi>}
              {hasCategory && firstColor && <span aria-hidden="true">·</span>}
              {firstColor && <bdi dir="auto">{firstColor}</bdi>}
            </div>
          )}
          <Link href={productHref} className="block min-w-0">
            <h3
              dir="auto"
              title={product.title}
              className="text-sm sm:text-base font-semibold text-flow-ink leading-snug truncate group-hover:text-flow-accent transition-colors text-start"
            >
              {product.title}
            </h3>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pt-2 border-t border-flow-border/70 mt-auto">
          <div className="flex items-baseline gap-1.5 sm:gap-2 tabular-nums">
            <span className="text-sm sm:text-base font-bold text-flow-accent">
              {effectivePrice.toLocaleString('en-US')} ج.م
            </span>
            {product.isDiscounted && product.discountPrice && (
              <span className="text-[11px] sm:text-xs text-flow-muted line-through">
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
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold bg-flow-surface text-flow-ink hover:bg-flow-accent hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>أضف</span>
          </button>
        </div>
      </div>
    </article>
  );
}
