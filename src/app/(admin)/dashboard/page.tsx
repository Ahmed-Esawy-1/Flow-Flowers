'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { fetchAllOrdersForAdmin } from '../../../services/firestoreService';
import type { Order } from '../../../types';

function extractOrderDate(order: Order): Date {
  const raw = order.createdAt as { toDate?: () => Date; seconds?: number } | string | undefined;
  if (raw && typeof raw === 'object') {
    if (typeof raw.toDate === 'function') return raw.toDate();
    if (typeof raw.seconds === 'number') return new Date(raw.seconds * 1000);
  }
  if (typeof raw === 'string') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export default function AnalyticsPage() {
  const { products } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [profitScope, setProfitScope] = useState<'delivered' | 'all_active'>('delivered');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    fetchAllOrdersForAdmin()
      .then((list) => setOrders(list))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (profitScope === 'delivered') {
        if (ord.status !== 'delivered') return false;
      } else {
        if (ord.status === 'cancelled') return false;
      }

      const d = extractOrderDate(ord);
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        if (d < s) return false;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        if (d > e) return false;
      }
      return true;
    });
  }, [orders, profitScope, startDate, endDate]);

  const totalRevenue = filteredOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const totalOrdersCount = filteredOrders.length;
  const averageOrderValue = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;

  // Top Selling Products computed from filtered orders (falling back to catalog salesCount when no orders yet)
  const topProductsChart = useMemo(() => {
    const map = new Map<string, { title: string; qty: number; revenue: number }>();
    filteredOrders.forEach((ord) => {
      ord.items.forEach((item) => {
        const curr = map.get(item.productId) || { title: item.title, qty: 0, revenue: 0 };
        curr.qty += item.quantity;
        curr.revenue += item.price * item.quantity;
        map.set(item.productId, curr);
      });
    });

    if (map.size > 0) {
      return Array.from(map.values())
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 6);
    }

    return [...products]
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 6)
      .map((p) => ({
        title: p.title,
        qty: p.salesCount || 0,
        revenue: (p.salesCount || 0) * (p.discountPrice || p.price),
      }));
  }, [filteredOrders, products]);

  // Governorate distribution
  const govBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filteredOrders.forEach((ord) => {
      map.set(ord.governorateName, (map.get(ord.governorateName) || 0) + ord.total);
    });
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [filteredOrders]);

  const maxQty = Math.max(1, ...topProductsChart.map((x) => x.qty));
  const maxGov = Math.max(1, ...govBreakdown.map((x) => x.total));

  return (
    <div className="space-y-8">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">الأرباح وإحصائيات المتجر</h1>
          <p className="text-xs text-flow-muted mt-1">
            {profitScope === 'delivered'
              ? 'يتم احتساب الأرباح والمبيعات من الطلبات التي تم تسليمها فقط (الوضع الافتراضي)'
              : 'يتم احتساب الأرباح والمبيعات من جميع الطلبات الواردة باستثناء الملغية'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Revenue Scope Toggle: Delivered only (default) vs All non-cancelled */}
          <div className="inline-flex items-center gap-1 bg-flow-card border border-flow-border rounded-lg p-1 text-xs">
            <button
              type="button"
              onClick={() => setProfitScope('delivered')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                profitScope === 'delivered'
                  ? 'bg-flow-accent text-white'
                  : 'text-flow-muted hover:text-flow-ink'
              }`}
            >
              تم توصيله فقط
            </button>
            <button
              type="button"
              onClick={() => setProfitScope('all_active')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                profitScope === 'all_active'
                  ? 'bg-flow-accent text-white'
                  : 'text-flow-muted hover:text-flow-ink'
              }`}
            >
              جميع الواردات (بدون الملغي)
            </button>
          </div>

          {/* Date Range Filter */}
          <div className="flex flex-wrap items-center gap-2 bg-flow-card border border-flow-border rounded-lg p-2">
            <label className="text-xs text-flow-muted px-1">من:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs px-2 py-1 bg-flow-canvas border border-flow-border rounded"
            />
            <label className="text-xs text-flow-muted px-1">إلى:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs px-2 py-1 bg-flow-canvas border border-flow-border rounded"
            />
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-xs text-flow-accent px-2 hover:underline cursor-pointer"
              >
                الكل
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-flow-card border border-flow-border rounded-xl p-5">
          <p className="text-xs text-flow-muted mb-1">
            {profitScope === 'delivered' ? 'إجمالي الأرباح (المسلّمة)' : 'إجمالي الأرباح (بدون الملغي)'}
          </p>
          <p className="text-2xl font-bold text-flow-accent tabular-nums">
            {totalRevenue.toLocaleString('en-US')} ج.م
          </p>
        </div>
        <div className="bg-flow-card border border-flow-border rounded-xl p-5">
          <p className="text-xs text-flow-muted mb-1">عدد الطلبات في الفترة</p>
          <p className="text-2xl font-bold text-flow-ink tabular-nums">{totalOrdersCount}</p>
        </div>
        <div className="bg-flow-card border border-flow-border rounded-xl p-5">
          <p className="text-xs text-flow-muted mb-1">متوسط قيمة الطلب</p>
          <p className="text-2xl font-bold text-flow-ink tabular-nums">
            {averageOrderValue.toLocaleString('en-US')} ج.م
          </p>
        </div>
        <div className="bg-flow-card border border-flow-border rounded-xl p-5">
          <p className="text-xs text-flow-muted mb-1">عدد المنتجات النشطة</p>
          <p className="text-2xl font-bold text-flow-ink tabular-nums">{products.length}</p>
        </div>
      </div>

      {/* Custom SVG Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-flow-card border border-flow-border rounded-xl p-6">
          <h2 className="text-base font-bold text-flow-ink mb-1">المنتجات الأكثر مبيعاً</h2>
          <p className="text-xs text-flow-muted mb-6">
            {filteredOrders.length > 0
              ? 'مبني على الطلبات المطابقة للفترة والفلتر المحدد'
              : 'مؤشر المبيعات المرجعي للكتالوج (بانتظار طلبات مطابقة)'}
          </p>

          {loading ? (
            <div className="h-48 flex items-center justify-center text-xs text-flow-muted">
              جاري تحميل الإحصائيات...
            </div>
          ) : (
            <div className="space-y-4">
              {topProductsChart.map((item) => {
                const pct = Math.round((item.qty / maxQty) * 100);
                return (
                  <div key={item.title} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <bdi dir="auto" className="font-medium text-flow-ink truncate max-w-[70%]">
                        {item.title}
                      </bdi>
                      <span className="font-bold text-flow-accent tabular-nums">
                        {item.qty} قطعة
                      </span>
                    </div>
                    <svg className="w-full h-3 overflow-visible" aria-hidden="true">
                      <rect x="0" y="0" width="100%" height="10" rx="5" fill="#F2EFE9" />
                      <rect x="0" y="0" width={`${pct}%`} height="10" rx="5" fill="#2F5241" />
                    </svg>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-flow-card border border-flow-border rounded-xl p-6">
          <h2 className="text-base font-bold text-flow-ink mb-1">أعلى المحافظات طلباً</h2>
          <p className="text-xs text-flow-muted mb-6">توزيع الإيرادات حسب المحافظة</p>

          {govBreakdown.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-flow-muted text-center">
              ستظهر بيانات المحافظات هنا بمجرد توفر طلبات مطابقة للفلتر.
            </div>
          ) : (
            <div className="space-y-4">
              {govBreakdown.map((g) => {
                const pct = Math.round((g.total / maxGov) * 100);
                return (
                  <div key={g.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-flow-ink">{g.name}</span>
                      <span className="text-flow-gold font-bold tabular-nums">
                        {g.total.toLocaleString('en-US')} ج.م
                      </span>
                    </div>
                    <svg className="w-full h-3" aria-hidden="true">
                      <rect x="0" y="0" width="100%" height="10" rx="5" fill="#F2EFE9" />
                      <rect x="0" y="0" width={`${pct}%`} height="10" rx="5" fill="#B8925A" />
                    </svg>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
