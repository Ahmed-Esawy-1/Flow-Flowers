'use client';

import React, { useMemo, useState } from 'react';
import { Edit3, Palette, Plus, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { ModalShell } from '../../../../components/common/ModalShell';
import { PageSizeSelector, PaginationBar } from '../../../../components/common/PaginationControls';
import { useStore } from '../../../../context/StoreContext';
import {
  batchUpdateProductColors,
  deleteColorDoc,
  saveColor,
} from '../../../../services/firestoreService';
import { sanitizeText } from '../../../../utils/sanitizer';

interface ColorGroupItem {
  id: string | null;
  name: string;
  productIds: string[];
}

export default function ColorsAdminPage() {
  const { colors, products, refreshCatalog, notifySuccess, notifyError } = useStore();

  const colorGroups = useMemo<ColorGroupItem[]>(() => {
    const map = new Map<string, ColorGroupItem>();

    colors.forEach((c) => {
      const clean = c.name.trim();
      if (!clean) return;
      map.set(clean, { id: c.id, name: clean, productIds: [] });
    });

    products.forEach((p) => {
      (p.colors || []).forEach((col) => {
        const clean = col.trim();
        if (!clean) return;
        const existing = map.get(clean);
        if (existing) {
          if (!existing.productIds.includes(p.id)) {
            existing.productIds.push(p.id);
          }
        } else {
          map.set(clean, { id: null, name: clean, productIds: [p.id] });
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [colors, products]);

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(colorGroups.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedColors = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return colorGroups.slice(start, start + pageSize);
  }, [colorGroups, safePage, pageSize]);

  // Modal state for adding or editing a color
  const [modalOpen, setModalOpen] = useState(false);
  const [editingColor, setEditingColor] = useState<ColorGroupItem | null>(null);
  const [colorNameInput, setColorNameInput] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [initialProductIds, setInitialProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<ColorGroupItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openAddModal = () => {
    setEditingColor(null);
    setColorNameInput('');
    setSelectedProductIds([]);
    setInitialProductIds([]);
    setFeedback(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ColorGroupItem) => {
    setEditingColor(item);
    setColorNameInput(item.name);
    setSelectedProductIds(item.productIds);
    setInitialProductIds(item.productIds);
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

    const duplicate = colorGroups.find(
      (g) =>
        g.name.toLowerCase() === cleanNewName.toLowerCase() &&
        (!editingColor || g.name !== editingColor.name)
    );
    if (duplicate) {
      setFeedback('هذا اللون موجود بالفعل');
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const colorDocId = editingColor?.id || `col_${Date.now()}`;
      const isNewColorDoc = !editingColor?.id;
      await saveColor({ id: colorDocId, name: cleanNewName }, isNewColorDoc);

      const updates: Array<{ productId: string; colors: string[] }> = [];

      for (const prod of products) {
        const currentColors = [...(prod.colors || [])];
        const shouldHaveColor = selectedProductIds.includes(prod.id);

        let nextColors = [...currentColors];
        if (editingColor) {
          nextColors = nextColors.filter((c) => c !== editingColor.name);
        }

        if (shouldHaveColor && !nextColors.includes(cleanNewName)) {
          nextColors.push(cleanNewName);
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
      }

      await refreshCatalog();
      setModalOpen(false);
      notifySuccess(
        editingColor
          ? `تم تحديث اللون «${cleanNewName}» بنجاح`
          : `تمت إضافة اللون «${cleanNewName}» بنجاح`
      );
    } catch {
      setFeedback('تعذر حفظ اللون. تأكد من صلاحيات الإدارة وتحديث قواعد Firestore.');
      notifyError('تعذر حفظ تعديلات الألوان');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.id) {
        await deleteColorDoc(deleteTarget.id);
      }

      const updates: Array<{ productId: string; colors: string[] }> = [];
      for (const prod of products) {
        if (!prod.colors.includes(deleteTarget.name)) continue;
        const remaining = prod.colors.filter((c) => c !== deleteTarget.name);
        updates.push({ productId: prod.id, colors: remaining });
      }

      if (updates.length > 0) {
        for (let i = 0; i < updates.length; i += 400) {
          await batchUpdateProductColors(updates.slice(i, i + 400));
        }
      }

      await refreshCatalog();
      notifySuccess(`تم حذف اللون «${deleteTarget.name}» بنجاح`);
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
            الألوان المضافة هنا تظهر تلقائياً عند إضافة أو تعديل أي منتج في المتجر.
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
            <span>إضافة لون جديد</span>
          </button>
        </div>
      </div>

      {/* Colors List Grid */}
      {colorGroups.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-10 text-center text-sm text-flow-muted">
          لا توجد ألوان مضافة بعد — اضغط «إضافة لون جديد» ليظهر في صفحة المنتجات.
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
                    <h2 dir="auto" className="text-base font-bold text-flow-ink truncate text-start">
                      {group.name}
                    </h2>
                    <p className="text-xs text-flow-muted tabular-nums">
                      مستخدم في {group.productIds.length} منتج
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(group)}
                    aria-label={`تعديل لون ${group.name}`}
                    className="p-2 text-flow-ink hover:text-flow-accent cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(group)}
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
              {editingColor ? `تعديل اللون «${editingColor.name}»` : 'إضافة لون جديد'}
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              اسم اللون <span className="text-flow-danger">*</span>
            </label>
            <input
              type="text"
              required
              dir="auto"
              value={colorNameInput}
              onChange={(e) => setColorNameInput(e.target.value)}
              maxLength={50}
              placeholder="مثال: بنفسجي لافندر، مشمشي فاتح..."
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start focus:outline-none focus:border-flow-accent"
            />
          </div>

          {products.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-flow-ink">
                  ربط بمنتجات حالية (اختياري — {selectedProductIds.length})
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
                        <span dir="auto" className="text-sm text-flow-ink truncate text-start">
                          {prod.title}
                        </span>
                      </div>
                      <span className="text-xs text-flow-muted truncate shrink-0">
                        {prod.colors.join('، ')}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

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
                sanitizeText(colorNameInput, 50).length < 2 ||
                (Boolean(editingColor) &&
                  sanitizeText(colorNameInput, 50) === editingColor!.name &&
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
        title="حذف اللون"
        itemName={deleteTarget?.name || ''}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
