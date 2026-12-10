'use client';

import React, { useEffect, useState } from 'react';
import { Flower2 } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export function SafeImage({ src, alt, className = '', aspectClass = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-flow-surface via-flow-canvas to-flow-gold-soft text-flow-muted p-4 select-none ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Flower2 className="w-8 h-8 text-flow-accent/60 mb-2" strokeWidth={1.5} />
        <span className="text-xs text-center line-clamp-2 max-w-[180px]">{alt}</span>
      </div>
    );
  }

  const hasObjectFit = /\bobject-(cover|contain|fill|none|scale-down)\b/.test(className);

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${hasObjectFit ? '' : 'object-cover '}select-none ${aspectClass} ${className}`}
    />
  );
}
