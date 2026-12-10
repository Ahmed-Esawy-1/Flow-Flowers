'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { getImageFitClass } from '../../utils/imageDisplay';
import type { ImageFit } from '../../types';

interface ZoomableProductImageProps {
  images: string[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  alt: string;
  outerClass: string;
  innerClass: string;
  imgClass: string;
  imageFit?: ImageFit;
}

const INLINE_ZOOM_SCALE = 2.4;

function clampPercent(val: number): number {
  return Math.max(0, Math.min(100, val));
}

export function ZoomableProductImage({
  images,
  selectedIndex,
  onSelectIndex,
  alt,
  outerClass,
  innerClass,
  imgClass,
  imageFit,
}: ZoomableProductImageProps) {
  const activeSrc = images[selectedIndex] || images[0];

  // Inline click-to-zoom state
  const [isZoomed, setIsZoomed] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isTouchDragging, setIsTouchDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef<{
    x: number;
    y: number;
    originX: number;
    originY: number;
    pointerType: string;
  } | null>(null);
  const draggedDistRef = useRef(0);

  // Fullscreen Lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState(1);
  const [lightboxOrigin, setLightboxOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [lightboxDragging, setLightboxDragging] = useState(false);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  const lightboxPointerRef = useRef<{
    x: number;
    y: number;
    originX: number;
    originY: number;
    pointerType: string;
  } | null>(null);
  const lightboxDraggedRef = useRef(0);

  // Reset inline zoom when image switches
  useEffect(() => {
    setIsZoomed(false);
    setOrigin({ x: 50, y: 50 });
    setLightboxScale(1);
    setLightboxOrigin({ x: 50, y: 50 });
  }, [selectedIndex, activeSrc]);

  // Lock page scroll & Escape handler for fullscreen lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        onSelectIndex((selectedIndex - 1 + images.length) % images.length);
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        onSelectIndex((selectedIndex + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, images.length, selectedIndex, onSelectIndex]);

  const computeRelativeOrigin = (
    el: HTMLElement | null,
    clientX: number,
    clientY: number
  ): { x: number; y: number } => {
    if (!el) return { x: 50, y: 50 };
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 50, y: 50 };
    return {
      x: clampPercent(((clientX - rect.left) / rect.width) * 100),
      y: clampPercent(((clientY - rect.top) / rect.height) * 100),
    };
  };

  // --- Inline Image Handlers ---
  const handleInlinePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeSrc) return;
    draggedDistRef.current = 0;
    pointerDownRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: origin.x,
      originY: origin.y,
      pointerType: e.pointerType,
    };
    if (isZoomed && e.pointerType !== 'mouse') {
      setIsTouchDragging(true);
    }
  };

  const handleInlinePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isZoomed) return;

    if (e.pointerType === 'mouse') {
      setOrigin(computeRelativeOrigin(containerRef.current, e.clientX, e.clientY));
      return;
    }

    if (!pointerDownRef.current || !containerRef.current) return;
    const dx = e.clientX - pointerDownRef.current.x;
    const dy = e.clientY - pointerDownRef.current.y;
    draggedDistRef.current = Math.max(draggedDistRef.current, Math.hypot(dx, dy));

    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    setOrigin({
      x: clampPercent(pointerDownRef.current.originX - (dx / rect.width) * 100),
      y: clampPercent(pointerDownRef.current.originY - (dy / rect.height) * 100),
    });
  };

  const handleInlinePointerUp = () => {
    pointerDownRef.current = null;
    setIsTouchDragging(false);
  };

  const handleInlineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeSrc) return;
    if (draggedDistRef.current > 8) {
      draggedDistRef.current = 0;
      return;
    }

    if (isZoomed) {
      setIsZoomed(false);
      setOrigin({ x: 50, y: 50 });
    } else {
      setOrigin(computeRelativeOrigin(containerRef.current, e.clientX, e.clientY));
      setIsZoomed(true);
    }
  };

  // --- Lightbox Handlers ---
  const handleLightboxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lightboxDraggedRef.current = 0;
    lightboxPointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: lightboxOrigin.x,
      originY: lightboxOrigin.y,
      pointerType: e.pointerType,
    };
    if (lightboxScale > 1 && e.pointerType !== 'mouse') {
      setLightboxDragging(true);
    }
  };

  const handleLightboxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lightboxScale <= 1) return;

    if (e.pointerType === 'mouse') {
      setLightboxOrigin(computeRelativeOrigin(lightboxRef.current, e.clientX, e.clientY));
      return;
    }

    if (!lightboxPointerRef.current || !lightboxRef.current) return;
    const dx = e.clientX - lightboxPointerRef.current.x;
    const dy = e.clientY - lightboxPointerRef.current.y;
    lightboxDraggedRef.current = Math.max(lightboxDraggedRef.current, Math.hypot(dx, dy));

    const rect = lightboxRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    setLightboxOrigin({
      x: clampPercent(lightboxPointerRef.current.originX - (dx / rect.width) * 100),
      y: clampPercent(lightboxPointerRef.current.originY - (dy / rect.height) * 100),
    });
  };

  const handleLightboxPointerUp = () => {
    lightboxPointerRef.current = null;
    setLightboxDragging(false);
  };

  const handleLightboxClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (lightboxDraggedRef.current > 8) {
      lightboxDraggedRef.current = 0;
      return;
    }

    if (lightboxScale > 1) {
      setLightboxScale(1);
      setLightboxOrigin({ x: 50, y: 50 });
    } else {
      setLightboxOrigin(computeRelativeOrigin(lightboxRef.current, e.clientX, e.clientY));
      setLightboxScale(2.5);
    }
  };

  const handleLightboxWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const nextOrigin = computeRelativeOrigin(lightboxRef.current, e.clientX, e.clientY);
    setLightboxOrigin(nextOrigin);
    setLightboxScale((prev) => {
      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      return Math.max(1, Math.min(4, Number((prev + delta).toFixed(2))));
    });
  };

  return (
    <>
      <div className={`relative rounded-xl border border-flow-border ${outerClass}`}>
        <div
          ref={containerRef}
          onPointerDown={handleInlinePointerDown}
          onPointerMove={handleInlinePointerMove}
          onPointerUp={handleInlinePointerUp}
          onPointerCancel={handleInlinePointerUp}
          onClick={handleInlineClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsZoomed((prev) => !prev);
            } else if (e.key === 'Escape' && isZoomed) {
              setIsZoomed(false);
            }
          }}
          aria-label={isZoomed ? 'تصغير صورة المنتج' : 'تكبير جزء من صورة المنتج'}
          className={`w-full h-full overflow-hidden select-none ${
            isZoomed ? 'cursor-zoom-out touch-none' : 'cursor-zoom-in touch-pan-y'
          }`}
        >
          <div
            className={`${innerClass} ${
              isTouchDragging ? 'transition-none' : 'transition-transform duration-150 ease-out'
            }`}
            style={{
              transform: isZoomed ? `scale(${INLINE_ZOOM_SCALE})` : 'scale(1)',
              transformOrigin: `${origin.x}% ${origin.y}%`,
            }}
          >
            <SafeImage src={activeSrc} alt={alt} className={imgClass} />
          </div>
        </div>

        {/* Floating corner controls */}
        {activeSrc && (
          <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (isZoomed) {
                  setIsZoomed(false);
                  setOrigin({ x: 50, y: 50 });
                } else {
                  setOrigin({ x: 50, y: 50 });
                  setIsZoomed(true);
                }
              }}
              aria-label={isZoomed ? 'إلغاء التكبير' : 'تكبير الصورة'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/65 text-white text-xs font-medium backdrop-blur-xs hover:bg-black/80 transition-colors cursor-pointer"
            >
              {isZoomed ? (
                <>
                  <ZoomOut className="w-3.5 h-3.5" />
                  <span>إرجاع</span>
                </>
              ) : (
                <>
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>اضغط للتكبير</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setLightboxScale(1);
                setLightboxOrigin({ x: 50, y: 50 });
                setLightboxOpen(true);
              }}
              aria-label="عرض الصورة بملء الشاشة"
              title="عرض بملء الشاشة"
              className="w-8 h-8 rounded-lg bg-black/65 text-white flex items-center justify-center backdrop-blur-xs hover:bg-black/80 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Fullscreen Interactive Zoom Lightbox */}
      {lightboxOpen && activeSrc && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex flex-col justify-between p-4 sm:p-6 select-none"
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة مكبرة: ${alt}`}
          onClick={() => setLightboxOpen(false)}
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between gap-3 text-white z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setLightboxScale((s) => Math.max(1, Number((s - 0.5).toFixed(2))))
                }
                disabled={lightboxScale <= 1}
                aria-label="تصغير"
                className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold tabular-nums min-w-[3.2rem] text-center">
                {Math.round(lightboxScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setLightboxScale((s) => Math.min(4, Number((s + 0.5).toFixed(2))))
                }
                disabled={lightboxScale >= 4}
                aria-label="تكبير"
                className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {lightboxScale > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxScale(1);
                    setLightboxOrigin({ x: 50, y: 50 });
                  }}
                  aria-label="إعادة الضبط"
                  className="px-2.5 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">إعادة ضبط</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="إغلاق المعاينة"
              className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Zoomable Stage */}
          <div
            className="relative flex-1 flex items-center justify-center overflow-hidden my-3"
            onClick={(e) => e.stopPropagation()}
          >
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onSelectIndex((selectedIndex - 1 + images.length) % images.length)
                  }
                  aria-label="الصورة السابقة"
                  className="hidden sm:flex absolute right-2 z-20 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black/80 items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectIndex((selectedIndex + 1) % images.length)}
                  aria-label="الصورة التالية"
                  className="hidden sm:flex absolute left-2 z-20 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black/80 items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </>
            )}

            <div
              ref={lightboxRef}
              onPointerDown={handleLightboxPointerDown}
              onPointerMove={handleLightboxPointerMove}
              onPointerUp={handleLightboxPointerUp}
              onPointerCancel={handleLightboxPointerUp}
              onClick={handleLightboxClick}
              onWheel={handleLightboxWheel}
              className={`max-w-4xl max-h-[75vh] overflow-hidden rounded-xl ${
                lightboxScale > 1
                  ? 'cursor-zoom-out touch-none'
                  : 'cursor-zoom-in touch-pan-y'
              }`}
            >
              <div
                className={
                  lightboxDragging
                    ? 'transition-none'
                    : 'transition-transform duration-150 ease-out'
                }
                style={{
                  transform: `scale(${lightboxScale})`,
                  transformOrigin: `${lightboxOrigin.x}% ${lightboxOrigin.y}%`,
                }}
              >
                <SafeImage
                  src={activeSrc}
                  alt={alt}
                  className="max-h-[75vh] w-auto max-w-full object-contain block"
                />
              </div>
            </div>
          </div>

          {/* Bottom Thumbnails */}
          {images.length > 1 && (
            <div
              className="flex items-center justify-center gap-2.5 overflow-x-auto pb-1 z-20"
              onClick={(e) => e.stopPropagation()}
            >
              {images.map((img, i) => (
                <button
                  key={`${img}-lb-${i}`}
                  type="button"
                  onClick={() => onSelectIndex(i)}
                  className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    i === selectedIndex
                      ? 'border-white opacity-100'
                      : 'border-white/30 opacity-60 hover:opacity-90'
                  }`}
                >
                  <SafeImage
                    src={img}
                    alt={`${alt} ${i + 1}`}
                    className={`w-full h-full ${getImageFitClass(imageFit)}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
