'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="الصعود لأعلى"
      title="الصعود لأعلى"
      className="fixed right-5 bottom-6 z-40 w-11 h-11 rounded-full bg-flow-accent text-white shadow-md hover:bg-flow-accent-hover transition-transform duration-150 hover:-translate-y-0.5 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flow-gold cursor-pointer"
    >
      <ArrowUp className="w-5 h-5" strokeWidth={1.8} />
    </button>
  );
}
