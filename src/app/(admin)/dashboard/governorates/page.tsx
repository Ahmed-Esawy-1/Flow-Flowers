'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  deleteGovernorate,
  fetchCollectionCount,
  fetchGovernoratesPageForAdmin,
  saveGovernorate,
} from '../../../../services/firestoreService';
import type { Governorate } from '../../../../types';

export default function GovernoratesAdminPage() {
  const { refreshCatalog, notifySuccess, notifyError } = useStore();
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  // Add/Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGov, setEditingGov] = useState<Governorate | null>(null);
  const [nameAr, setNameAr] = useState('');
  const [deliveryPrice, setDeliveryPrice] = useState('100');
  const [estimatedDays, setEstimatedDays] = useState('24 - 48 ساعة');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<Governorate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const latestFetchIdRef = useRef(0);

  const loadCount = useCallback(() => {
    fetchCollectionCount('governorates')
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
        const res = await fetchGovernoratesPageForAdmin(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setGovernorates(res.items);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل المحافظات');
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

  const openAddModal = () => {
    setEditingGov(null);
    setNameAr('');
    setDeliveryPrice('100');
    setEstimatedDays('24 - 48 ساعة');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (gov: Governorate) => {
    setEditingGov(gov);
    setNameAr(gov.nameAr);
    setDeliveryPrice(String(gov.deliveryPrice));
    setEstimatedDays(gov.estimatedDays);
    setIsActive(gov.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const id = editingGov?.id || `gov_${Date.now()}`;
      await saveGovernorate(
        {
          id,
          nameAr,
          deliveryPrice: Math.max(0, Number(deliveryPrice) || 0),
          estimatedDays,
          isActive,
        },
        !editingGov
      );
      await refreshCatalog();
      loadCount();
      loadPaged(pageSize, pageIndex, cursors[pageIndex] ?? null);
      setModalOpen(false);
      notifySuccess(editingGov ? `تم تحديث محافظة «${nameAr}» بنجاح` : `تمت إضافة محافظة «${nameAr}» بنجاح`);
    } catch {
      notifyError('تعذر حفظ بيانات المحافظة');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteGovernorate(deleteTarget.id);
      setGovernorates((prev) => prev.filter((g) => g.id !== deleteTarget.id));
      setTotalCount((c) => (typeof c === 'number' ? Math.max(0, c - 1) : c));
      await refreshCatalog();
      notifySuccess(`تم حذف محافظة «${deleteTarget.nameAr}» بنجاح`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف المحافظة');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">إدارة المحافظات وأسعار التوصيل</h1>
          <p className="text-xs text-flow-muted mt-1">
            تتم الإضافة والتعديل عبر نافذة منبثقة سريعة وتُرتب أبجدياً في المتجر
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PageSizeSelector
            id="admin-gov-page-size"
            pageSize={pageSize}
            onChange={handlePageSizeChange}
            totalCount={totalCount}
            itemLabel="محافظة"
          />
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة محافظة</span>
          </button>
        </div>
      </div>

      <div className="bg-flow-card border border-flow-border rounded-xl overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="bg-flow-surface border-b border-flow-border text-xs text-flow-muted">
            <tr>
              <th className="py-3 px-4">المحافظة</th>
              <th className="py-3 px-4">سعر التوصيل</th>
              <th className="py-3 px-4">مدة التوصيل</th>
              <th className="py-3 px-4">الحالة</th>
              <th className="py-3 px-4 text-left">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-flow-border">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 px-4 text-center text-sm text-flow-muted">
                  جاري تحميل المحافظات...
                </td>
              </tr>
            ) : governorates.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 px-4 text-center text-sm text-flow-muted">
                  لا توجد محافظات مضافة بعد.
                </td>
              </tr>
            ) : (
              governorates.map((gov) => (
                <tr key={gov.id} className="hover:bg-flow-surface/40">
                  <td className="py-3 px-4 font-semibold text-flow-ink">{gov.nameAr}</td>
                  <td className="py-3 px-4 font-bold text-flow-accent tabular-nums">
                    {gov.deliveryPrice} ج.م
                  </td>
                  <td className="py-3 px-4 text-xs text-flow-muted">{gov.estimatedDays}</td>
                  <td className="py-3 px-4 text-xs">
                    {gov.isActive ? 'مفعّلة' : 'موقوفة'}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(gov)}
                        aria-label={`تعديل ${gov.nameAr}`}
                        className="p-2 text-flow-ink hover:text-flow-accent cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(gov)}
                        aria-label={`حذف ${gov.nameAr}`}
                        className="p-2 text-flow-muted hover:text-flow-danger cursor-pointer"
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
          displayedCount={governorates.length}
          totalCount={totalCount}
          hasMore={hasMore}
          itemLabel="محافظة"
          onPrev={() => setPageIndex((p) => Math.max(0, p - 1))}
          onNext={() => setPageIndex((p) => p + 1)}
        />
      )}

      {/* Add / Edit Modal */}
      <ModalShell
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="p-6 space-y-4">
          <div className="pb-3 border-b border-flow-border">
            <h2 className="text-lg font-bold text-flow-ink">
              {editingGov ? 'تعديل بيانات المحافظة' : 'إضافة محافظة جديدة'}
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-flow-ink mb-1">
                اسم المحافظة <span className="text-flow-danger">*</span>
              </label>
              <input
                type="text"
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                maxLength={100}
                className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-flow-ink mb-1">
                سعر التوصيل (ج.م) <span className="text-flow-danger">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={deliveryPrice}
                onChange={(e) => setDeliveryPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-flow-ink mb-1">
                مدة التوصيل التقديرية <span className="text-flow-danger">*</span>
              </label>
              <input
                type="text"
                required
                value={estimatedDays}
                onChange={(e) => setEstimatedDays(e.target.value)}
                maxLength={80}
                className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-flow-accent w-4 h-4"
              />
              <span>متاح الشحن لهذه المحافظة</span>
            </label>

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
                  nameAr.trim().length === 0 ||
                  deliveryPrice === '' ||
                  Number.isNaN(Number(deliveryPrice)) ||
                  Number(deliveryPrice) < 0 ||
                  estimatedDays.trim().length === 0 ||
                  (Boolean(editingGov) &&
                    nameAr === editingGov!.nameAr &&
                    deliveryPrice === String(editingGov!.deliveryPrice) &&
                    estimatedDays === editingGov!.estimatedDays &&
                    isActive === Boolean(editingGov!.isActive))
                }
                className="px-5 py-2 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            </div>
          </form>
        </div>
      </ModalShell>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف المحافظة"
        itemName={deleteTarget?.nameAr || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
