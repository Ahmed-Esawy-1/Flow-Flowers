'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_LOGO_URL } from '../../services/firestoreService';

export function Navbar() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { settings, cartCount, unreadOrdersCount } = useStore();
  const { firebaseUser, profile, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [profileMenuOpen]);

  const navItems = [
    { label: 'الرئيسية', path: '/' },
    { label: 'المتجر', path: '/shop' },
    { label: 'المحافظات', path: '/governorates' },
  ];

  const handleLink = (path: string) => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
    router.push(path);
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setMobileOpen(false);
    await logout();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-flow-canvas/95 backdrop-blur-md border-b border-flow-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Logo + Single-line Wordmark */}
        <Link
          href="/"
          onClick={() => {
            setMobileOpen(false);
            setProfileMenuOpen(false);
          }}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <span className="w-10 h-10 rounded-full overflow-hidden border border-flow-border bg-flow-card shrink-0 shadow-xs">
            <SafeImage
              src={settings.logoUrl || DEFAULT_LOGO_URL}
              alt={settings.siteName || 'Flow'}
              className="w-full h-full object-cover"
            />
          </span>
          <span
            dir="auto"
            className="text-2xl font-bold tracking-tight text-flow-ink text-start"
            style={{ fontFamily: 'var(--font-brand)' }}
          >
            {settings.siteName || 'Flow'}
          </span>
        </Link>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-flow-muted">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? pathname === '/'
                : pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={() => {
                  setMobileOpen(false);
                  setProfileMenuOpen(false);
                }}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-flow-accent font-semibold' : 'hover:text-flow-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Cart Icon + Profile Dropdown / Login */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            data-cart-target="true"
            onClick={() => handleLink('/cart')}
            aria-label="سلة التسوق"
            title="سلة التسوق"
            className="relative w-10 h-10 rounded-lg border border-flow-border bg-flow-card text-flow-ink hover:border-flow-accent transition-colors flex items-center justify-center cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" strokeWidth={1.7} />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -left-1.5 min-w-[20px] h-5 px-1 rounded-full bg-flow-accent text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          {firebaseUser ? (
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                aria-label="قائمة الملف الشخصي"
                className="inline-flex items-center gap-1.5 h-10 px-2.5 rounded-lg border border-flow-border bg-flow-card text-flow-ink hover:border-flow-accent transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full overflow-hidden bg-flow-surface border border-flow-border flex items-center justify-center shrink-0">
                  {profile?.photoURL ? (
                    <SafeImage
                      src={profile.photoURL}
                      alt={profile.displayName || 'حسابي'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-4 h-4 text-flow-accent" />
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-flow-muted transition-transform duration-150 ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute top-full mt-2 -left-12 md:left-0 w-[min(15rem,calc(100vw-2rem))] bg-flow-card border border-flow-border rounded-xl shadow-xl py-2 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-flow-border/70">
                    <p dir="auto" className="text-sm font-bold text-flow-ink truncate text-start">
                      {profile?.displayName || firebaseUser.displayName || 'حسابي'}
                    </p>
                    <p className="text-xs text-flow-muted truncate" dir="ltr">
                      {firebaseUser.email}
                    </p>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleLink('/profile')}
                      className="w-full px-4 py-2.5 text-right text-sm text-flow-ink hover:bg-flow-surface flex items-center gap-2.5 cursor-pointer"
                    >
                      <User className="w-4 h-4 text-flow-accent shrink-0" />
                      <span>الملف الشخصي</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleLink('/orders')}
                      className="w-full px-4 py-2.5 text-right text-sm text-flow-ink hover:bg-flow-surface flex items-center gap-2.5 cursor-pointer"
                    >
                      <Package className="w-4 h-4 text-flow-accent shrink-0" />
                      <span>الطلبات</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleLink('/dashboard')}
                        className="w-full px-4 py-2.5 text-right text-sm text-flow-ink hover:bg-flow-surface flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <LayoutDashboard className="w-4 h-4 text-flow-gold shrink-0" />
                          <span>لوحة التحكم</span>
                        </span>
                        {unreadOrdersCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 text-[11px] font-bold text-white bg-red-600 rounded-full flex items-center justify-center tabular-nums">
                            {unreadOrdersCount}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="border-t border-flow-border/70 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-right text-sm font-medium text-flow-danger hover:bg-red-50/70 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleLink('/login')}
              aria-label="تسجيل الدخول"
              className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 text-xs font-semibold text-white bg-flow-accent rounded-lg hover:bg-flow-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">تسجيل الدخول</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="القائمة"
            className="md:hidden w-10 h-10 rounded-lg border border-flow-border bg-flow-card flex items-center justify-center text-flow-ink cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer (Store Navigation Only — User Menu lives in Profile Icon) */}
      {mobileOpen && (
        <div className="md:hidden border-t border-flow-border bg-flow-canvas px-4 py-4 space-y-1.5">
          {navItems.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => handleLink(item.path)}
              className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-flow-ink hover:bg-flow-surface flex items-center justify-between cursor-pointer"
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
