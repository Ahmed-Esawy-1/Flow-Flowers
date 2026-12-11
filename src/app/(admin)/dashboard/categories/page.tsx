'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { ModalShell } from '../../../../components/common/ModalShell';
import {
  CursorPaginationBar,
  PageSizeSelector,
} from '../../../../components/common/PaginationControls';
import { useStore } from '../../../../context/StoreContext';
import {
  deleteCategory,
  fetchCategoriesPageForAdmin,
  fetchCollectionCount,
  saveCategoryWithSwap,
} from '../../../../services/firestoreService';
import type { Category } from '../../../../types';

export default function CategoriesPage() {
  const { categories, refreshCatalog, notifySuccess, notifyError } = useStore();
  const [pagedCategories, setPagedCategories] = useState<Category[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  // Small modal state for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState('1');
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const latestFetchIdRef = useRef(0);

  const loadCount = useCallback(() => {
    fetchCollectionCount('categories')
      .then((c) => setTotalCount(c))
      .catch(() => setTotalCount(null));
  }, []);

  useEffect(() => {
    loadCount();
  }, [loadCount]);

  const loadPaged = useCallback(
    async (
      targetPageSize: number,
      targetIndex: number,
      targetCursor: QueryDocumentSnapshot<DocumentData> | null
    ) => {
      const fetchId = ++latestFetchIdRef.current;
      setLoading(true);
      try {
        const res = await fetchCategoriesPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setPagedCategories(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل التصنيفات');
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

  const nextAvailableOrder = useMemo(() => {
    if (categories.length === 0) return 1;
    const maxOrder = Math.max(...categories.map((c) => Number(c.order) || 0));
    return maxOrder + 1;
  }, [categories]);

  const openAddModal = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setOrder(String(nextAvailableOrder));
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setOrder(String(cat.order));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const id = editing?.id || `cat_${Date.now()}`;
      const desiredOrder = Math.max(1, Number(order) || 1);

      const conflict = categories.find((c) => c.id !== id && c.order === desiredOrder);

      let swapPartner: { id: string; nextOrder: number } | null = null;
      if (conflict) {
        const swappedOrder = editing ? editing.order : nextAvailableOrder;
        swapPartner = { id: conflict.id, nextOrder: swappedOrder };
      }

      await saveCategoryWithSwap(
        {
          id,
          name,
          slug: editing?.slug || id,
          description,
          order: desiredOrder,
        },
        !editing,
        swapPartner
      );
      await refreshCatalog();
      loadCount();
      loadPaged(pageSize, pageIndex, cursors[pageIndex] ?? null);
      setModalOpen(false);

      if (swapPartner && conflict) {
        notifySuccess(
          `تم ${editing ? 'تعديل' : 'إضافة'} التصنيف وتبديل ترتيبه تلقائياً مع «${conflict.name}»`
        );
      } else {
        notifySuccess(editing ? 'تم حفظ تعديلات التصنيف بنجاح' : 'تمت إضافة التصنيف بنجاح');
      }
    } catch {
      notifyError('تعذر حفظ التصنيف، يرجى المحاولة مرة أخرى');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategory(deleteTarget.id);
      setPagedCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      await refreshCatalog();
      notifySuccess(`تم حذف التصنيف «${deleteTarget.name}» بنجاح`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف التصنيف');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">إدارة التصنيفات</h1>
          <p className="text-xs text-flow-muted mt-1 tabular-nums">
            إجمالي التصنيفات: {totalCount !== null ? totalCount.toLocaleString('en-US') : pagedCategories.length} تصنيف · عند اختيار ترتيب مستخدم مسبقاً يتم تبديله تلقائياً
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PageSizeSelector
            id="categories-page-size"
            pageSize={pageSize}
            onChange={handlePageSizeChange}
            totalCount={totalCount}
            itemLabel="تصنيف"
          />
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة تصنيف جديد</span>
          </button>
        </div>
      </div>

      <div className="bg-flow-card border border-flow-border rounded-xl overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="bg-flow-surface border-b border-flow-border text-xs text-flow-muted">
            <tr>
              <th className="py-3 px-4 w-20">الترتيب</th>
              <th className="py-3 px-4">اسم التصنيف</th>
              <th className="py-3 px-4">الوصف</th>
              <th className="py-3 px-4 text-left">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-flow-border">
            {loading ? (
              <tr>
                <td colSpan={4} className="py-10 px-4 text-center text-sm text-flow-muted">
                  جاري تحميل التصنيفات...
                </td>
              </tr>
            ) : pagedCategories.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-10 px-4 text-center text-sm text-flow-muted">
                  لا توجد تصنيفات مضافة بعد.
                </td>
              </tr>
            ) : (
              pagedCategories.map((cat) => (
                <tr key={cat.id} className="hover:bg-flow-surface/40">
                  <td className="py-3.5 px-4 font-bold text-flow-accent tabular-nums">
                    {cat.order}
                  </td>
                  <td dir="auto" className="py-3.5 px-4 font-semibold text-flow-ink text-start">
                    {cat.name}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-flow-muted max-w-md">
                    {cat.description || '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        aria-label={`تعديل ${cat.name}`}
                        className="p-2 text-flow-ink hover:text-flow-accent rounded-lg hover:bg-flow-surface cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cat)}
                        aria-label={`حذف ${cat.name}`}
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

      {!loading && (
        <CursorPaginationBar
          pageIndex={pageIndex}
          pageSize={pageSize}
          displayedCount={pagedCategories.length}
          totalCount={totalCount}
          hasMore={hasMore}
          itemLabel="تصنيف"
          onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
          onNext={() => setPageIndex((p) => p + 1)}
        />
      )}

      {/* Small Add / Edit Category Modal */}
      <ModalShell
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="pb-3 border-b border-flow-border">
            <h2 className="text-lg font-bold text-flow-ink">
              {editing ? 'تعديل التصنيف' : 'إضافة تصنيف جديد'}
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              اسم التصنيف <span className="text-flow-danger">*</span>
            </label>
            <input
              type="text"
              required
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">وصف مختصر</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={400}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              الترتيب <span className="text-flow-danger">*</span>
            </label>
            <input
              type="number"
              required
              min={1}
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
            />
            <p className="text-[11px] text-flow-muted mt-1">
              إذا كان الترتيب مشغولاً بتصنيف آخر سيتم تبديل ترتيبه تلقائياً.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 bg-flow-surface text-flow-ink text-sm rounded-lg cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                name.trim().length === 0 ||
                !order ||
                Number(order) < 1 ||
                (Boolean(editing) &&
                  name === editing!.name &&
                  description === (editing!.description || '') &&
                  order === String(editing!.order))
              }
              className="px-5 py-2 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editing ? 'حفظ التعديلات' : 'إضافة التصنيف'}
            </button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف التصنيف"
        itemName={deleteTarget?.name || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
