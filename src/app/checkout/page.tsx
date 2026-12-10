'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { createOrderInFirestore } from '../../services/firestoreService';
import { triggerNewOrderTelegramAlert } from '../../services/telegramService';
import { sanitizeMultiline, sanitizePhone, sanitizeText } from '../../utils/sanitizer';
import { encodeSecureId } from '../../utils/urlCodec';
import { buildWhatsAppLink, formatCartWhatsAppMessage } from '../../utils/whatsapp';

export default function CheckoutPage() {
  const { cart, cartSubtotal, governorates, settings, clearCart } = useStore();
  const { firebaseUser, profile } = useAuth();

  const sortedGovs = useMemo(
    () =>
      [...governorates]
        .filter((g) => g.isActive)
        .sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar')),
    [governorates]
  );

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [govId, setGovId] = useState(sortedGovs[0]?.id || '');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderCode: string;
    secureToken: string;
    total: number;
  } | null>(null);

  useEffect(() => {
    if (!govId && sortedGovs[0]?.id) {
      setGovId(sortedGovs[0].id);
    }
  }, [govId, sortedGovs]);

  // Auto-fill from user profile when signed in
  useEffect(() => {
    if (profile) {
      if (!customerName && profile.displayName) setCustomerName(profile.displayName);
      if (!phone && profile.phone) setPhone(profile.phone);
      if (!address && profile.defaultAddress) setAddress(profile.defaultAddress);
    }
  }, [profile]);

  // Scroll to top when order succeeds so confirmation is visible immediately
  useEffect(() => {
    if (confirmedOrder) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [confirmedOrder]);

  const selectedGov = sortedGovs.find((g) => g.id === govId) || sortedGovs[0];
  const deliveryFee = selectedGov ? selectedGov.deliveryPrice : 0;
  const total = cartSubtotal + deliveryFee;

  const cleanName = sanitizeText(customerName, 120);
  const cleanPhone = sanitizePhone(phone);
  const cleanAddress = sanitizeMultiline(address, 400);
  const cleanNotes = sanitizeMultiline(notes, 500);

  const isFormValid =
    cleanName.length >= 2 &&
    cleanPhone.length >= 8 &&
    Boolean(selectedGov) &&
    cleanAddress.length >= 4;

  const directWhatsappMessage = useMemo(
    () =>
      formatCartWhatsAppMessage({
        siteName: settings.siteName || 'Flow',
        customerName: cleanName,
        phone: cleanPhone,
        governorateName: selectedGov?.nameAr,
        deliveryFee,
        address: cleanAddress,
        notes: cleanNotes,
        items: cart,
        subtotal: cartSubtotal,
        total,
      }),
    [
      settings.siteName,
      cleanName,
      cleanPhone,
      selectedGov,
      deliveryFee,
      cleanAddress,
      cleanNotes,
      cart,
      cartSubtotal,
      total,
    ]
  );

  const directWhatsappUrl = useMemo(
    () => buildWhatsAppLink(settings.whatsappNumber, directWhatsappMessage),
    [settings.whatsappNumber, directWhatsappMessage]
  );

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isFormValid || !selectedGov) {
      setErrorMsg('يرجى إكمال جميع الحقول المطلوبة المميزة بعلامة (*)');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const orderCode = `FLW-${String(Date.now()).slice(-6)}`;

      await createOrderInFirestore({
        id: orderId,
        orderCode,
        userId: firebaseUser ? firebaseUser.uid : null,
        customerName: cleanName,
        phone: cleanPhone,
        governorateId: selectedGov.id,
        governorateName: selectedGov.nameAr,
        deliveryFee,
        address: cleanAddress,
        notes: cleanNotes,
        items: cart.map((item) => ({
          productId: item.id,
          title: item.title,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          isPackage: item.isPackage,
          selectedColor: item.selectedColor || '',
        })),
        subtotal: cartSubtotal,
        total,
        paymentMethod: 'cod',
        status: 'pending',
        isUnreadByAdmin: true,
      });

      void triggerNewOrderTelegramAlert({
        orderCode,
        customerName: cleanName,
        phone: cleanPhone,
        governorateName: selectedGov.nameAr,
        total,
        itemCount: cart.reduce((sum, item) => sum + item.quantity, 0),
        paymentMethod: 'cod',
      });

      clearCart();
      setConfirmedOrder({
        orderCode,
        secureToken: encodeSecureId(orderId),
        total,
      });
    } catch {
      setErrorMsg('حدث خطأ أثناء تسجيل الطلب، يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-flow-card border border-flow-border rounded-xl p-8 space-y-6 text-center">
          <div className="space-y-3">
            <CheckCircle2 className="w-12 h-12 text-flow-accent mx-auto" />
            <h1 className="text-2xl font-bold text-flow-ink">تم استلام طلبك بنجاح</h1>
            <p className="text-sm text-flow-muted">
              كود الطلب المرجعي:{' '}
              <span className="font-mono font-bold text-flow-ink">{confirmedOrder.orderCode}</span>
            </p>
            <p className="text-base font-semibold text-flow-accent tabular-nums">
              الإجمالي: {confirmedOrder.total.toLocaleString('en-US')} ج.م
            </p>
          </div>

          <p className="text-xs sm:text-sm text-flow-muted bg-flow-surface p-3.5 rounded-lg leading-relaxed">
            تم تسجيل طلبك في متجر {settings.siteName || 'Flow'} بنجاح، وسيتواصل معك فريقنا لتأكيد التوصيل.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {firebaseUser && (
              <Link
                href="/orders"
                className="px-5 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
              >
                متابعة طلباتي
              </Link>
            )}
            <Link
              href="/shop"
              className={`px-5 py-2.5 text-sm font-semibold rounded-lg ${
                firebaseUser
                  ? 'bg-flow-surface text-flow-ink hover:bg-flow-border/60'
                  : 'bg-flow-accent text-white hover:bg-flow-accent-hover'
              }`}
            >
              العودة للمتجر
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-flow-card border border-flow-border rounded-xl p-12 text-center space-y-4">
          <p className="text-lg font-semibold text-flow-ink">السلة فارغة حالياً</p>
          <p className="text-sm text-flow-muted">
            أضف بوكيهات للسلة أولاً لتتمكن من إتمام الطلب.
          </p>
          <Link
            href="/shop"
            className="inline-block px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover"
          >
            تصفح المتجر
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-flow-ink">إتمام الطلب</h1>
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-flow-accent hover:underline"
        >
          <span>العودة لتعديل السلة</span>
          <ArrowLeft className="w-4 h-4" />
        </Link>
      </div>

      {/* Guest Alert for Order Tracking */}
      {!firebaseUser && (
        <div className="mb-8 bg-flow-gold-soft border border-flow-gold/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-flow-gold shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-flow-ink">
                تنبيه مهم: أنشئ حساباً لتتمكن من تتبع حالة طلبك
              </p>
              <p className="text-xs text-flow-muted mt-0.5">
                في حال إتمام الطلب كزائر بدون حساب، لن تتمكن من متابعة مراحل تجهيز وشحن الطلب داخل الموقع.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover whitespace-nowrap shrink-0"
          >
            تسجيل الدخول / حساب جديد
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Checkout Delivery Form */}
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-7 bg-flow-card border border-flow-border rounded-xl p-6 sm:p-7 space-y-5"
        >
          <h2 className="text-xl font-bold text-flow-ink pb-3 border-b border-flow-border">
            بيانات التوصيل
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-flow-ink mb-1">
                الاسم بالكامل <span className="text-flow-danger">*</span>
              </label>
              <input
                type="text"
                required
                dir={customerName ? 'auto' : 'rtl'}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                maxLength={120}
                placeholder="مثال: أحمد"
                className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm text-start focus:outline-none focus:border-flow-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-flow-ink mb-1">
                رقم التليفون / الواتساب <span className="text-flow-danger">*</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={30}
                placeholder="01xxxxxxxxx"
                className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm focus:outline-none focus:border-flow-accent tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              المحافظة <span className="text-flow-danger">*</span>
            </label>
            <select
              required
              value={govId}
              onChange={(e) => setGovId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm focus:outline-none focus:border-flow-accent"
            >
              {sortedGovs.length === 0 ? (
                <option value="">لم يتم إتاحة التوصيل للمحافظات بعد</option>
              ) : (
                sortedGovs.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nameAr} — توصيل {g.deliveryPrice} ج.م
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Larger Address Field */}
          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">
              العنوان بالتفصيل <span className="text-flow-danger">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={400}
              placeholder="الحي، الشارع، رقم العمارة، الدور، علامة مميزة أو اسم قاعة الزفاف..."
              className="w-full px-4 py-3 bg-flow-canvas border border-flow-border rounded-lg text-sm leading-relaxed min-h-[115px] focus:outline-none focus:border-flow-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-flow-ink mb-1">ملاحظات إضافية (اختياري)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder="لون الشريط أو موعد الاستلام المفضل"
              className="w-full px-3.5 py-2.5 bg-flow-canvas border border-flow-border rounded-lg text-sm focus:outline-none focus:border-flow-accent"
            />
          </div>

          {!isFormValid && (
            <p className="text-xs text-flow-muted">
              يرجى إكمال جميع الحقول المطلوبة (<span className="text-flow-danger">*</span>) لتفعيل أزرار الطلب أو الإرسال عبر واتساب.
            </p>
          )}

          {errorMsg && <p className="text-xs text-flow-danger font-medium">{errorMsg}</p>}

          <div className="space-y-3 pt-1">
            <button
              type="submit"
              disabled={!isFormValid || submitting}
              className={`w-full py-3 rounded-lg text-sm font-semibold transition-colors ${
                !isFormValid || submitting
                  ? 'bg-flow-border text-flow-muted cursor-not-allowed'
                  : 'bg-flow-accent text-white hover:bg-flow-accent-hover cursor-pointer'
              }`}
            >
              {submitting ? 'جاري تسجيل الطلب...' : 'تأكيد وإرسال الطلب عبر الفورم'}
            </button>

            <div className="flex items-center gap-2 text-xs text-flow-muted">
              <span className="flex-1 h-px bg-flow-border" />
              <span>أو اطلب مباشرة عبر واتساب</span>
              <span className="flex-1 h-px bg-flow-border" />
            </div>

            {isFormValid ? (
              <a
                href={directWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-flow-surface border border-flow-accent/40 text-flow-accent text-sm font-semibold rounded-lg hover:bg-flow-gold-soft/40 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال تفاصيل الطلب مرتبة على واتساب</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-flow-border/70 border border-flow-border text-flow-muted text-sm font-semibold rounded-lg cursor-not-allowed"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال تفاصيل الطلب مرتبة على واتساب</span>
              </button>
            )}
          </div>
        </form>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-flow-card border border-flow-border rounded-xl p-6 space-y-4 lg:sticky lg:top-24">
          <div className="flex items-center justify-between pb-3 border-b border-flow-border">
            <h2 className="text-lg font-bold text-flow-ink">ملخص الطلب ({cart.length})</h2>
            <Link
              href="/cart"
              className="text-xs font-semibold text-flow-accent hover:underline"
            >
              تعديل السلة
            </Link>
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-0.5">
            {cart.map((item) => (
              <div
                key={`${item.id}-${item.selectedColor || ''}`}
                className="flex items-center gap-3 pb-3 border-b border-flow-border/60 last:border-b-0 last:pb-0"
              >
                <div className="w-16 aspect-[4/3] rounded-lg overflow-hidden bg-flow-surface shrink-0">
                  <SafeImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p dir="auto" className="text-sm font-semibold text-flow-ink truncate text-start">
                    {item.title}
                  </p>
                  <p className="text-xs text-flow-muted tabular-nums">
                    {item.quantity} × {item.price.toLocaleString('en-US')} ج.م
                    {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                  </p>
                </div>
                <span className="text-sm font-bold text-flow-accent tabular-nums shrink-0">
                  {(item.price * item.quantity).toLocaleString('en-US')} ج.م
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-flow-border pt-4 space-y-2 text-sm tabular-nums">
            <div className="flex justify-between text-flow-muted">
              <span>المجموع الفرعي</span>
              <span>{cartSubtotal.toLocaleString('en-US')} ج.م</span>
            </div>
            <div className="flex justify-between text-flow-muted">
              <span>شحن ({selectedGov?.nameAr || 'المحافظة'})</span>
              <span>{deliveryFee.toLocaleString('en-US')} ج.م</span>
            </div>
            <div className="flex justify-between text-base font-bold text-flow-ink pt-2 border-t border-flow-border/60">
              <span>الإجمالي النهائي</span>
              <span className="text-flow-accent">{total.toLocaleString('en-US')} ج.م</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
