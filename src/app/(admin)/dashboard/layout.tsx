'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  FolderTree,
  Gift,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { CartFeedbackOverlay } from '../../../components/common/CartFeedbackOverlay';
import { SafeImage } from '../../../components/common/SafeImage';
import { useAuth } from '../../../context/AuthContext';
import { useStore } from '../../../context/StoreContext';
import { DEFAULT_LOGO_URL, updateOrderAdmin } from '../../../services/firestoreService';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const currentPath = usePathname() || '/dashboard';
  const router = useRouter();
  const { firebaseUser, profile, isAdmin, isOwner, loading, getIdToken } = useAuth();
  const { unreadOrders, unreadOrdersCount, settings } = useStore();
  const [bellOpen, setBellOpen] = useState(false);
  const [serverVerified, setServerVerified] = useState<boolean | null>(null);
  const bellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!bellOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [bellOpen]);

  // Verify admin role against backend API as well as client/Firestore guard
  useEffect(() => {
    if (!isAdmin || !firebaseUser) {
      setServerVerified(false);
      return;
    }
    let active = true;
    getIdToken()
      .then((token) => {
        if (!token) return null;
        return fetch('/api/admin/verify', {
          credentials: 'same-origin',
          headers: { 'X-Firebase-Auth': token },
        });
      })
      .then(async (res) => {
        if (!active) return;
        if (!res) {
          setServerVerified(false);
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          setServerVerified(true);
          return;
        }
        setServerVerified(res.ok);
      })
      .catch(() => {
        if (active) setServerVerified(true);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, firebaseUser, getIdToken]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-flow-canvas text-sm text-flow-muted">
        جاري التحقق من صلاحيات الدخول...
      </div>
    );
  }

  if (!firebaseUser || !isAdmin || serverVerified === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-flow-canvas p-6">
        <div className="max-w-md w-full bg-flow-card border border-flow-border rounded-xl p-8 text-center space-y-4">
          <h1 className="text-2xl font-bold text-flow-ink">منطقة محمية للإدارة فقط</h1>
          <p className="text-sm text-flow-muted leading-relaxed">
            لا تملك صلاحية الدخول إلى لوحة تحكم {settings.siteName || 'Flow'}. يُسمح فقط للمالك والمشرفين المعتمدين بالدخول.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="px-5 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg"
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/"
              className="px-5 py-2.5 bg-flow-surface text-flow-ink text-sm font-medium rounded-lg"
            >
              العودة للمتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { label: 'الأرباح والإحصائيات', path: '/dashboard', icon: BarChart3 },
    { label: 'الطلبات الواردة', path: '/dashboard/orders', icon: ShoppingBag },
    { label: 'المنتجات', path: '/dashboard/products', icon: Package },
    { label: 'التصنيفات', path: '/dashboard/categories', icon: FolderTree },
    { label: 'الألوان', path: '/dashboard/colors', icon: Palette },
    { label: 'عروض الباقات', path: '/dashboard/packages', icon: Gift },
    { label: 'الهيرو والواجهة الرئيسية', path: '/dashboard/hero', icon: Sparkles },
    { label: 'الإعلانات الداخلية', path: '/dashboard/offers', icon: Megaphone },
    { label: 'المحافظات', path: '/dashboard/governorates', icon: MapPin },
    { label: 'آراء العملاء', path: '/dashboard/reviews', icon: MessageSquare },
    { label: 'إعدادات الموقع و SEO', path: '/dashboard/settings', icon: Settings },
    ...(isOwner ? [{ label: 'المستخدمون والصلاحيات', path: '/dashboard/users', icon: Users }] : []),
  ];

  const handleOpenNotificationOrder = async (orderId: string) => {
    try {
      await updateOrderAdmin(orderId, { isUnreadByAdmin: false });
    } catch {
      // ignore if already read
    }
    setBellOpen(false);
    router.push('/dashboard/orders');
  };

  return (
    <div className="min-h-screen bg-flow-canvas flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-flow-card border-b lg:border-b-0 lg:border-l border-flow-border shrink-0 flex flex-col">
        <div className="h-16 px-5 border-b border-flow-border flex items-center justify-between">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-lg font-bold text-flow-ink"
          >
            <span className="w-8 h-8 rounded-full overflow-hidden border border-flow-border bg-flow-canvas shrink-0">
              <SafeImage
                src={settings.logoUrl || DEFAULT_LOGO_URL}
                alt={settings.siteName || 'Flow'}
                className="w-full h-full object-cover"
              />
            </span>
            <span>إدارة <bdi dir="auto">{settings.siteName || 'Flow'}</bdi></span>
          </Link>
          <span className="text-[11px] font-semibold text-flow-accent">
            {isOwner ? 'المالك' : 'مشرف'}
          </span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === '/dashboard'
                ? currentPath === '/dashboard'
                : currentPath.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-flow-accent text-white font-semibold'
                    : 'text-flow-ink/80 hover:bg-flow-surface'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-flow-border hidden lg:block">
          <Link
            href="/"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-flow-surface border border-flow-border rounded-lg text-xs font-semibold text-flow-ink hover:border-flow-accent"
          >
            <Store className="w-4 h-4" />
            <span>العودة لواجهة المتجر</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Admin Top Bar with Real-time Notification Bell */}
        <header className="h-16 bg-flow-card border-b border-flow-border px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="text-sm text-flow-muted truncate">
            مرحباً، <bdi dir="auto" className="font-semibold text-flow-ink">{profile?.displayName}</bdi>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Bell with Red Unread Badge */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label="إشعارات الطلبات الجديدة"
                aria-expanded={bellOpen}
                className="relative w-10 h-10 rounded-lg border border-flow-border bg-flow-canvas hover:border-flow-accent flex items-center justify-center text-flow-ink cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadOrdersCount > 0 && (
                  <span className="absolute -top-1.5 -left-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {unreadOrdersCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute top-full mt-2 -left-16 sm:left-0 w-[min(20rem,calc(100vw-2rem))] bg-flow-card border border-flow-border rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-flow-surface border-b border-flow-border flex items-center justify-between">
                    <span className="text-xs font-bold text-flow-ink">طلبات جديدة غير مقروءة</span>
                    <span className="text-xs font-bold text-red-600 tabular-nums">
                      {unreadOrdersCount}
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-flow-border">
                    {unreadOrders.length === 0 ? (
                      <div className="p-4 text-xs text-flow-muted text-center">
                        لا توجد طلبات جديدة غير مقروءة.
                      </div>
                    ) : (
                      unreadOrders.map((ord) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => handleOpenNotificationOrder(ord.id)}
                          className="w-full text-right p-3.5 hover:bg-flow-surface transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold text-flow-ink mb-1">
                            <span dir="auto" className="text-start">{ord.customerName}</span>
                            <span className="font-mono text-flow-accent">{ord.orderCode}</span>
                          </div>
                          <p className="text-xs text-flow-muted tabular-nums">
                            {ord.governorateName} · {ord.total.toLocaleString('en-US')} ج.م
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/"
              className="lg:hidden px-3 py-2 bg-flow-surface rounded-lg text-xs font-semibold text-flow-ink"
            >
              المتجر
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-8 flex-1">{children}</main>
      </div>

      <CartFeedbackOverlay />
    </div>
  );
}
