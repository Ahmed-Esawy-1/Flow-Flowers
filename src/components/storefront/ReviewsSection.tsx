'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { createReviewInFirestore } from '../../services/firestoreService';
import { sanitizeMultiline } from '../../utils/sanitizer';

export function ReviewsSection() {
  const { reviews, refreshCatalog } = useStore();
  const { firebaseUser, profile, resendVerificationEmail } = useAuth();

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Toggle between viewing reviews swiper or write-review panel
  const [viewMode, setViewMode] = useState<'reviews' | 'write'>('reviews');

  // Swiper State
  const [activeIndex, setActiveIndex] = useState(0);
  const [cardsPerView, setCardsPerView] = useState(3);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartX = useRef<number | null>(null);

  useEffect(() => {
    const updatePerView = () => {
      if (window.innerWidth < 640) setCardsPerView(1);
      else if (window.innerWidth < 1024) setCardsPerView(2);
      else setCardsPerView(3);
    };
    updatePerView();
    window.addEventListener('resize', updatePerView);
    return () => window.removeEventListener('resize', updatePerView);
  }, []);

  const maxIndex = Math.max(0, reviews.length - cardsPerView);
  const safeActiveIndex = Math.min(activeIndex, maxIndex);
  const canGoPrev = safeActiveIndex > 0;
  const canGoNext = safeActiveIndex < maxIndex;
  const canSwipe = maxIndex > 0;

  const goTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(nextIdx, maxIndex));
    if (clamped === safeActiveIndex) return;
    setActiveIndex(clamped);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canSwipe) return;
    pointerStartX.current = e.clientX;
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!canSwipe || !isDragging || pointerStartX.current === null) return;
    let diff = e.clientX - pointerStartX.current;
    if (!canGoNext && diff > 0) diff = 0;
    if (!canGoPrev && diff < 0) diff = 0;
    setDragOffsetPx(diff);
  };

  const handlePointerEnd = () => {
    if (!isDragging || pointerStartX.current === null) return;
    const diff = dragOffsetPx;
    pointerStartX.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
    if (canSwipe && Math.abs(diff) > 40) {
      if (diff > 0 && canGoNext) goTo(safeActiveIndex + 1);
      else if (diff < 0 && canGoPrev) goTo(safeActiveIndex - 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const cleanComment = sanitizeMultiline(comment, 800);
    if (cleanComment.length < 3) {
      setFeedback('يرجى كتابة تعليق لا يقل عن 3 أحرف');
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      await createReviewInFirestore({
        id: `rev_${Date.now()}_${firebaseUser.uid.slice(0, 6)}`,
        userId: firebaseUser.uid,
        userName: profile?.displayName || firebaseUser.displayName || 'عميل Flow',
        userPhoto: profile?.photoURL || '',
        rating,
        comment: cleanComment,
        isApproved: true,
      });
      setComment('');
      setRating(5);
      setFeedback('تم نشر تقييمك بنجاح، شكراً لمشاركتنا تجربتك.');
      await refreshCatalog();
    } catch {
      setFeedback('تعذر إرسال التقييم حالياً، تأكد من تفعيل بريدك الإلكتروني.');
    } finally {
      setSubmitting(false);
    }
  };

  const translatePercent = safeActiveIndex * (100 / cardsPerView);

  return (
    <section id="reviews-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-xs font-medium text-flow-gold mb-1.5">تجارب عرائس وعملاء Flow</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-flow-ink">آراء عملائنا</h2>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
          {/* Toggle Buttons: View Reviews vs Write Comment */}
          <div className="inline-flex items-center gap-2 bg-flow-surface p-1 rounded-xl border border-flow-border">
            <button
              type="button"
              onClick={() => setViewMode('reviews')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                viewMode === 'reviews'
                  ? 'bg-flow-accent text-white'
                  : 'text-flow-ink hover:bg-flow-card'
              }`}
            >
              عرض الآراء ({reviews.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('write')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                viewMode === 'write'
                  ? 'bg-flow-accent text-white'
                  : 'text-flow-ink hover:bg-flow-card'
              }`}
            >
              كتابة تعليق
            </button>
          </div>

          {viewMode === 'reviews' && reviews.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (canGoPrev) goTo(safeActiveIndex - 1);
                }}
                disabled={!canGoPrev}
                aria-disabled={!canGoPrev}
                aria-label="الرأي السابق"
                className="w-10 h-10 rounded-lg border border-flow-border bg-flow-card text-flow-ink hover:border-flow-accent disabled:opacity-35 disabled:bg-flow-surface disabled:text-flow-muted disabled:hover:border-flow-border disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (canGoNext) goTo(safeActiveIndex + 1);
                }}
                disabled={!canGoNext}
                aria-disabled={!canGoNext}
                aria-label="الرأي التالي"
                className="w-10 h-10 rounded-lg border border-flow-border bg-flow-card text-flow-ink hover:border-flow-accent disabled:opacity-35 disabled:bg-flow-surface disabled:text-flow-muted disabled:hover:border-flow-border disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {viewMode === 'reviews' ? (
        reviews.length === 0 ? (
          <div className="bg-flow-card border border-flow-border rounded-xl p-10 text-center">
            <p className="text-sm font-semibold text-flow-muted">
              لا توجد آراء مضافة بعد — كن أول من يشاركنا تجربته
            </p>
          </div>
        ) : (
          /* Reviews Swiper (Zero Scrollbar, Swipe/Drag enabled) */
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onPointerLeave={handlePointerEnd}
            className={`overflow-hidden select-none touch-pan-y ${
              canSwipe ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
          >
            <div
              className="flex items-stretch"
              style={{
                transform: `translateX(calc(${translatePercent}% + ${dragOffsetPx}px))`,
                transition: isDragging ? 'none' : 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="shrink-0 px-2.5 flex"
                  style={{ width: `${100 / cardsPerView}%` }}
                >
                  <article className="h-full bg-flow-card border border-flow-border rounded-xl p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div
                        className="flex items-center gap-1 text-flow-gold mb-3"
                        aria-label={`تقييم ${rev.rating} من 5`}
                      >
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < rev.rating ? 'fill-flow-gold text-flow-gold' : 'text-flow-border'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-flow-ink/85 leading-relaxed">«{rev.comment}»</p>
                    </div>
                    <div
                      dir="auto"
                      className="text-xs font-semibold text-flow-ink pt-3 border-t border-flow-border/70 text-start"
                    >
                      {rev.userName}
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        )
      ) : (
        /* Strictly Registered Users Only Review Form */
        <div className="bg-flow-surface border border-flow-border rounded-xl p-6 max-w-2xl">
          <h3 className="text-lg font-semibold text-flow-ink mb-2">أضف رأيك عن تجربتك مع Flow</h3>
          {!firebaseUser ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-flow-muted">
                لا يمكن إضافة تعليق أو تقييم إلا بعد تسجيل الدخول بحسابك.
              </p>
              <Link
                href="/login"
                className="px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover"
              >
                تسجيل الدخول لإضافة تقييم
              </Link>
            </div>
          ) : !firebaseUser.emailVerified ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-flow-muted">
                يرجى تأكيد بريدك الإلكتروني أولاً لتتمكن من نشر تقييمك.
              </p>
              <button
                type="button"
                onClick={() => resendVerificationEmail()}
                className="px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer"
              >
                إعادة إرسال رابط التأكيد
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-flow-ink">التقييم:</span>
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRating(starVal)}
                    aria-label={`${starVal} نجوم`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        starVal <= rating ? 'fill-flow-gold text-flow-gold' : 'text-flow-border'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold text-flow-ink mb-1">
                  تعليقك <span className="text-flow-danger">*</span>
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  maxLength={800}
                  required
                  placeholder="اكتب رأيك في جودة الورود وموعد التوصيل..."
                  className="w-full px-3.5 py-2.5 bg-flow-card border border-flow-border rounded-lg text-sm text-flow-ink focus:outline-none focus:border-flow-accent"
                />
              </div>
              {feedback && <p className="text-xs text-flow-accent font-medium">{feedback}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting || sanitizeMultiline(comment, 800).length < 3}
                  className="px-5 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? 'جاري النشر...' : 'نشر التقييم'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('reviews')}
                  className="px-4 py-2.5 bg-flow-card border border-flow-border text-flow-ink text-sm font-medium rounded-lg hover:bg-flow-canvas cursor-pointer"
                >
                  عرض الآراء
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
