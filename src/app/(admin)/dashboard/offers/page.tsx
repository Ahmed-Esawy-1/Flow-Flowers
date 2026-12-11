'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import {
  CursorPaginationBar,
  PageSizeSelector,
} from '../../../../components/common/PaginationControls';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../../../../context/StoreContext';
import { getHomeSectionLabel } from '../../../../data/homeSections';
import {
  deleteInternalOffer,
  fetchCollectionCount,
  fetchOffersPageForAdmin,
} from '../../../../services/firestoreService';
import type { InternalOffer } from '../../../../types';
import { deleteCloudinaryImages } from '../../../../utils/imageOptimizer';
import { encodeSecureId } from '../../../../utils/urlCodec';

export default function InternalOffersListPage() {
  const { getIdToken } = useAuth();
  const { refreshCatalog, notifySuccess, notifyError } = useStore();
  const [offers, setOffers] = useState<InternalOffer[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  const [deleteTarget, setDeleteTarget] = useState<InternalOffer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const latestFetchIdRef = useRef(0);

  useEffect(() => {
    fetchCollectionCount('internalOffers')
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
        const res = await fetchOffersPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setOffers(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل العروض الداخلية');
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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const imageToDelete = deleteTarget.image;
    try {
      await deleteInternalOffer(deleteTarget.id);
      if (imageToDelete) {
        const token = await getIdToken();
        if (token) {
          await deleteCloudinaryImages([imageToDelete], token);
        }
      }
      setOffers((prev) => prev.filter((o) => o.id !== deleteTarget.id));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      await refreshCatalog();
      notifySuccess(`تم حذف العرض «${deleteTarget.title}» بنجاح`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف العرض');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">الإعلانات والعروض الداخلية</h1>
          <p className="text-xs text-flow-muted mt-1">
            تحديد ظهور العرض بعد وقت معين أو عند الوصول لسكشن محدد في الصفحة الرئيسية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PageSizeSelector
            id="offers-page-size"
            pageSize={pageSize}
            onChange={handlePageSizeChange}
            totalCount={totalCount}
            itemLabel="عرض"
          />
          <Link
            href="/dashboard/offers/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة عرض داخلي</span>
          </Link>
        </div>
      </div>

      <div className="bg-flow-card border border-flow-border rounded-xl divide-y divide-flow-border">
        {loading ? (
          <div className="p-8 text-center text-sm text-flow-muted">جاري تحميل العروض...</div>
        ) : offers.length === 0 ? (
          <div className="p-8 text-center text-sm text-flow-muted">
            لا توجد عروض داخلية مضافة بعد.
          </div>
        ) : (
          offers.map((offer) => (
            <div key={offer.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-flow-ink">{offer.title}</p>
                <p className="text-xs text-flow-muted mt-1">
                  طريقة الظهور:{' '}
                  {offer.triggerType === 'delay'
                    ? `بعد ${offer.triggerValue} ثانية`
                    : `عند الوصول إلى: ${getHomeSectionLabel(offer.triggerValue)}`}{' '}
                  · {offer.isActive ? 'نشط' : 'متوقف'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/offers/edit/${encodeSecureId(offer.id)}`}
                  aria-label={`تعديل ${offer.title}`}
                  className="p-2 text-flow-ink hover:text-flow-accent"
                >
                  <Edit3 className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(offer)}
                  className="p-2 text-flow-muted hover:text-flow-danger cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {!loading && (
        <CursorPaginationBar
          pageIndex={pageIndex}
          pageSize={pageSize}
          displayedCount={offers.length}
          totalCount={totalCount}
          hasMore={hasMore}
          itemLabel="عرض"
          onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
          onNext={() => setPageIndex((p) => p + 1)}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف العرض الداخلي"
        itemName={deleteTarget?.title || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
