'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import {
  CursorPaginationBar,
  PageSizeSelector,
  PaginationBar,
} from '../../../../components/common/PaginationControls';
import { SafeImage } from '../../../../components/common/SafeImage';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../../../../context/StoreContext';
import {
  deleteProduct,
  fetchAllProductsForAdminSearch,
  fetchCollectionCount,
  fetchProductsPageForAdmin,
} from '../../../../services/firestoreService';
import type { Product } from '../../../../types';
import { getImageFitClass } from '../../../../utils/imageDisplay';
import { deleteCloudinaryImages } from '../../../../utils/imageOptimizer';
import { encodeSecureId } from '../../../../utils/urlCodec';

export default function ProductsListPage() {
  const { getIdToken } = useAuth();
  const { refreshCatalog, notifySuccess, notifyError } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [searchPool, setSearchPool] = useState<Product[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchPage, setSearchPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const latestFetchIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setSearchPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadCount = useCallback(() => {
    fetchCollectionCount('products')
      .then((c) => setTotalCount(c))
      .catch(() => setTotalCount(null));
  }, []);

  useEffect(() => {
    loadCount();
  }, [loadCount]);

  const loadPagedProducts = useCallback(
    async (
      targetPageSize: number,
      targetIndex: number,
      targetCursor: QueryDocumentSnapshot<DocumentData> | null
    ) => {
      const fetchId = ++latestFetchIdRef.current;
      setLoading(true);
      try {
        const res = await fetchProductsPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setProducts(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل المنتجات');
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
    loadPagedProducts(pageSize, pageIndex, cursor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, pageIndex, debouncedSearch]);

  useEffect(() => {
    if (!debouncedSearch || searchPool !== null) return;
    let cancelled = false;
    setSearchLoading(true);
    fetchAllProductsForAdminSearch(300)
      .then((list) => {
        if (!cancelled) setSearchPool(list);
      })
      .catch(() => {
        if (!cancelled) notifyError('تعذر البحث في المنتجات');
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, searchPool, notifyError]);

  const filteredSearchProducts = useMemo(() => {
    if (!debouncedSearch || !searchPool) return [];
    const q = debouncedSearch.toLowerCase();
    return searchPool.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
    );
  }, [debouncedSearch, searchPool]);

  const searchTotalPages = Math.max(1, Math.ceil(filteredSearchProducts.length / pageSize));
  const safeSearchPage = Math.min(searchPage, searchTotalPages);

  const displayedProducts = useMemo(() => {
    if (!debouncedSearch) return products;
    const start = (safeSearchPage - 1) * pageSize;
    return filteredSearchProducts.slice(start, start + pageSize);
  }, [debouncedSearch, products, filteredSearchProducts, safeSearchPage, pageSize]);

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(0);
    setCursors([null]);
    setSearchPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const urlsToDelete = deleteTarget.images || [];
    try {
      await deleteProduct(deleteTarget.id);
      if (urlsToDelete.length > 0) {
        const token = await getIdToken();
        if (token) {
          await deleteCloudinaryImages(urlsToDelete, token);
        }
      }
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setSearchPool((prev) => (prev ? prev.filter((p) => p.id !== deleteTarget.id) : prev));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      await refreshCatalog();
      notifySuccess(`تم حذف المنتج «${deleteTarget.title}» بنجاح`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف المنتج');
    } finally {
      setDeleting(false);
    }
  };

  const isBusyLoading = debouncedSearch ? searchLoading : loading;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">إدارة المنتجات</h1>
          <p className="text-xs text-flow-muted mt-1 tabular-nums">
            إجمالي المنتجات: {totalCount !== null ? totalCount.toLocaleString('en-US') : products.length} منتج
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PageSizeSelector
            id="products-page-size"
            pageSize={pageSize}
            onChange={handlePageSizeChange}
            totalCount={debouncedSearch ? filteredSearchProducts.length : totalCount}
            itemLabel="منتج"
          />
          <Link
            href="/dashboard/products/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة منتج جديد</span>
          </Link>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-flow-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          dir={search ? 'auto' : 'rtl'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث في المنتجات..."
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

      <div className="bg-flow-card border border-flow-border rounded-xl overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="bg-flow-surface border-b border-flow-border text-xs text-flow-muted">
            <tr>
              <th className="py-3 px-4">المنتج</th>
              <th className="py-3 px-4">التصنيف</th>
              <th className="py-3 px-4">السعر</th>
              <th className="py-3 px-4">المخزون</th>
              <th className="py-3 px-4 text-left">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-flow-border">
            {isBusyLoading ? (
              <tr>
                <td colSpan={5} className="py-10 px-4 text-center text-sm text-flow-muted">
                  جاري تحميل المنتجات...
                </td>
              </tr>
            ) : displayedProducts.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 px-4 text-center text-sm text-flow-muted">
                  {debouncedSearch
                    ? 'لا توجد منتجات مطابقة لبحثك.'
                    : 'لا توجد منتجات مضافة بعد.'}
                </td>
              </tr>
            ) : (
              displayedProducts.map((prod) => (
                <tr key={prod.id} className="hover:bg-flow-surface/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 aspect-[4/3] rounded-md overflow-hidden bg-flow-surface shrink-0">
                        <SafeImage
                          src={prod.images?.[0]}
                          alt={prod.title}
                          className={`w-full h-full ${getImageFitClass(prod.imageFit)}`}
                        />
                      </div>
                      <div>
                        <p dir="auto" className="font-semibold text-flow-ink line-clamp-1 text-start">
                          {prod.title}
                        </p>
                        <p className="text-[11px] text-flow-muted">
                          {prod.isDiscounted ? 'بخصم' : 'سعر أساسي'}
                          {prod.isHero ? ' · في الهيرو' : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-flow-muted">
                    {prod.categoryName || 'بدون تصنيف'}
                  </td>
                  <td className="py-3 px-4 tabular-nums">
                    {prod.isDiscounted && prod.discountPrice ? (
                      <div>
                        <span className="font-bold text-flow-accent">
                          {prod.discountPrice.toLocaleString('en-US')} ج.م
                        </span>
                        <span className="text-xs text-flow-muted line-through mr-1.5">
                          {prod.price.toLocaleString('en-US')}
                        </span>
                      </div>
                    ) : (
                      <span className="font-semibold text-flow-ink">
                        {prod.price.toLocaleString('en-US')} ج.م
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums text-xs">{prod.stock}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/dashboard/products/edit/${encodeSecureId(prod.id)}`}
                        aria-label={`تعديل ${prod.title}`}
                        className="p-2 text-flow-ink hover:text-flow-accent rounded-lg hover:bg-flow-surface"
                      >
                        <Edit3 className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(prod)}
                        aria-label={`حذف ${prod.title}`}
                        className="p-2 text-flow-muted hover:text-flow-danger rounded-lg hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isBusyLoading &&
        (debouncedSearch ? (
          <PaginationBar
            currentPage={safeSearchPage}
            totalPages={searchTotalPages}
            totalItems={filteredSearchProducts.length}
            pageSize={pageSize}
            itemLabel="منتج"
            onPageChange={setSearchPage}
          />
        ) : (
          <CursorPaginationBar
            pageIndex={pageIndex}
            pageSize={pageSize}
            displayedCount={displayedProducts.length}
            totalCount={totalCount}
            hasMore={hasMore}
            itemLabel="منتج"
            onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
            onNext={() => setPageIndex((p) => p + 1)}
          />
        ))}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف المنتج"
        itemName={deleteTarget?.title || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
