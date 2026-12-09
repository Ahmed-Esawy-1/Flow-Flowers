'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Package } from 'lucide-react';
import { PageSizeSelector, PaginationBar } from '../../components/common/PaginationControls';
import { useAuth } from '../../context/AuthContext';
import { fetchMyOrders } from '../../services/firestoreService';
import type { Order, OrderStatus } from '../../types';

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'قيد المراجعة',
  confirmed: 'تم التأكيد',
  preparing: 'جاري تنسيق البوكيه',
  shipped: 'في الطريق للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export default function OrdersPage() {
  const router = useRouter();
  const { firebaseUser, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.replace('/login');
    }
  }, [authLoading, firebaseUser, router]);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoadingOrders(true);
    fetchMyOrders(firebaseUser.uid)
      .then((list) => setOrders(list))
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [firebaseUser]);

  const totalPages = Math.max(1, Math.ceil(orders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return orders.slice(start, start + pageSize);
  }, [orders, safePage, pageSize]);

  if (authLoading) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-flow-muted">
        جاري التحقق من الحساب...
      </main>
    );
  }

  if (!firebaseUser) {
    return null;
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Package className="w-6 h-6 text-flow-accent" />
          <h1 className="text-2xl sm:text-3xl font-bold text-flow-ink">طلباتي ومتابعة الحالة</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {orders.length > 0 && (
            <PageSizeSelector
              id="my-orders-page-size"
              pageSize={pageSize}
              onChange={(nextSize) => {
                setPageSize(nextSize);
                setCurrentPage(1);
              }}
              totalCount={orders.length}
              itemLabel="طلب"
            />
          )}

          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-flow-accent hover:underline"
          >
            <span>الملف الشخصي</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <section className="bg-flow-card border border-flow-border rounded-xl p-6 space-y-4">
        {loadingOrders ? (
          <p className="text-sm text-flow-muted py-8 text-center">جاري تحميل طلباتك...</p>
        ) : orders.length === 0 ? (
          <div className="py-10 text-center space-y-4">
            <p className="text-base font-semibold text-flow-ink">
              لم تقم بإجراء أي طلبات مسجلة بحسابك بعد
            </p>
            <p className="text-sm text-flow-muted">
              تصفح تشكيلة Flow لاختيار بوكيه الزفاف أو الهدية المناسبة.
            </p>
            <Link
              href="/shop"
              className="inline-block px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
            >
              تصفح المتجر الآن
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {paginatedOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="border border-flow-border rounded-xl p-5 bg-flow-canvas/60 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-flow-ink">
                      {ord.orderCode}
                    </span>
                    <span className="text-xs font-semibold text-flow-accent bg-flow-surface px-3 py-1 rounded-md border border-flow-border">
                      الحالة: {STATUS_LABELS[ord.status] || ord.status}
                    </span>
                  </div>

                  <p className="text-xs text-flow-muted">
                    {ord.governorateName} · {ord.address}
                  </p>

                  <div className="text-xs text-flow-ink/85 leading-relaxed">
                    {ord.items.map((it) => `${it.title} (×${it.quantity})`).join(' · ')}
                  </div>

                  <div className="flex items-center justify-between text-sm font-bold text-flow-ink pt-2.5 border-t border-flow-border/70 tabular-nums">
                    <span>الإجمالي النهائي</span>
                    <span className="text-flow-accent">{ord.total.toLocaleString('en-US')} ج.م</span>
                  </div>
                </div>
              ))}
            </div>

            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={orders.length}
              pageSize={pageSize}
              itemLabel="طلب"
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </section>
    </main>
  );
}
