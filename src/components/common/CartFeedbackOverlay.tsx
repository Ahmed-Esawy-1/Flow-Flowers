'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { useStore, type FlyingCartAnimation } from '../../context/StoreContext';
import { buildWhatsAppLink } from '../../utils/whatsapp';

function FlyingParticle({ anim }: { anim: FlyingCartAnimation }) {
  const dx = anim.endX - anim.startX;
  const dy = anim.endY - anim.startY;

  return (
    <div
      aria-hidden="true"
      className="fixed z-[70] pointer-events-none w-11 h-11 rounded-full overflow-hidden border-2 border-flow-accent bg-flow-card shadow-lg flex items-center justify-center"
      style={
        {
          left: `${anim.startX - 22}px`,
          top: `${anim.startY - 22}px`,
          '--fly-x': `${dx}px`,
          '--fly-y': `${dy}px`,
          animation: 'flowFlyToCart 680ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        } as React.CSSProperties
      }
    >
      {anim.image ? (
        <img src={anim.image} alt="" className="w-full h-full object-cover" />
      ) : (
        <ShoppingBag className="w-5 h-5 text-flow-accent" />
      )}
    </div>
  );
}

export function CartFeedbackOverlay() {
  const router = useRouter();
  const { toasts, flyingAnimations, dismissToast, settings } = useStore();
  const whatsappUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    `مرحباً ${settings.siteName || 'Flow'}، أرغب في طلب كمية أكبر من 5 قطع من أحد البوكيهات.`
  );

  return (
    <>
      {/* Flying thumbnails from button to cart */}
      {flyingAnimations.map((anim) => (
        <FlyingParticle key={anim.id} anim={anim} />
      ))}

      {/* Toast Popups */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:w-96 max-w-[calc(100vw-2rem)] z-[70] flex flex-col gap-2.5 pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto w-full overflow-hidden rounded-xl border p-3.5 shadow-xl flex items-start gap-3 transition-all ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-flow-card border-flow-accent/30 text-flow-ink'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-flow-danger shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-flow-accent shrink-0 mt-0.5" />
              )}

              <div className="flex-1 min-w-0 space-y-2">
                <p className="text-xs sm:text-sm font-semibold leading-snug">{toast.message}</p>

                {toast.type === 'success' ? (
                  toast.showCartLink !== false && (
                    <button
                      type="button"
                      onClick={() => {
                        dismissToast(toast.id);
                        router.push('/cart');
                      }}
                      className="text-xs font-bold text-flow-accent hover:underline cursor-pointer"
                    >
                      عرض السلة
                    </button>
                  )
                ) : (
                  toast.showWhatsApp && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-flow-danger hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>تواصل معنا عبر واتساب لطلب الكمية</span>
                    </a>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="إغلاق الإشعار"
                className="text-flow-muted hover:text-flow-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
