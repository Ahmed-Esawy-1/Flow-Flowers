'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Move,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { extractOriginalNameFromUrl } from '../../utils/imageOptimizer';
import { ModalShell } from '../common/ModalShell';

interface ImageCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceFile: File | null;
  sourceUrl: string | null;
  sourceOriginalName?: string;
  onConfirm: (file: File, originalName: string) => void;
}

type DragHandle =
  | 'move'
  | 'pan'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | null;

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const STAGE_W = 360;
const STAGE_H = 280;
const MIN_CROP_PX = 28;
const HANDLE_HIT_RADIUS = 12;
const MAX_EXPORT_DIM = 1200;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 3;
const CANVAS_BG = '#f8f6f2';

const ASPECT_PRESETS: Array<{ label: string; ratio: number | null }> = [
  { label: 'حر', ratio: null },
  { label: 'عريض الهيرو (16:9)', ratio: 16 / 9 },
  { label: 'أفقي (4:3)', ratio: 4 / 3 },
  { label: 'مربع (1:1)', ratio: 1 },
  { label: 'طولي (3:4)', ratio: 3 / 4 },
];

export function ImageCropModal({
  isOpen,
  onClose,
  sourceFile,
  sourceUrl,
  sourceOriginalName,
  onConfirm,
}: ImageCropModalProps) {
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);
  const [baseScale, setBaseScale] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragMode, setDragMode] = useState<'frame' | 'image'>('frame');
  const [cropRect, setCropRect] = useState<CropRect>({
    x: 0,
    y: 0,
    w: STAGE_W,
    h: STAGE_H,
  });
  const [hoverHandle, setHoverHandle] = useState<DragHandle>(null);

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    originRect: CropRect;
    originPan: { x: number; y: number };
  }>({
    handle: null,
    startX: 0,
    startY: 0,
    originRect: { x: 0, y: 0, w: STAGE_W, h: STAGE_H },
    originPan: { x: 0, y: 0 },
  });

  const resolvedOriginalName =
    sourceOriginalName ||
    sourceFile?.name ||
    (sourceUrl ? extractOriginalNameFromUrl(sourceUrl) : 'image');

  const computeInitialRect = useCallback((natW: number, natH: number, scale: number): CropRect => {
    const dW = Math.max(MIN_CROP_PX, Math.min(STAGE_W, Math.round(natW * scale)));
    const dH = Math.max(MIN_CROP_PX, Math.min(STAGE_H, Math.round(natH * scale)));
    return {
      x: Math.round((STAGE_W - dW) / 2),
      y: Math.round((STAGE_H - dH) / 2),
      w: dW,
      h: dH,
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setLoadedImage(null);
      setCropError(null);
      setLoadingImage(false);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setDragMode('frame');
      return;
    }

    setCropError(null);
    let objectUrlToRevoke: string | null = null;
    let active = true;

    const loadTarget = async () => {
      setLoadingImage(true);
      try {
        const img = new Image();
        let srcToLoad = '';
        if (sourceFile) {
          objectUrlToRevoke = URL.createObjectURL(sourceFile);
          srcToLoad = objectUrlToRevoke;
        } else if (sourceUrl) {
          img.crossOrigin = 'anonymous';
          srcToLoad = sourceUrl;
        } else {
          setLoadingImage(false);
          return;
        }

        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('تعذر تحميل الصورة'));
          img.src = srcToLoad;
        });

        if (!active) return;

        const natW = Math.max(1, img.naturalWidth || img.width);
        const natH = Math.max(1, img.naturalHeight || img.height);
        const fitScale = Math.min(STAGE_W / natW, STAGE_H / natH);

        setBaseScale(fitScale);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setDragMode('frame');
        setCropRect(computeInitialRect(natW, natH, fitScale));
        setLoadedImage(img);
        setLoadingImage(false);
      } catch {
        if (active) {
          setLoadedImage(null);
          setLoadingImage(false);
          setCropError(
            sourceUrl
              ? 'تعذر فتح هذه الصورة للتعديل بسبب قيود المصدر؛ يمكنك إعادة رفعها من جهازك.'
              : 'تعذر قراءة ملف الصورة المختار.'
          );
        }
      }
    };

    loadTarget();

    return () => {
      active = false;
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    };
  }, [isOpen, sourceFile, sourceUrl, computeInitialRect]);

  const getImageDrawBounds = useCallback(
    (img: HTMLImageElement) => {
      const natW = Math.max(1, img.naturalWidth || img.width);
      const natH = Math.max(1, img.naturalHeight || img.height);
      const effScale = baseScale * zoom;
      const drawW = natW * effScale;
      const drawH = natH * effScale;
      const imgX = STAGE_W / 2 + pan.x - drawW / 2;
      const imgY = STAGE_H / 2 + pan.y - drawH / 2;
      return { imgX, imgY, drawW, drawH };
    },
    [baseScale, zoom, pan]
  );

  const renderCanvases = useCallback(() => {
    if (!isOpen || !loadedImage) return;
    const { x, y, w, h } = cropRect;
    const { imgX, imgY, drawW, drawH } = getImageDrawBounds(loadedImage);

    const stageCanvas = stageCanvasRef.current;
    if (stageCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPxW = Math.round(STAGE_W * dpr);
      const targetPxH = Math.round(STAGE_H * dpr);
      if (stageCanvas.width !== targetPxW || stageCanvas.height !== targetPxH) {
        stageCanvas.width = targetPxW;
        stageCanvas.height = targetPxH;
      }
      const ctx = stageCanvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);

        // Fill crop region with soft store surface background (visible when zoomed out)
        ctx.fillStyle = CANVAS_BG;
        ctx.fillRect(x, y, w, h);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(loadedImage, imgX, imgY, drawW, drawH);

        // Dim outside crop rectangle
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, STAGE_W, STAGE_H);
        ctx.rect(x, y, w, h);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        ctx.fill('evenodd');
        ctx.restore();

        // Rule of thirds lines inside selection
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        for (let i = 1; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(x + (w / 3) * i, y);
          ctx.lineTo(x + (w / 3) * i, y + h);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x, y + (h / 3) * i);
          ctx.lineTo(x + w, y + (h / 3) * i);
          ctx.stroke();
        }
        ctx.restore();

        // Crisp rectangle frame
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        // 8 resize handles (4 corners + 4 mid-edges)
        const handlePoints: Array<[number, number]> = [
          [x, y],
          [x + w / 2, y],
          [x + w, y],
          [x + w, y + h / 2],
          [x + w, y + h],
          [x + w / 2, y + h],
          [x, y + h],
          [x, y + h / 2],
        ];
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#6f232e';
        ctx.lineWidth = 1.5;
        for (const [hx, hy] of handlePoints) {
          ctx.beginPath();
          ctx.rect(hx - 4.5, hy - 4.5, 9, 9);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    // Live Preview matching exact cropped & zoomed proportions
    const previewCanvas = previewCanvasRef.current;
    if (previewCanvas && w > 0 && h > 0) {
      const ratio = w / Math.max(1, h);
      const previewMax = 164;
      const prevW = ratio >= 1 ? previewMax : Math.max(32, Math.round(previewMax * ratio));
      const prevH = ratio >= 1 ? Math.max(32, Math.round(previewMax / ratio)) : previewMax;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = prevW * dpr;
      const targetH = prevH * dpr;
      if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
        previewCanvas.width = targetW;
        previewCanvas.height = targetH;
      }
      previewCanvas.style.width = `${prevW}px`;
      previewCanvas.style.height = `${prevH}px`;

      const pCtx = previewCanvas.getContext('2d');
      if (pCtx) {
        pCtx.fillStyle = CANVAS_BG;
        pCtx.fillRect(0, 0, targetW, targetH);

        const scaleOutX = targetW / w;
        const scaleOutY = targetH / h;
        pCtx.imageSmoothingEnabled = true;
        pCtx.imageSmoothingQuality = 'high';
        pCtx.drawImage(
          loadedImage,
          (imgX - x) * scaleOutX,
          (imgY - y) * scaleOutY,
          drawW * scaleOutX,
          drawH * scaleOutY
        );
      }
    }
  }, [isOpen, loadedImage, cropRect, getImageDrawBounds]);

  useEffect(() => {
    renderCanvases();
  }, [renderCanvases]);

  const detectHandle = (px: number, py: number, r: CropRect): DragHandle => {
    const nearLeft = Math.abs(px - r.x) <= HANDLE_HIT_RADIUS;
    const nearRight = Math.abs(px - (r.x + r.w)) <= HANDLE_HIT_RADIUS;
    const nearTop = Math.abs(py - r.y) <= HANDLE_HIT_RADIUS;
    const nearBottom = Math.abs(py - (r.y + r.h)) <= HANDLE_HIT_RADIUS;
    const withinX = px >= r.x - HANDLE_HIT_RADIUS && px <= r.x + r.w + HANDLE_HIT_RADIUS;
    const withinY = py >= r.y - HANDLE_HIT_RADIUS && py <= r.y + r.h + HANDLE_HIT_RADIUS;

    if (nearTop && nearLeft) return 'nw';
    if (nearTop && nearRight) return 'ne';
    if (nearBottom && nearLeft) return 'sw';
    if (nearBottom && nearRight) return 'se';
    if (nearTop && withinX) return 'n';
    if (nearBottom && withinX) return 's';
    if (nearLeft && withinY) return 'w';
    if (nearRight && withinY) return 'e';
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      const fillsStage = r.w >= STAGE_W - 2 && r.h >= STAGE_H - 2;
      return dragMode === 'image' || fillsStage ? 'pan' : 'move';
    }
    return 'pan';
  };

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      px: e.clientX - rect.left,
      py: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImage) return;
    const { px, py } = getLocalCoords(e);
    const handle = detectHandle(px, py, cropRect);
    if (!handle) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      originRect: { ...cropRect },
      originPan: { ...pan },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImage) return;
    const activeHandle = dragRef.current.handle;

    if (!activeHandle) {
      const { px, py } = getLocalCoords(e);
      setHoverHandle(detectHandle(px, py, cropRect));
      return;
    }

    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const o = dragRef.current.originRect;

    if (activeHandle === 'pan') {
      const maxPanX = STAGE_W * 0.85;
      const maxPanY = STAGE_H * 0.85;
      setPan({
        x: Math.max(-maxPanX, Math.min(maxPanX, dragRef.current.originPan.x + dx)),
        y: Math.max(-maxPanY, Math.min(maxPanY, dragRef.current.originPan.y + dy)),
      });
      return;
    }

    if (activeHandle === 'move') {
      const nx = Math.max(0, Math.min(STAGE_W - o.w, o.x + dx));
      const ny = Math.max(0, Math.min(STAGE_H - o.h, o.y + dy));
      setCropRect({ x: nx, y: ny, w: o.w, h: o.h });
      return;
    }

    let left = o.x;
    let top = o.y;
    let right = o.x + o.w;
    let bottom = o.y + o.h;

    if (activeHandle.includes('w')) {
      left = Math.max(0, Math.min(right - MIN_CROP_PX, o.x + dx));
    }
    if (activeHandle.includes('e')) {
      right = Math.min(STAGE_W, Math.max(left + MIN_CROP_PX, o.x + o.w + dx));
    }
    if (activeHandle.includes('n')) {
      top = Math.max(0, Math.min(bottom - MIN_CROP_PX, o.y + dy));
    }
    if (activeHandle.includes('s')) {
      bottom = Math.min(STAGE_H, Math.max(top + MIN_CROP_PX, o.y + o.h + dy));
    }

    setCropRect({
      x: left,
      y: top,
      w: right - left,
      h: bottom - top,
    });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.handle) {
      dragRef.current.handle = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    const bounded = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))));
    setZoom(bounded);
  };

  const applyAspectPreset = (ratio: number | null) => {
    if (!loadedImage) return;
    if (ratio === null) {
      const natW = Math.max(1, loadedImage.naturalWidth || loadedImage.width);
      const natH = Math.max(1, loadedImage.naturalHeight || loadedImage.height);
      setCropRect(computeInitialRect(natW, natH, baseScale));
      return;
    }

    let w = STAGE_W;
    let h = Math.round(w / ratio);
    if (h > STAGE_H) {
      h = STAGE_H;
      w = Math.round(h * ratio);
    }
    setCropRect({
      x: Math.round((STAGE_W - w) / 2),
      y: Math.round((STAGE_H - h) / 2),
      w,
      h,
    });
  };

  const handleReset = () => {
    if (!loadedImage) return;
    const natW = Math.max(1, loadedImage.naturalWidth || loadedImage.width);
    const natH = Math.max(1, loadedImage.naturalHeight || loadedImage.height);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setDragMode('frame');
    setCropRect(computeInitialRect(natW, natH, baseScale));
  };

  const getCursorClass = (): string => {
    switch (hoverHandle) {
      case 'nw':
      case 'se':
        return 'cursor-nwse-resize';
      case 'ne':
      case 'sw':
        return 'cursor-nesw-resize';
      case 'n':
      case 's':
        return 'cursor-ns-resize';
      case 'e':
      case 'w':
        return 'cursor-ew-resize';
      case 'pan':
        return 'cursor-grab active:cursor-grabbing';
      case 'move':
        return 'cursor-move';
      default:
        return 'cursor-default';
    }
  };

  const outputPixelDims = (() => {
    if (!loadedImage) return { w: 0, h: 0 };
    const effectiveScale = baseScale * Math.max(1, zoom);
    let expW = Math.max(1, Math.round(cropRect.w / effectiveScale));
    let expH = Math.max(1, Math.round(cropRect.h / effectiveScale));
    if (expW > MAX_EXPORT_DIM || expH > MAX_EXPORT_DIM) {
      const ratio = expW / Math.max(1, expH);
      if (ratio >= 1) {
        expW = MAX_EXPORT_DIM;
        expH = Math.max(1, Math.round(MAX_EXPORT_DIM / ratio));
      } else {
        expH = MAX_EXPORT_DIM;
        expW = Math.max(1, Math.round(MAX_EXPORT_DIM * ratio));
      }
    }
    return { w: expW, h: expH };
  })();

  const handleApplyCrop = async () => {
    if (!loadedImage) return;
    setCropError(null);

    const { w: expW, h: expH } = outputPixelDims;
    const { imgX, imgY, drawW, drawH } = getImageDrawBounds(loadedImage);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = Math.max(1, expW);
    exportCanvas.height = Math.max(1, expH);
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      setCropError('تعذر تجهيز الصورة المقصوصة');
      return;
    }

    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    const scaleOutX = exportCanvas.width / cropRect.w;
    const scaleOutY = exportCanvas.height / cropRect.h;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      loadedImage,
      (imgX - cropRect.x) * scaleOutX,
      (imgY - cropRect.y) * scaleOutY,
      drawW * scaleOutX,
      drawH * scaleOutY
    );

    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, 'image/webp', 0.85)
      );
      if (!blob) {
        setCropError('تعذر تجهيز الصورة المقصوصة');
        return;
      }

      const cleanBase = resolvedOriginalName.replace(/\.[^.]+$/, '') || 'image';
      const croppedFile = new File([blob], `${cleanBase}.webp`, { type: 'image/webp' });
      onConfirm(croppedFile, resolvedOriginalName);
    } catch {
      setCropError(
        'تعذر تصدير هذه الصورة؛ يرجى إعادة اختيار الصورة مباشرة من جهازك.'
      );
    }
  };

  const handleUseFullOriginal = () => {
    if (!sourceFile) return;
    onConfirm(sourceFile, resolvedOriginalName);
  };

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-3xl">
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-flow-border">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-flow-ink flex items-center gap-2">
              <Crop className="w-4 h-4 text-flow-accent" />
              <span>ضبط وتصغير/تكبير وقص الصورة</span>
            </h3>
            <p className="text-xs text-flow-muted mt-0.5">
              يمكنك تصغير أو تكبير الصورة وتحديد أبعاد القص بحرية أو اختيار أبعاد الهيرو الجاهزة
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-flow-muted hover:text-flow-ink hover:bg-flow-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loadingImage ? (
          <div className="py-14 text-center text-sm text-flow-muted">جاري تجهيز الصورة...</div>
        ) : loadedImage ? (
          <div className="space-y-4">
            {/* Aspect Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {ASPECT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyAspectPreset(preset.ratio)}
                  className="px-2.5 py-1 rounded-lg border border-flow-border bg-flow-surface text-[11px] font-semibold text-flow-ink hover:border-flow-accent cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 items-center">
              <div className="flex flex-col items-center gap-3">
                <div className="p-2 bg-neutral-900 rounded-xl border border-flow-border inline-flex items-center justify-center">
                  <canvas
                    ref={stageCanvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerEnd}
                    onPointerCancel={handlePointerEnd}
                    style={{ width: `${STAGE_W}px`, height: `${STAGE_H}px` }}
                    className={`touch-none select-none ${getCursorClass()}`}
                  />
                </div>

                {/* Zoom Out / Zoom In + Reset */}
                <div className="w-full max-w-[360px] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleZoomChange(zoom - 0.1)}
                    disabled={zoom <= MIN_ZOOM}
                    aria-label="تصغير الصورة"
                    title="تصغير الصورة"
                    className="p-2 rounded-lg border border-flow-border bg-flow-surface text-flow-ink disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>

                  <input
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={0.02}
                    value={zoom}
                    onChange={(e) => handleZoomChange(Number(e.target.value))}
                    aria-label="تكبير وتصغير الصورة"
                    className="flex-1 accent-flow-accent cursor-pointer"
                  />

                  <button
                    type="button"
                    onClick={() => handleZoomChange(zoom + 0.1)}
                    disabled={zoom >= MAX_ZOOM}
                    aria-label="تكبير الصورة"
                    title="تكبير الصورة"
                    className="p-2 rounded-lg border border-flow-border bg-flow-surface text-flow-ink disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>

                  <span className="text-[11px] font-semibold text-flow-muted tabular-nums w-11 text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>

                {/* Drag Mode & Reset */}
                <div className="w-full max-w-[360px] flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-flow-border bg-flow-surface p-0.5">
                    <button
                      type="button"
                      onClick={() => setDragMode('frame')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        dragMode === 'frame'
                          ? 'bg-flow-accent text-white'
                          : 'text-flow-ink'
                      }`}
                    >
                      تحريك الإطار
                    </button>
                    <button
                      type="button"
                      onClick={() => setDragMode('image')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        dragMode === 'image'
                          ? 'bg-flow-accent text-white'
                          : 'text-flow-ink'
                      }`}
                    >
                      <Move className="w-3 h-3" />
                      <span>تحريك الصورة</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-flow-border bg-flow-surface text-xs font-medium text-flow-ink hover:border-flow-accent cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة الضبط</span>
                  </button>
                </div>
              </div>

              <div className="bg-flow-surface/70 border border-flow-border rounded-xl p-5 flex flex-col items-center text-center space-y-4">
                <p className="text-xs font-bold text-flow-ink">الشكل الذي سيظهر</p>

                <div className="flex items-center justify-center min-h-[170px]">
                  <canvas
                    ref={previewCanvasRef}
                    className="rounded-xl border-2 border-flow-accent/40 bg-flow-card shadow-sm"
                  />
                </div>

                <p className="text-[11px] text-flow-muted tabular-nums" dir="ltr">
                  {outputPixelDims.w} × {outputPixelDims.h} px
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {cropError && <p className="text-xs text-flow-danger font-medium">{cropError}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-flow-border">
          <div>
            {sourceFile && (
              <button
                type="button"
                onClick={handleUseFullOriginal}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-flow-surface border border-flow-border text-flow-ink text-xs font-semibold rounded-xl hover:border-flow-accent cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                <span>استخدام الصورة كاملة بدون قص</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-flow-surface text-flow-ink text-xs font-semibold rounded-xl hover:bg-flow-border/50 cursor-pointer"
            >
              إلغاء
            </button>

            <button
              type="button"
              disabled={!loadedImage}
              onClick={handleApplyCrop}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-flow-accent text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-flow-accent-hover disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>اعتماد الأبعاد المحددة</span>
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
