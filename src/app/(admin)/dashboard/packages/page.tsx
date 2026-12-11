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
import { stripRichFormatting } from '../../../../components/common/RichDescriptionView';
import { SafeImage } from '../../../../components/common/SafeImage';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../../../../context/StoreContext';
import {
  deletePackage,
  fetchCollectionCount,
  fetchPackagesPageForAdmin,
} from '../../../../services/firestoreService';
import type { BouquetPackage } from '../../../../types';
import { getImageFitClass } from '../../../../utils/imageDisplay';
import { deleteCloudinaryImages } from '../../../../utils/imageOptimizer';
import { encodeSecureId } from '../../../../utils/urlCodec';

export default function PackagesListPage() {
  const { getIdToken } = useAuth();
  const { refreshCatalog, notifySuccess, notifyError } = useStore();
  const [packages, setPackages] = useState<BouquetPackage[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  const [deleteTarget, setDeleteTarget] = useState<BouquetPackage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const latestFetchIdRef = useRef(0);

  useEffect(() => {
    fetchCollectionCount('packages')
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
        const res = await fetchPackagesPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setPackages(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل الباقات');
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
      await deletePackage(deleteTarget.id);
      if (imageToDelete) {
        const token = await getIdToken();
        if (token) {
          await deleteCloudinaryImages([imageToDelete], token);
        }
      }
      setPackages((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      await refreshCatalog();
      notifySuccess(`تم حذف باقة «${deleteTarget.title}» بنجاح`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف الباقة');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">عروض الباقات</h1>
          <p className="text-xs text-flow-muted mt-1">
            تظهر بحد أقصى 10 باقات أسفل بعضها في الصفحة الرئيسية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PageSizeSelector
            id="packages-page-size"
            pageSize={pageSize}
            onChange={handlePageSizeChange}
            totalCount={totalCount}
            itemLabel="باقة"
          />
          <Link
            href="/dashboard/packages/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة باقة جديدة</span>
          </Link>
        </div>
      </div>

      <div className="bg-flow-card border border-flow-border rounded-xl divide-y divide-flow-border">
        {loading ? (
          <div className="p-10 text-center text-sm text-flow-muted">جاري تحميل الباقات...</div>
        ) : packages.length === 0 ? (
          <div className="p-10 text-center text-sm text-flow-muted">
            لا توجد باقات مضافة بعد.
          </div>
        ) : (
          packages.map((pkg) => (
            <div key={pkg.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <div className="w-16 aspect-[4/3] rounded-lg overflow-hidden bg-flow-surface shrink-0">
                  <SafeImage
                    src={pkg.image}
                    alt={pkg.title}
                    className={`w-full h-full ${getImageFitClass(pkg.imageFit)}`}
                  />
                </div>
                <div className="min-w-0">
                  <h3 dir="auto" className="text-sm font-bold text-flow-ink truncate text-start">
                    {pkg.order}. {pkg.title}
                  </h3>
                  <p className="text-xs text-flow-muted truncate">
                    {stripRichFormatting(pkg.description)}
                  </p>
                  <p className="text-xs font-semibold text-flow-accent mt-0.5 tabular-nums">
                    {(pkg.discountPrice || pkg.price).toLocaleString('en-US')} ج.م ·{' '}
                    {pkg.isActive ? 'نشطة' : 'مخفية'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/packages/edit/${encodeSecureId(pkg.id)}`}
                  aria-label={`تعديل ${pkg.title}`}
                  className="p-2 text-flow-ink hover:text-flow-accent"
                >
                  <Edit3 className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(pkg)}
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
          displayedCount={packages.length}
          totalCount={totalCount}
          hasMore={hasMore}
          itemLabel="باقة"
          onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
          onNext={() => setPageIndex((p) => p + 1)}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف الباقة"
        itemName={deleteTarget?.title || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
