"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

interface PageSizeSelectorProps {
  id: string;
  pageSize: number;
  onChange: (nextSize: number) => void;
  totalCount?: number | null;
  itemLabel?: string;
  options?: readonly number[];
}

export function PageSizeSelector({
  id,
  pageSize,
  onChange,
  totalCount,
  itemLabel = "عنصر",
  options = PAGE_SIZE_OPTIONS,
}: PageSizeSelectorProps) {
  return (
    <div className="flex items-center gap-2 bg-flow-card border border-flow-border rounded-xl px-3.5 py-2 text-xs">
      <label
        htmlFor={id}
        className="font-semibold text-flow-muted whitespace-nowrap"
      >
        عدد العرض:
      </label>
      <select
        id={id}
        value={pageSize}
        onChange={(e) => onChange(Number(e.target.value))}
        className="bg-flow-canvas border border-flow-border rounded-lg px-2.5 py-1 font-bold text-flow-ink tabular-nums focus:outline-none focus:border-flow-accent cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {typeof totalCount === "number" && (
        <span className="text-flow-muted tabular-nums whitespace-nowrap">
          ({totalCount.toLocaleString("en-US")} {itemLabel})
        </span>
      )}
    </div>
  );
}

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = "عنصر",
  onPageChange,
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const startIndex = (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="bg-flow-card border border-flow-border rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <span className="text-flow-muted tabular-nums">
        عرض {startIndex} – {endIndex} من إجمالي{" "}
        {totalItems.toLocaleString("en-US")} {itemLabel}
      </span>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>السابق</span>
          </button>

          <span className="px-3 py-1.5 font-bold text-flow-ink tabular-nums">
            {safePage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>التالي</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface CursorPaginationBarProps {
  pageIndex: number;
  pageSize: number;
  displayedCount: number;
  totalCount: number | null;
  hasMore: boolean;
  itemLabel?: string;
  onPrev: () => void;
  onNext: () => void;
}

export function CursorPaginationBar({
  pageIndex,
  pageSize,
  displayedCount,
  totalCount,
  hasMore,
  itemLabel = "عنصر",
  onPrev,
  onNext,
}: CursorPaginationBarProps) {
  if (displayedCount === 0) return null;

  const startIndex = pageIndex * pageSize + 1;
  const endIndex = startIndex + displayedCount - 1;

  return (
    <div className="bg-flow-card border border-flow-border rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <span className="text-flow-muted tabular-nums">
        {totalCount !== null
          ? `عرض ${startIndex} – ${endIndex} من إجمالي ${totalCount.toLocaleString("en-US")} ${itemLabel}`
          : `عرض ${startIndex} – ${endIndex}`}
      </span>

      {(pageIndex > 0 || hasMore) && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageIndex <= 0}
            onClick={onPrev}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>السابق</span>
          </button>

          <span className="px-3 py-1.5 font-bold text-flow-ink tabular-nums">
            صفحة {pageIndex + 1}
          </span>

          <button
            type="button"
            disabled={!hasMore}
            onClick={onNext}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>التالي</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
