'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Star, Trash2 } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import {
  CursorPaginationBar,
  PageSizeSelector,
} from '../../../../components/common/PaginationControls';
import { useStore } from '../../../../context/StoreContext';
import {
  deleteReviewAdmin,
  fetchCollectionCount,
  fetchReviewsPageForAdmin,
  toggleReviewApprovalAdmin,
} from '../../../../services/firestoreService';
import type { Review } from '../../../../types';

export default function ReviewsAdminPage() {
  const { refreshCatalog, notifySuccess, notifyError } = useStore();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState(false);
  const latestFetchIdRef = useRef(0);

  useEffect(() => {
    fetchCollectionCount('reviews')
      .then((c) => setTotalCount(c))
      .catch(() => setTotalCount(null));
  }, []);

  const loadPaged = useCallback(
    async (
      targetPageSize: number,
      targetIndex: number,
      targetCursor: QueryDocumentSnapshot<DocumentData> | null
    ) => {
      const fetchId = ++latestFetchIdRef.current;
      setLoading(true);
      try {
        const res = await fetchReviewsPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setReviews(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل التقييمات');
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
    const cursor = cursors[pageIndex] ?? null;
    loadPaged(pageSize, pageIndex, cursor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, pageIndex]);

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(0);
    setCursors([null]);
  };

  const handleToggle = async (rev: Review) => {
    const next = !rev.isApproved;
    try {
      await toggleReviewApprovalAdmin(rev.id, next);
      setReviews((prev) => prev.map((r) => (r.id === rev.id ? { ...r, isApproved: next } : r)));
      await refreshCatalog();
      notifySuccess(next ? 'تم إظهار الرأي في المتجر' : 'تم إخفاء الرأي من المتجر');
    } catch {
      notifyError('تعذر تحديث حالة الرأي');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReviewAdmin(deleteTarget.id);
      setReviews((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      await refreshCatalog();
      notifySuccess('تم حذف التقييم بنجاح');
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف التقييم');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">إدارة آراء العملاء</h1>
          <p className="text-xs text-flow-muted mt-1">
            مراجعة وإظهار أو إخفاء وحذف تقييمات الأعضاء المسجلين
          </p>
        </div>

        <PageSizeSelector
          id="reviews-page-size"
          pageSize={pageSize}
          onChange={handlePageSizeChange}
          totalCount={totalCount}
          itemLabel="تقييم"
        />
      </div>

      {loading ? (
        <p className="text-sm text-flow-muted">جاري التحميل...</p>
      ) : reviews.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-8 text-center text-sm text-flow-muted">
          لا توجد تقييمات محفوظة في قاعدة البيانات بعد.
        </div>
      ) : (
        <>
          <div className="bg-flow-card border border-flow-border rounded-xl divide-y divide-flow-border">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-flow-ink">{rev.userName}</span>
                    <span className="inline-flex items-center gap-0.5 text-xs text-flow-gold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-flow-gold" />
                      {rev.rating}
                    </span>
                    <span className="text-xs text-flow-muted">
                      · {rev.isApproved ? 'ظاهر في المتجر' : 'مخفي'}
                    </span>
                  </div>
                  <p className="text-sm text-flow-ink/80">{rev.comment}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggle(rev)}
                    title={rev.isApproved ? 'إخفاء الرأي' : 'إظهار الرأي'}
                    className="p-2 text-flow-ink hover:text-flow-accent cursor-pointer"
                  >
                    {rev.isApproved ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rev)}
                    className="p-2 text-flow-muted hover:text-flow-danger cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <CursorPaginationBar
            pageIndex={pageIndex}
            pageSize={pageSize}
            displayedCount={reviews.length}
            totalCount={totalCount}
            hasMore={hasMore}
            itemLabel="تقييم"
            onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
            onNext={() => setPageIndex((p) => p + 1)}
          />
        </>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف التقييم"
        itemName={deleteTarget?.userName || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
