'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { SafeImage } from '../../components/common/SafeImage';
import { useStore } from '../../context/StoreContext';

export default function CartPage() {
  const { cart, cartCount, cartSubtotal, updateCartQuantity, removeFromCart, clearCart } =
    useStore();
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-flow-ink">سلة المشتريات</h1>
        <Link
          href="/shop"
          className="text-sm font-semibold text-flow-accent hover:underline"
        >
          متابعة التسوق
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-12 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-flow-muted mx-auto" />
          <p className="text-lg font-semibold text-flow-ink">السلة فارغة حالياً</p>
          <p className="text-sm text-flow-muted">
            تصفح تشكيلة Flow لاختيار بوكيه الزفاف أو الهدية المناسبة.
          </p>
          <Link
            href="/shop"
            className="inline-block px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
          >
            تصفح المتجر
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between bg-flow-surface border border-flow-border rounded-xl px-4 py-3">
              <span className="text-sm font-bold text-flow-ink tabular-nums">
                منتجات السلة ({cart.length})
              </span>
              <button
                type="button"
                onClick={() => setClearConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-flow-danger bg-flow-card border border-flow-border rounded-lg hover:border-flow-danger transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>إفراغ السلة</span>
              </button>
            </div>

            {cart.map((item) => (
              <div
                key={`${item.id}-${item.selectedColor || ''}`}
                className="bg-flow-card border border-flow-border rounded-xl p-4 flex items-start gap-4"
              >
                <div className="w-24 sm:w-28 aspect-[4/3] rounded-lg overflow-hidden bg-flow-surface shrink-0">
                  <SafeImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                </div>

                {/* Vertical Stack: Name -> Price -> Quantity & Delete Buttons */}
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div>
                    <h3 dir="auto" className="text-sm sm:text-base font-semibold text-flow-ink leading-snug text-start">
                      {item.title}
                    </h3>
                    {item.selectedColor && (
                      <p className="text-xs text-flow-muted mt-0.5">اللون: {item.selectedColor}</p>
                    )}
                  </div>

                  <p className="text-sm sm:text-base font-bold text-flow-accent tabular-nums">
                    {item.price.toLocaleString('en-US')} ج.م
                    {item.quantity > 1 && (
                      <span className="text-xs font-medium text-flow-muted mr-2">
                        (الإجمالي: {(item.price * item.quantity).toLocaleString('en-US')} ج.م)
                      </span>
                    )}
                  </p>

                  <div className="flex items-center gap-2.5 pt-1">
                    <div className="flex items-center border border-flow-border rounded-lg bg-flow-surface">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(item.id, item.quantity - 1, item.selectedColor || '')
                        }
                        aria-label="تقليل"
                        className="w-8 h-8 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(item.id, item.quantity + 1, item.selectedColor || '')
                        }
                        aria-label="زيادة"
                        className="w-8 h-8 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id, item.selectedColor || '')}
                      aria-label="حذف من السلة"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-flow-muted hover:text-flow-danger bg-flow-surface rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Cart Summary Box -> Proceeds to Separate Checkout Page */}
          <aside className="lg:col-span-4 bg-flow-card border border-flow-border rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="text-lg font-bold text-flow-ink pb-3 border-b border-flow-border">
              ملخص السلة
            </h2>

            <div className="space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between text-flow-muted">
                <span>إجمالي القطع</span>
                <span>{cartCount} قطعة</span>
              </div>
              <div className="flex justify-between text-base font-bold text-flow-ink pt-2 border-t border-flow-border/60">
                <span>المجموع الفرعي</span>
                <span className="text-flow-accent">{cartSubtotal.toLocaleString('en-US')} ج.م</span>
              </div>
            </div>

            <p className="text-xs text-flow-muted leading-relaxed">
              يتم احتساب تكلفة الشحن حسب المحافظة في خطوة إتمام الطلب.
            </p>

            <Link
              href="/checkout"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover transition-colors"
            >
              <span>المتابعة لإتمام الطلب</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </aside>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={clearConfirmOpen}
        title="إفراغ السلة"
        itemName="جميع المنتجات في السلة"
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          clearCart();
          setClearConfirmOpen(false);
        }}
      />
    </main>
  );
}
