'use client';

import React from 'react';

interface DualPriceRangeProps {
  minBound: number;
  maxBound: number;
  minValue: number;
  maxValue: number;
  onChange: (min: number, max: number) => void;
}

export function DualPriceRange({
  minBound,
  maxBound,
  minValue,
  maxValue,
  onChange,
}: DualPriceRangeProps) {
  const span = Math.max(1, maxBound - minBound);
  const minPercent = ((minValue - minBound) / span) * 100;
  const maxPercent = ((maxValue - minBound) / span) * 100;

  return (
    <div className="space-y-3" dir="rtl">
      {/* Lowest price on the RIGHT, Highest price on the LEFT */}
      <div className="flex items-center justify-between text-xs font-medium text-flow-ink tabular-nums">
        <span>من {minValue.toLocaleString('en-US')} ج.م</span>
        <span>إلى {maxValue.toLocaleString('en-US')} ج.م</span>
      </div>

      <div className="relative h-6 flex items-center">
        {/* Track Background anchored RTL from right (min) to left (max) */}
        <div className="w-full h-1.5 bg-flow-border rounded-full relative">
          <div
            className="absolute h-1.5 bg-flow-accent rounded-full"
            style={{
              right: `${minPercent}%`,
              width: `${Math.max(0, maxPercent - minPercent)}%`,
            }}
          />
        </div>

        {/* Min Thumb (starts on the RIGHT in dir="rtl") */}
        <input
          type="range"
          min={minBound}
          max={maxBound}
          step={50}
          value={minValue}
          aria-label="الحد الأدنى للسعر"
          onChange={(e) => {
            const val = Math.min(Number(e.target.value), maxValue - 50);
            onChange(val, maxValue);
          }}
          className="flow-range-thumb absolute inset-0 w-full h-6"
        />

        {/* Max Thumb (starts on the LEFT in dir="rtl") */}
        <input
          type="range"
          min={minBound}
          max={maxBound}
          step={50}
          value={maxValue}
          aria-label="الحد الأقصى للسعر"
          onChange={(e) => {
            const val = Math.max(Number(e.target.value), minValue + 50);
            onChange(minValue, val);
          }}
          className="flow-range-thumb absolute inset-0 w-full h-6"
        />
      </div>
    </div>
  );
}
