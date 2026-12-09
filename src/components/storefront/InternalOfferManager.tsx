'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ModalShell } from '../common/ModalShell';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import type { InternalOffer } from '../../types';

export function InternalOfferManager() {
  const currentPath = usePathname() || '/';
  const router = useRouter();
  const { internalOffers } = useStore();
  const [activeOffer, setActiveOffer] = useState<InternalOffer | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    if (currentPath !== '/') {
      setActiveOffer(null);
      return;
    }

    const activeList = internalOffers.filter((o) => o.isActive && !dismissedIds.includes(o.id));
    if (activeList.length === 0) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    const observers: IntersectionObserver[] = [];

    for (const offer of activeList) {
      if (offer.triggerType === 'delay') {
        const seconds = Math.max(5, Number(offer.triggerValue) || 12);
        const timer = setTimeout(() => {
          setActiveOffer((curr) => curr || offer);
        }, seconds * 1000);
        timers.push(timer);
      } else if (offer.triggerType === 'section') {
        const targetEl = document.getElementById(offer.triggerValue);
        if (targetEl) {
          const obs = new IntersectionObserver(
            (entries) => {
              if (entries[0]?.isIntersecting) {
                setActiveOffer((curr) => curr || offer);
                obs.disconnect();
              }
            },
            { threshold: 0.25 }
          );
          obs.observe(targetEl);
          observers.push(obs);
        }
      }
    }

    return () => {
      timers.forEach((t) => clearTimeout(t));
      observers.forEach((o) => o.disconnect());
    };
  }, [currentPath, internalOffers, dismissedIds]);

  const dismiss = () => {
    if (activeOffer) {
      setDismissedIds((prev) => [...prev, activeOffer.id]);
    }
    setActiveOffer(null);
  };

  return (
    <ModalShell
      isOpen={Boolean(activeOffer)}
      onClose={dismiss}
      maxWidthClass="max-w-md"
    >
      {activeOffer && (
        <div>
          {activeOffer.image && (
            <div className="h-44 bg-flow-surface">
              <SafeImage
                src={activeOffer.image}
                alt={activeOffer.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6">
            <p className="text-xs font-medium text-flow-gold mb-1">عرض خاص من Flow</p>
            <h3 className="text-xl font-bold text-flow-ink mb-2">{activeOffer.title}</h3>
            <p className="text-sm text-flow-muted leading-relaxed mb-5">
              {activeOffer.description}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = activeOffer.targetUrl || '/shop';
                  dismiss();
                  router.push(target);
                }}
                className="flex-1 py-2.5 px-4 bg-flow-accent text-white text-sm font-semibold rounded-lg hover:bg-flow-accent-hover transition-colors cursor-pointer"
              >
                {activeOffer.ctaText}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="py-2.5 px-4 bg-flow-surface text-flow-ink text-sm font-medium rounded-lg hover:bg-flow-border/60 cursor-pointer"
              >
                لاحقاً
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
