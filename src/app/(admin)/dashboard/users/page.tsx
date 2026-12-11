'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { SafeImage } from '../../../../components/common/SafeImage';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../../../../context/StoreContext';
import {
  fetchAllUsersForOwner,
  fetchUsersCountForOwner,
  fetchUsersPageForOwner,
  updateUserRoleByOwner,
} from '../../../../services/firestoreService';
import type { UserProfile } from '../../../../types';
import { smartSearchScore } from '../../../../utils/smartSearch';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

function getRoleLabel(role: UserProfile['role']): string {
  if (role === 'owner') return 'مالك (Owner)';
  if (role === 'admin') return 'مشرف (Admin)';
  return 'مستخدم (User)';
}

export default function UsersRolesPage() {
  const { isOwner } = useAuth();
  const { notifySuccess, notifyError } = useStore();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [totalUsersCount, setTotalUsersCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const [pageSize, setPageSize] = useState<number>(10);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState<boolean>(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [searchPool, setSearchPool] = useState<UserProfile[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchPage, setSearchPage] = useState(1);

  const latestFetchIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setSearchPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!isOwner) return;
    fetchUsersCountForOwner()
      .then((count) => setTotalUsersCount(count))
      .catch(() => setTotalUsersCount(null));
  }, [isOwner]);

  const loadPagedUsers = useCallback(
    async (targetPageSize: number, targetIndex: number, targetCursor: QueryDocumentSnapshot<DocumentData> | null) => {
      if (!isOwner) {
        setLoading(false);
        return;
      }
      const fetchId = ++latestFetchIdRef.current;
      setLoading(true);
      try {
        const res = await fetchUsersPageForOwner(targetPageSize, targetCursor);
        if (fetchId !== latestFetchIdRef.current) return;
        setUsers(res.users);
        setHasMore(res.hasMore);
        setCursors((prev) => {
          const next = [...prev];
          next[targetIndex + 1] = res.lastDoc;
          return next;
        });
      } catch {
        if (fetchId === latestFetchIdRef.current) {
          notifyError('تعذر تحميل قائمة المستخدمين');
        }
      } finally {
        if (fetchId === latestFetchIdRef.current) {
          setLoading(false);
        }
      }
    },
    [isOwner, notifyError]
  );

  // Load paginated slice when not searching
  useEffect(() => {
    if (!isOwner) {
      setLoading(false);
      return;
    }
    if (debouncedSearch) return;
    const cursor = cursors[pageIndex] ?? null;
    loadPagedUsers(pageSize, pageIndex, cursor);
    // Intentionally track pageSize, pageIndex, debouncedSearch, isOwner
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, pageSize, pageIndex, debouncedSearch]);

  // Load bounded search pool only when user actively types a search query
  useEffect(() => {
    if (!isOwner || !debouncedSearch) return;
    if (searchPool !== null) return;

    let cancelled = false;
    setSearchLoading(true);
    fetchAllUsersForOwner(300)
      .then((list) => {
        if (!cancelled) setSearchPool(list);
      })
      .catch(() => {
        if (!cancelled) notifyError('تعذر البحث في المستخدمين');
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOwner, debouncedSearch, searchPool, notifyError]);

  const filteredSearchUsers = useMemo(() => {
    if (!debouncedSearch || !searchPool) return [];
    const qLower = debouncedSearch.toLowerCase();
    return searchPool
      .map((u) => {
        const roleLabel = getRoleLabel(u.role);
        const directMatch =
          u.displayName.toLowerCase().includes(qLower) ||
          u.email.toLowerCase().includes(qLower) ||
          (u.phone || '').toLowerCase().includes(qLower);
        const score = directMatch
          ? 120
          : smartSearchScore(debouncedSearch, [
              u.displayName,
              u.email,
              u.phone || '',
              roleLabel,
            ]);
        return score > 0 ? { user: u, score } : null;
      })
      .filter((item): item is { user: UserProfile; score: number } => item !== null)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.user);
  }, [debouncedSearch, searchPool]);

  const searchTotalPages = Math.max(1, Math.ceil(filteredSearchUsers.length / pageSize));
  const safeSearchPage = Math.min(searchPage, searchTotalPages);

  const displayedUsers = useMemo(() => {
    if (!debouncedSearch) return users;
    const start = (safeSearchPage - 1) * pageSize;
    return filteredSearchUsers.slice(start, start + pageSize);
  }, [debouncedSearch, users, filteredSearchUsers, safeSearchPage, pageSize]);

  if (!isOwner) {
    return (
      <div className="bg-flow-card border border-flow-border rounded-xl p-8 text-center">
        <ShieldAlert className="w-8 h-8 text-flow-danger mx-auto mb-2" />
        <h2 className="text-lg font-bold text-flow-ink">صلاحية المالك فقط</h2>
        <p className="text-sm text-flow-muted mt-1">
          ترقية المشرفين أو إرجاعهم كمستخدمين متاح فقط لحساب المالك الأساسي.
        </p>
      </div>
    );
  }

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(0);
    setCursors([null]);
    setSearchPage(1);
  };

  const handleRoleToggle = async (targetUser: UserProfile) => {
    if (targetUser.role === 'owner') return;
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setBusyUid(targetUser.uid);
    try {
      await updateUserRoleByOwner(targetUser.uid, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u))
      );
      setSearchPool((prev) =>
        prev ? prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u)) : prev
      );
      notifySuccess(
        nextRole === 'admin'
          ? `تمت ترقية «${targetUser.displayName}» إلى مشرف بنجاح`
          : `تمت إعادة «${targetUser.displayName}» إلى مستخدم عادي`
      );
    } catch {
      notifyError('تعذر تحديث صلاحية المستخدم');
    } finally {
      setBusyUid(null);
    }
  };

  const isBusyLoading = debouncedSearch ? searchLoading : loading;
  const startIndex =
    displayedUsers.length === 0
      ? 0
      : (debouncedSearch ? (safeSearchPage - 1) * pageSize : pageIndex * pageSize) + 1;
  const endIndex =
    displayedUsers.length === 0
      ? 0
      : startIndex + displayedUsers.length - 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-flow-ink">المستخدمون وإدارة الصلاحيات</h1>
          <p className="text-xs text-flow-muted mt-1">
            يستطيع المالك ترقية أي عضو إلى مشرف أو إعادته إلى مستخدم عادي
          </p>
        </div>

        {/* Page Size Selector */}
        <div className="flex items-center gap-2 bg-flow-card border border-flow-border rounded-xl px-3.5 py-2 text-xs">
          <label htmlFor="users-page-size" className="font-semibold text-flow-muted whitespace-nowrap">
            عدد العرض:
          </label>
          <select
            id="users-page-size"
            value={pageSize}
            onChange={(e) => handlePageSizeChange(Number(e.target.value))}
            className="bg-flow-canvas border border-flow-border rounded-lg px-2.5 py-1 font-bold text-flow-ink tabular-nums focus:outline-none focus:border-flow-accent cursor-pointer"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {totalUsersCount !== null && (
            <span className="text-flow-muted tabular-nums whitespace-nowrap">
              ({totalUsersCount} مستخدم)
            </span>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-flow-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          dir={search ? 'auto' : 'rtl'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالاسم، البريد الإلكتروني، أو رقم الهاتف..."
          className="w-full pr-10 pl-9 py-2 bg-flow-card border border-flow-border rounded-lg text-sm text-start focus:outline-none focus:border-flow-accent"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="مسح البحث"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-flow-muted hover:text-flow-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isBusyLoading ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-8 text-center text-sm text-flow-muted">
          جاري تحميل المستخدمين...
        </div>
      ) : displayedUsers.length === 0 ? (
        <div className="bg-flow-card border border-flow-border rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-flow-muted">
            {debouncedSearch
              ? `لا توجد نتائج مطابقة للبحث «${debouncedSearch}».`
              : 'لا يوجد مستخدمون مسجلون حالياً.'}
          </p>
          {debouncedSearch && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="px-4 py-2 bg-flow-surface border border-flow-border rounded-lg text-xs font-semibold text-flow-ink hover:border-flow-accent cursor-pointer"
            >
              مسح البحث
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="bg-flow-card border border-flow-border rounded-xl overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-flow-surface border-b border-flow-border text-xs text-flow-muted">
                <tr>
                  <th className="py-3 px-4">المستخدم</th>
                  <th className="py-3 px-4">البريد الإلكتروني</th>
                  <th className="py-3 px-4">الهاتف</th>
                  <th className="py-3 px-4">الدور</th>
                  <th className="py-3 px-4 text-left">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-flow-border">
                {displayedUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-flow-surface/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-flow-surface border border-flow-border flex items-center justify-center shrink-0">
                          {u.photoURL ? (
                            <SafeImage
                              src={u.photoURL}
                              alt={u.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-4 h-4 text-flow-muted" />
                          )}
                        </div>
                        <span dir="auto" className="font-semibold text-flow-ink whitespace-nowrap text-start">
                          {u.displayName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-flow-muted" dir="ltr">
                      <span className="inline-block text-left">{u.email}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-flow-muted tabular-nums" dir="ltr">
                      {u.phone || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-flow-accent whitespace-nowrap">
                      {getRoleLabel(u.role)}
                    </td>
                    <td className="py-3 px-4 text-left">
                      {u.role !== 'owner' ? (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => handleRoleToggle(u)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            u.role === 'admin'
                              ? 'bg-flow-surface border border-flow-border text-flow-ink hover:border-flow-danger'
                              : 'bg-flow-accent text-white hover:bg-flow-accent-hover'
                          }`}
                        >
                          {u.role === 'admin' ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>تخفيض إلى مستخدم</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>ترقية إلى مشرف</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-flow-muted">مالك المتجر</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="bg-flow-card border border-flow-border rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-flow-muted tabular-nums">
              {debouncedSearch
                ? `عرض ${startIndex} – ${endIndex} من نتائج البحث (${filteredSearchUsers.length})`
                : totalUsersCount !== null
                ? `عرض ${startIndex} – ${endIndex} من إجمالي ${totalUsersCount} مستخدم`
                : `عرض ${startIndex} – ${endIndex}`}
            </span>

            {debouncedSearch ? (
              searchTotalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeSearchPage <= 1}
                    onClick={() => setSearchPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>السابق</span>
                  </button>

                  <span className="px-3 py-1.5 font-bold text-flow-ink tabular-nums">
                    {safeSearchPage} / {searchTotalPages}
                  </span>

                  <button
                    type="button"
                    disabled={safeSearchPage >= searchTotalPages}
                    onClick={() => setSearchPage((p) => Math.min(searchTotalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            ) : (
              (pageIndex > 0 || hasMore) && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pageIndex <= 0}
                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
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
                    onClick={() => setPageIndex((p) => p + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-flow-ink font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}
