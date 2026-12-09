'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  itemName: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  isOpen,
  title,
  itemName,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  return (
    <ModalShell isOpen={isOpen} onClose={loading ? () => {} : onCancel} maxWidthClass="max-w-md">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-flow-danger flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-flow-ink">{title}</h3>
            <p className="text-xs text-flow-muted mt-0.5">لا يمكن التراجع عن هذا الإجراء</p>
          </div>
        </div>

        <p className="text-sm text-flow-ink/80 leading-relaxed mb-6">
          هل أنت متأكد من حذف <span className="font-semibold text-flow-ink">«{itemName}»</span> نهائياً؟
        </p>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-flow-ink bg-flow-surface rounded-lg hover:bg-flow-border/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-white bg-flow-danger rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'جاري الحذف...' : 'تأكيد الحذف'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
