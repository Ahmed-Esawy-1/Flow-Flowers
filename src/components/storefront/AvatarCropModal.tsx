'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Eye, RotateCcw, Upload, User, ZoomIn, ZoomOut } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { SafeImage } from '../common/SafeImage';

type AvatarModalMode = 'choice' | 'view' | 'crop';

interface AvatarCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPhotoUrl: string;
  userName: string;
  uploading: boolean;
  onSaveCroppedFile: (file: File) => Promise<void>;
}

const STAGE_SIZE = 280;
const CROP_RADIUS = 118;
const CROP_DIAMETER = CROP_RADIUS * 2;
const LIVE_PREVIEW_SIZE = 112;
const EXPORT_SIZE = 512;

export function AvatarCropModal({
  isOpen,
  onClose,
  currentPhotoUrl,
  userName,
  uploading,
  onSaveCroppedFile,
}: AvatarCropModalProps) {
  const [mode, setMode] = useState<AvatarModalMode>('choice');
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string>('avatar');
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cropError, setCropError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    if (isOpen) {
      setMode('choice');
      setCropError(null);
    } else {
      setSourceUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setLoadedImage(null);
      setSourceFileName('avatar');
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCropError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const clampOffset = useCallback(
    (img: HTMLImageElement, nextZoom: number, x: number, y: number) => {
      const natW = Math.max(1, img.naturalWidth || img.width);
      const natH = Math.max(1, img.naturalHeight || img.height);
      const baseScale = Math.max(CROP_DIAMETER / natW, CROP_DIAMETER / natH);
      const effScale = baseScale * nextZoom;
      const maxOffsetX = Math.abs(natW * effScale - CROP_DIAMETER) / 2;
      const maxOffsetY = Math.abs(natH * effScale - CROP_DIAMETER) / 2;
      return {
        x: Math.min(maxOffsetX, Math.max(-maxOffsetX, x)),
        y: Math.min(maxOffsetY, Math.max(-maxOffsetY, y)),
      };
    },
    []
  );

  const renderCanvases = useCallback(() => {
    if (mode !== 'crop' || !loadedImage) return;
    const natW = Math.max(1, loadedImage.naturalWidth || loadedImage.width);
    const natH = Math.max(1, loadedImage.naturalHeight || loadedImage.height);
    const baseScale = Math.max(CROP_DIAMETER / natW, CROP_DIAMETER / natH);
    const effScale = baseScale * zoom;
    const drawW = natW * effScale;
    const drawH = natH * effScale;

    // 1. Render interactive crop stage canvas
    const stageCanvas = stageCanvasRef.current;
    if (stageCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = STAGE_SIZE * dpr;
      if (stageCanvas.width !== targetPx || stageCanvas.height !== targetPx) {
        stageCanvas.width = targetPx;
        stageCanvas.height = targetPx;
      }
      const ctx = stageCanvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, STAGE_SIZE, STAGE_SIZE);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);

        const imgLeft = STAGE_SIZE / 2 + offset.x - drawW / 2;
        const imgTop = STAGE_SIZE / 2 + offset.y - drawH / 2;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(loadedImage, imgLeft, imgTop, drawW, drawH);

        // Dim everything outside the circular aperture
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, STAGE_SIZE, STAGE_SIZE);
        ctx.arc(STAGE_SIZE / 2, STAGE_SIZE / 2, CROP_RADIUS, 0, Math.PI * 2, true);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
        ctx.fill('evenodd');
        ctx.restore();

        // Subtle alignment guides inside the circle
        ctx.save();
        ctx.beginPath();
        ctx.arc(STAGE_SIZE / 2, STAGE_SIZE / 2, CROP_RADIUS, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        const step = CROP_DIAMETER / 3;
        const cLeft = STAGE_SIZE / 2 - CROP_RADIUS;
        const cTop = STAGE_SIZE / 2 - CROP_RADIUS;
        for (let i = 1; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(cLeft + step * i, cTop);
          ctx.lineTo(cLeft + step * i, cTop + CROP_DIAMETER);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(cLeft, cTop + step * i);
          ctx.lineTo(cLeft + CROP_DIAMETER, cTop + step * i);
          ctx.stroke();
        }
        ctx.restore();

        // Crisp circular border ring
        ctx.beginPath();
        ctx.arc(STAGE_SIZE / 2, STAGE_SIZE / 2, CROP_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.restore();
      }
    }

    // 2. Render exact live preview ("what will appear")
    const previewCanvas = previewCanvasRef.current;
    if (previewCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = LIVE_PREVIEW_SIZE * dpr;
      if (previewCanvas.width !== targetPx || previewCanvas.height !== targetPx) {
        previewCanvas.width = targetPx;
        previewCanvas.height = targetPx;
      }
      const pCtx = previewCanvas.getContext('2d');
      if (pCtx) {
        pCtx.save();
        pCtx.fillStyle = '#f8f6f2';
        pCtx.fillRect(0, 0, targetPx, targetPx);
        const imgLeftRel = CROP_RADIUS + offset.x - drawW / 2;
        const imgTopRel = CROP_RADIUS + offset.y - drawH / 2;
        const scaleOut = targetPx / CROP_DIAMETER;
        pCtx.imageSmoothingEnabled = true;
        pCtx.imageSmoothingQuality = 'high';
        pCtx.drawImage(
          loadedImage,
          imgLeftRel * scaleOut,
          imgTopRel * scaleOut,
          drawW * scaleOut,
          drawH * scaleOut
        );
        pCtx.restore();
      }
    }
  }, [mode, loadedImage, zoom, offset]);

  useEffect(() => {
    renderCanvases();
  }, [renderCanvases]);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCropError('يرجى اختيار ملف صورة صالح');
      return;
    }

    setCropError(null);
    setSourceFileName(file.name || 'avatar');
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setSourceUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return objectUrl;
      });
      setLoadedImage(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setMode('crop');
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setCropError('تعذر قراءة ملف الصورة المختار');
    };
    img.src = objectUrl;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImage) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.dragging || !loadedImage) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffset(
      clampOffset(
        loadedImage,
        zoom,
        dragStateRef.current.originX + dx,
        dragStateRef.current.originY + dy
      )
    );
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current.dragging) {
      dragStateRef.current.dragging = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    const bounded = Math.min(3, Math.max(0.4, Number(nextZoom.toFixed(2))));
    setZoom(bounded);
    if (loadedImage) {
      setOffset((prev) => clampOffset(loadedImage, bounded, prev.x, prev.y));
    }
  };

  const handleResetCrop = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleConfirmCrop = async () => {
    if (!loadedImage || uploading) return;
    const natW = Math.max(1, loadedImage.naturalWidth || loadedImage.width);
    const natH = Math.max(1, loadedImage.naturalHeight || loadedImage.height);
    const baseScale = Math.max(CROP_DIAMETER / natW, CROP_DIAMETER / natH);
    const effScale = baseScale * zoom;
    const drawW = natW * effScale;
    const drawH = natH * effScale;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = EXPORT_SIZE;
    exportCanvas.height = EXPORT_SIZE;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      setCropError('تعذر تجهيز الصورة المقصوصة');
      return;
    }

    ctx.fillStyle = '#f8f6f2';
    ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
    const imgLeftRel = CROP_RADIUS + offset.x - drawW / 2;
    const imgTopRel = CROP_RADIUS + offset.y - drawH / 2;
    const scaleOut = EXPORT_SIZE / CROP_DIAMETER;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      loadedImage,
      imgLeftRel * scaleOut,
      imgTopRel * scaleOut,
      drawW * scaleOut,
      drawH * scaleOut
    );

    const blob = await new Promise<Blob | null>((resolve) =>
      exportCanvas.toBlob(resolve, 'image/webp', 0.85)
    );

    if (!blob) {
      setCropError('تعذر حفظ الصورة المقصوصة');
      return;
    }

    const cleanBase = sourceFileName.replace(/\.[^.]+$/, '').trim() || 'avatar';
    const croppedFile = new File([blob], `${cleanBase}.webp`, { type: 'image/webp' });
    await onSaveCroppedFile(croppedFile);
  };

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={() => {
        if (!uploading) onClose();
      }}
      maxWidthClass={mode === 'crop' ? 'max-w-2xl' : 'max-w-md'}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />

      {mode === 'choice' && (
        <div className="p-6 space-y-5 text-center">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-flow-surface border border-flow-border mx-auto flex items-center justify-center">
            {currentPhotoUrl ? (
              <SafeImage src={currentPhotoUrl} alt={userName} className="w-full h-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-flow-muted" />
            )}
          </div>

          <div>
            <h3 className="text-lg font-bold text-flow-ink">الصورة الشخصية</h3>
            <p className="text-xs text-flow-muted mt-1">{userName || 'حسابي'}</p>
          </div>

          {cropError && <p className="text-xs text-flow-danger font-medium">{cropError}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {currentPhotoUrl && (
              <button
                type="button"
                onClick={() => setMode('view')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-flow-surface border border-flow-border rounded-xl text-sm font-semibold text-flow-ink hover:border-flow-accent cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4 text-flow-accent" />
                <span>عرض الصورة</span>
              </button>
            )}

            <button
              type="button"
              onClick={triggerFilePicker}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-flow-accent text-white rounded-xl text-sm font-semibold hover:bg-flow-accent-hover cursor-pointer whitespace-nowrap ${
                currentPhotoUrl ? '' : 'sm:col-span-2'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>{currentPhotoUrl ? 'تغيير الصورة' : 'اختيار صورة'}</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'view' && (
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMode('choice')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-flow-muted hover:text-flow-ink cursor-pointer"
            >
              <span>رجوع</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-flow-ink">معاينة الصورة</h3>
            <span className="w-10" />
          </div>

          <div className="w-full max-w-xs aspect-square mx-auto rounded-2xl overflow-hidden bg-flow-surface border border-flow-border">
            <SafeImage src={currentPhotoUrl} alt={userName} className="w-full h-full object-cover" />
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={triggerFilePicker}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-flow-accent text-white rounded-xl text-sm font-semibold hover:bg-flow-accent-hover cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span>تغيير الصورة</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'crop' && (
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-flow-border">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-flow-ink">قص وتحديد الصورة</h3>
              <p className="text-xs text-flow-muted mt-0.5">
                اسحب الصورة وكبّرها لاختيار الجزء الذي سيظهر في حسابك
              </p>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => setMode('choice')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-flow-muted hover:text-flow-ink cursor-pointer whitespace-nowrap"
            >
              <span>رجوع</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6 items-center">
            {/* Interactive Crop Canvas */}
            <div className="flex flex-col items-center gap-3">
              <canvas
                ref={stageCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                className="w-[280px] h-[280px] rounded-xl border border-flow-border cursor-grab active:cursor-grabbing touch-none select-none bg-neutral-900"
              />

              {/* Zoom & Reset Bar */}
              <div className="w-[280px] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  disabled={zoom <= 0.4}
                  aria-label="تصغير"
                  className="p-2 rounded-lg border border-flow-border bg-flow-surface text-flow-ink disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>

                <input
                  type="range"
                  min={0.4}
                  max={3}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  aria-label="تكبير وتصغير الصورة"
                  className="flex-1 accent-flow-accent cursor-pointer"
                />

                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  disabled={zoom >= 3}
                  aria-label="تكبير"
                  className="p-2 rounded-lg border border-flow-border bg-flow-surface text-flow-ink disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleResetCrop}
                  aria-label="إعادة ضبط القص"
                  title="إعادة ضبط"
                  className="p-2 rounded-lg border border-flow-border bg-flow-surface text-flow-muted hover:text-flow-ink cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live Preview of Exact Result */}
            <div className="bg-flow-surface/70 border border-flow-border rounded-xl p-5 flex flex-col items-center text-center space-y-4">
              <p className="text-xs font-bold text-flow-ink">الشكل الذي سيظهر في البروفايل</p>

              <canvas
                ref={previewCanvasRef}
                className="w-28 h-28 rounded-full border-2 border-flow-accent/40 bg-flow-card shadow-sm"
              />

              <div className="space-y-1">
                <p className="text-sm font-bold text-flow-ink">{userName || 'حسابي'}</p>
                <p className="text-[11px] text-flow-muted tabular-nums">
                  التكبير: {Math.round(zoom * 100)}%
                </p>
              </div>

              {cropError && <p className="text-xs text-flow-danger font-medium">{cropError}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-flow-border">
            <button
              type="button"
              disabled={uploading}
              onClick={triggerFilePicker}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-surface border border-flow-border text-flow-ink text-xs font-semibold rounded-xl hover:border-flow-accent cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>اختيار صورة أخرى</span>
            </button>

            <button
              type="button"
              disabled={uploading}
              onClick={handleConfirmCrop}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-flow-accent text-white text-sm font-semibold rounded-xl hover:bg-flow-accent-hover disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span>{uploading ? 'جاري الحفظ...' : 'حفظ وتطبيق الصورة'}</span>
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
