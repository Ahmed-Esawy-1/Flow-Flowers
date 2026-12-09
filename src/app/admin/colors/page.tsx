'use client';

import React, { useMemo, useState } from 'react';
import { Edit3, Palette, Plus, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { ModalShell } from '../../../components/common/ModalShell';
import { PageSizeSelector, PaginationBar } from '../../../components/common/PaginationControls';
import { useStore } from '../../../context/StoreContext';
import { batchUpdateProductColors } from '../../../services/firestoreService';
import { sanitizeText } from '../../../utils/sanitizer';

export default function ColorsAdminPage() {
  const { products, refreshCatalog, notifySuccess, notifyError } = useStore();

  const colorGroups = useMemo(() => {
    const map = new Map<string, string[]>();
    products.forEach((p) => {
      (p.colors || []).forEach((col) => {
        const clean = col.trim();
        if (!clean) return;
        const list = map.get(clean) || [];
        list.push(p.id);
        map.set(clean, list);
      });
    });
    return Array.from(map.entries())
      .map(([name, productIds]) => ({ name, productIds }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [products]);

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(colorGroups.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedColors = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return colorGroups.slice(start, start + pageSize);
  }, [colorGroups, safePage, pageSize]);

  // Modal state for adding or editing a color across existing products
  const [modalOpen, setModalOpen] = useState(false);
  const [editingColorName, setEditingColorName] = useState<string | null>(null);
  const [colorNameInput, setColorNameInput] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [initialProductIds, setInitialProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openAddModal = () => {
    const initialIds = products[0] ? [products[0].id] : [];
    setEditingColorName(null);
    setColorNameInput('');
    setSelectedProductIds(initialIds);
    setInitialProductIds(initialIds);
    setFeedback(null);
    setModalOpen(true);
  };

  const openEditModal = (colorName: string, productIds: string[]) => {
    setEditingColorName(colorName);
    setColorNameInput(colorName);
    setSelectedProductIds(productIds);
    setInitialProductIds(productIds);
    setFeedback(null);
    setModalOpen(true);
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleSaveColor = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNewName = sanitizeText(colorNameInput, 50);
    if (cleanNewName.length < 2) {
      setFeedback('يرجى إدخال اسم لون لا يقل عن حرفين');
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const updates: Array<{ productId: string; colors: string[] }> = [];

      for (const prod of products) {
        const currentColors = [...(prod.colors || [])];
        const hadOldColor = editingColorName ? currentColors.includes(editingColorName) : false;
        const shouldHaveColor = selectedProductIds.includes(prod.id);

        let nextColors = [...currentColors];
        if (editingColorName) {
          nextColors = nextColors.filter((c) => c !== editingColorName);
        }

        if (shouldHaveColor && !nextColors.includes(cleanNewName)) {
          nextColors.push(cleanNewName);
        }

        if (nextColors.length === 0) {
          nextColors = [hadOldColor ? cleanNewName : 'أبيض عاجي'];
        }

        const changed =
          nextColors.length !== currentColors.length ||
          nextColors.some((c, i) => c !== currentColors[i]);

        if (changed) {
          updates.push({ productId: prod.id, colors: nextColors });
        }
      }

      if (updates.length > 0) {
        for (let i = 0; i < updates.length; i += 400) {
          await batchUpdateProductColors(updates.slice(i, i + 400));
        }
        await refreshCatalog();
      }
      setModalOpen(false);
      notifySuccess(
        editingColorName
          ? `تم تحديث اللون «${cleanNewName}» بنجاح`
          : `تمت إضافة اللون «${cleanNewName}» للمنتجات بنجاح`
      );
    } catch {
      setFeedback('تعذر حفظ تعديلات الألوان. تأكد من الصلاحيات.');
      notifyError('تعذر حفظ تعديلات الألوان');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const updates: Array<{ productId: string; colors: string[] }> = [];
      for (const prod of products) {
        if (!prod.colors.includes(deleteTarget)) continue;
        const remaining = prod.colors.filter((c) => c !== deleteTarget);
        const safeRemaining =
          remaining.length > 0
            ? remaining
            : [deleteTarget === 'أبيض عاجي' ? 'وردي ناعم' : 'أبيض عاجي'];
        updates.push({ productId: prod.id, colors: safeRemaining });
      }

      if (updates.length > 0) {
        for (let i = 0; i < updates.length; i += 400) {
          await batchUpdateProductColors(updates.slice(i, i + 400));
        }
        await refreshCatalog();
      }
      notifySuccess(`تم حذف اللون «${deleteTarget}» من المنتجات بنجاح`);
      setDeleteTarget(null);
    } catch {
      notifyError('تعذر حذف اللون');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">إدارة ألوان المنتجات</h1>
          <p className="text-xs text-flow-muted mt-1">
            أضف ألواناً جديدة للمنتجات الموجودة أو عدّل أسماء الألوان وتوزيعها أو احذفها.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PageSizeSelector
            id="colors-page-size"
            pageSize={pageSize}
            onChange={(nextSize) => {
              setPageSize(nextSize);
              setCurrentPage(1);
            }}
            totalCount={colorGroups.length}
            itemLabel="لون"
          />
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة لون لمنتجات</span>
          </button>
        </div>
      </div>

      {/* Colors List Grid */}
      {colorGroups.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-10 text-center text-sm text-flow-muted">
          لا توجد ألوان متاحة بعد — أضف منتجات أولاً للتحكم في ألوانها.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedColors.map((group) => (
              <div
                key={group.name}
                className="bg-flow-card border border-flow-border rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-flow-surface border border-flow-border flex items-center justify-center shrink-0">
                    <Palette className="w-5 h-5 text-flow-accent" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-flow-ink truncate">{group.name}</h2>
                    <p className="text-xs text-flow-muted tabular-nums">
                      مستخدم في {group.productIds.length} منتج
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(group.name, group.productIds)}
                    aria-label={`تعديل لون ${group.name}`}
                    className="p-2 text-flow-ink hover:text-flow-accent cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(group.name)}
                    aria-label={`حذف لون ${group.name}`}
                    className="p-2 text-flow-muted hover:text-flow-danger cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={colorGroups.length}
            pageSize={pageSize}
            itemLabel="لون"
            onPageChange={setCurrentPage}
          />
        </>
      )}

      {/* Add / Edit Color Modal */}
      <ModalShell
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveColor} className="p-6 space-y-5">
          <div className="pb-3 border-b border-flow-border">
            <h2 className="text-lg font-bold text-flow-ink">
              {editingColorName ? `تعديل اللون «${editingColorName}»` : 'إضافة لون لمنتجات موجودة'}
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              اسم اللون <span className="text-flow-danger">*</span>
            </label>
            <input
              type="text"
              required
              value={colorNameInput}
              onChange={(e) => setColorNameInput(e.target.value)}
              maxLength={50}
              placeholder="مثال: بنفسجي لافندر، مشمشي فاتح..."
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm focus:outline-none focus:border-flow-accent"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-flow-ink">
                اختر المنتجات التي يتوفر بها هذا اللون ({selectedProductIds.length})
              </label>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedProductIds(products.map((p) => p.id))}
                  className="text-flow-accent hover:underline cursor-pointer"
                >
                  تحديد الكل
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProductIds([])}
                  className="text-flow-muted hover:underline cursor-pointer"
                >
                  إلغاء الكل
                </button>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto border border-flow-border rounded-xl divide-y divide-flow-border/70 bg-flow-canvas/60">
              {products.map((prod) => {
                const checked = selectedProductIds.includes(prod.id);
                return (
                  <label
                    key={prod.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-flow-surface/70 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProductSelection(prod.id)}
                        className="w-4 h-4 accent-flow-accent shrink-0"
                      />
                      <span className="text-sm text-flow-ink truncate">{prod.title}</span>
                    </div>
                    <span className="text-xs text-flow-muted truncate shrink-0">
                      {prod.colors.join('، ')}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {feedback && <p className="text-xs text-flow-danger font-medium">{feedback}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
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
                products.length === 0 ||
                sanitizeText(colorNameInput, 50).length < 2 ||
                (!editingColorName && selectedProductIds.length === 0) ||
                (Boolean(editingColorName) &&
                  sanitizeText(colorNameInput, 50) === editingColorName &&
                  selectedProductIds.length === initialProductIds.length &&
                  selectedProductIds.every((id) => initialProductIds.includes(id)))
              }
              className="px-5 py-2 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ اللون'}
            </button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف اللون من المنتجات"
        itemName={deleteTarget || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
