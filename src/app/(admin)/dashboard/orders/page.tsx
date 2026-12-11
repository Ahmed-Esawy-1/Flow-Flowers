'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, Trash2, X } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import {
  CursorPaginationBar,
  PageSizeSelector,
  PaginationBar,
} from '../../../../components/common/PaginationControls';
import { useStore } from '../../../../context/StoreContext';
import {
  deleteOrderAdmin,
  fetchAllOrdersForAdmin,
  fetchCollectionCount,
  fetchOrdersPageForAdmin,
  updateOrderAdmin,
} from '../../../../services/firestoreService';
import type { Order, OrderStatus } from '../../../../types';
import { smartSearchScore } from '../../../../utils/smartSearch';

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'قيد المراجعة' },
  { value: 'confirmed', label: 'تم التأكيد' },
  { value: 'preparing', label: 'جاري التجهيز' },
  { value: 'shipped', label: 'في الشحن' },
  { value: 'delivered', label: 'تم التسليم' },
  { value: 'cancelled', label: 'ملغي' },
];

export default function OrdersAdminPage() {
  const { notifySuccess, notifyError } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [searchPool, setSearchPool] = useState<Order[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchPage, setSearchPage] = useState<number>(1);

  const latestFetchIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setSearchPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchCollectionCount('orders')
      .then((c) => setTotalCount(c))
      .catch(() => setTotalCount(null));
  }, []);

  const loadPagedOrders = useCallback(
    async (
      targetPageSize: number,
      targetIndex: number,
      targetCursor: QueryDocumentSnapshot<DocumentData> | null
    ) => {
      const fetchId = ++latestFetchIdRef.current;
      setLoading(true);
      try {
        const res = await fetchOrdersPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setOrders(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل الطلبات');
        }
      } finally {
        if (fetchId === latestFetchIdRef.current) {
          setLoading(false);
        }
      }
    },
    [notifyError]
  );

  useEffect(() => {
    if (debouncedSearch) return;
    const cursor = cursors[pageIndex] ?? null;
    loadPagedOrders(pageSize, pageIndex, cursor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, pageIndex, debouncedSearch]);

  useEffect(() => {
    if (!debouncedSearch || searchPool !== null) return;
    let cancelled = false;
    setSearchLoading(true);
    fetchAllOrdersForAdmin(300)
      .then((list) => {
        if (!cancelled) setSearchPool(list);
      })
      .catch(() => {
        if (!cancelled) notifyError('تعذر البحث في الطلبات');
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, searchPool, notifyError]);

  const filteredSearchOrders = useMemo(() => {
    if (!debouncedSearch || !searchPool) return [];
    const qLower = debouncedSearch.toLowerCase();

    return searchPool
      .map((ord) => {
        const statusLabel = STATUS_OPTIONS.find((s) => s.value === ord.status)?.label || '';
        const itemTitles = ord.items.map((it) => it.title).join(' ');
        const directMatch =
          ord.orderCode.toLowerCase().includes(qLower) ||
          ord.customerName.toLowerCase().includes(qLower) ||
          ord.phone.toLowerCase().includes(qLower) ||
          ord.governorateName.toLowerCase().includes(qLower) ||
          ord.address.toLowerCase().includes(qLower) ||
          itemTitles.toLowerCase().includes(qLower);

        const score = directMatch
          ? 120
          : smartSearchScore(debouncedSearch, [
              ord.orderCode,
              ord.customerName,
              ord.phone,
              ord.governorateName,
              ord.address,
              ord.notes || '',
              statusLabel,
              itemTitles,
            ]);

        return score > 0 ? { order: ord, score } : null;
      })
      .filter((item): item is { order: Order; score: number } => item !== null)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.order);
  }, [debouncedSearch, searchPool]);

  const searchTotalPages = Math.max(1, Math.ceil(filteredSearchOrders.length / pageSize));
  const safeSearchPage = Math.min(searchPage, searchTotalPages);

  const displayedOrders = useMemo(() => {
    if (!debouncedSearch) return orders;
    const start = (safeSearchPage - 1) * pageSize;
    return filteredSearchOrders.slice(start, start + pageSize);
  }, [debouncedSearch, orders, filteredSearchOrders, safeSearchPage, pageSize]);

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(0);
    setCursors([null]);
    setSearchPage(1);
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderAdmin(orderId, { status, isUnreadByAdmin: false });
      const applyUpdate = (list: Order[]) =>
        list.map((o) => (o.id === orderId ? { ...o, status, isUnreadByAdmin: false } : o));
      setOrders(applyUpdate);
      setSearchPool((prev) => (prev ? applyUpdate(prev) : prev));
      const label = STATUS_OPTIONS.find((s) => s.value === status)?.label || status;
      notifySuccess(`تم تحديث حالة الطلب إلى «${label}»`);
    } catch {
      notifyError('تعذر تحديث حالة الطلب');
    }
  };

  const handleMarkRead = async (orderId: string) => {
    try {
      await updateOrderAdmin(orderId, { isUnreadByAdmin: false });
      const applyUpdate = (list: Order[]) =>
        list.map((o) => (o.id === orderId ? { ...o, isUnreadByAdmin: false } : o));
      setOrders(applyUpdate);
      setSearchPool((prev) => (prev ? applyUpdate(prev) : prev));
      notifySuccess('تم تحديد الطلب كـ «تمت القراءة»');
    } catch {
      notifyError('تعذر تحديث حالة القراءة');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteOrderAdmin(deleteTarget.id);
      setOrders((prev) => prev.filter((o) => o.id !== deleteTarget.id));
      setSearchPool((prev) => (prev ? prev.filter((o) => o.id !== deleteTarget.id) : prev));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      notifySuccess(`تم حذف الطلب ${deleteTarget.orderCode}`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف الطلب');
    } finally {
      setDeleting(false);
    }
  };

  const isBusyLoading = debouncedSearch ? searchLoading : loading;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">الطلبات الواردة</h1>
          <p className="text-xs text-flow-muted mt-1">
            تحديد الطلب كـ «تمت القراءة» أو تغيير حالته يقلل عداد جرس الإشعارات بمقدار واحد
          </p>
        </div>

        <PageSizeSelector
          id="orders-page-size"
          pageSize={pageSize}
          onChange={handlePageSizeChange}
          totalCount={debouncedSearch ? filteredSearchOrders.length : totalCount}
          itemLabel="طلب"
        />
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-flow-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          dir={search ? 'auto' : 'rtl'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث برقم الطلب، اسم العميل، الهاتف، المحافظة أو المنتج..."
          className="w-full pr-10 pl-9 py-2 bg-flow-card border border-flow-border rounded-lg text-sm text-start focus:outline-none focus:border-flow-accent"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="مسح البحث"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-flow-muted hover:text-flow-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isBusyLoading ? (
        <div className="p-8 text-center text-sm text-flow-muted">جاري تحميل الطلبات...</div>
      ) : displayedOrders.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-flow-muted">
            {debouncedSearch
              ? `لا توجد طلبات مطابقة للبحث «${debouncedSearch}».`
              : 'لا توجد طلبات مسجلة حتى الآن.'}
          </p>
          {debouncedSearch && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="px-4 py-2 bg-flow-surface border border-flow-border rounded-lg text-xs font-semibold text-flow-ink hover:border-flow-accent cursor-pointer"
            >
              مسح البحث
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {displayedOrders.map((ord) => (
              <div
                key={ord.id}
                className={`bg-flow-card border rounded-xl p-5 space-y-3 ${
                  ord.isUnreadByAdmin ? 'border-red-300 bg-red-50/20' : 'border-flow-border'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-flow-ink">{ord.orderCode}</span>
                    <span dir="auto" className="text-sm font-semibold text-flow-ink text-start">
                      {ord.customerName}
                    </span>
                    <span className="text-xs text-flow-muted tabular-nums" dir="ltr">
                      {ord.phone}
                    </span>
                    {ord.isUnreadByAdmin && (
                      <span className="text-xs font-bold text-red-600">· طلب جديد</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {ord.isUnreadByAdmin && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(ord.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>تمت القراءة</span>
                      </button>
                    )}

                    <select
                      value={ord.status}
                      onChange={(e) => handleStatusChange(ord.id, e.target.value as OrderStatus)}
                      className="px-3 py-1.5 bg-flow-canvas border border-flow-border rounded-lg text-xs font-semibold"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ord)}
                      aria-label="حذف الطلب"
                      className="p-2 text-flow-muted hover:text-flow-danger cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-xs text-flow-muted">
                  {ord.governorateName} — {ord.address}
                  {ord.notes ? ` · ملاحظة: ${ord.notes}` : ''}
                </div>

                <div className="text-xs text-flow-ink/90 bg-flow-surface/60 p-3 rounded-lg">
                  {ord.items.map((it) => `${it.title} (×${it.quantity})`).join(' · ')}
                </div>

                <div className="flex flex-wrap items-center justify-between text-xs pt-2 border-t border-flow-border/70 tabular-nums">
                  <span className="text-flow-muted">الشحن: {ord.deliveryFee} ج.م</span>
                  <span className="text-sm font-bold text-flow-accent">
                    الإجمالي: {ord.total.toLocaleString('en-US')} ج.م
                  </span>
                </div>
              </div>
            ))}
          </div>

          {debouncedSearch ? (
            <PaginationBar
              currentPage={safeSearchPage}
              totalPages={searchTotalPages}
              totalItems={filteredSearchOrders.length}
              pageSize={pageSize}
              itemLabel="طلب"
              onPageChange={setSearchPage}
            />
          ) : (
            <CursorPaginationBar
              pageIndex={pageIndex}
              pageSize={pageSize}
              displayedCount={displayedOrders.length}
              totalCount={totalCount}
              hasMore={hasMore}
              itemLabel="طلب"
              onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
              onNext={() => setPageIndex((p) => p + 1)}
            />
          )}
        </>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف الطلب"
        itemName={deleteTarget?.orderCode || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
