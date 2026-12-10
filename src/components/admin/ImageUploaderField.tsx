'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Crop, Trash2, Upload } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import type { ImageFit, ImageShape } from '../../types';
import { getImageFrameClasses } from '../../utils/imageDisplay';
import {
  extractOriginalNameFromUrl,
  getPendingImageFile,
  registerPendingImageFile,
  revokePendingImageUrl,
} from '../../utils/imageOptimizer';
import { ImageCropModal } from './ImageCropModal';

interface ImageUploaderFieldProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  single?: boolean;
  label?: string;
  previewShape?: ImageShape;
  previewFit?: ImageFit;
}

export function ImageUploaderField({
  images,
  onChange,
  single = false,
  label = 'صور المنتج',
  previewShape = 'landscape',
  previewFit = 'cover',
}: ImageUploaderFieldProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropUrl, setCropUrl] = useState<string | null>(null);
  const [cropOriginalName, setCropOriginalName] = useState<string | undefined>(undefined);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const closeCropModal = () => {
    setCropModalOpen(false);
    setCropFile(null);
    setCropUrl(null);
    setCropOriginalName(undefined);
    setEditingIndex(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (files.length === 1) {
      const selectedFile = files[0];
      e.target.value = '';
      if (!selectedFile.type.startsWith('image/')) {
        setStatusMsg('يرجى اختيار ملف صورة صالح');
        return;
      }
      setStatusMsg(null);
      setCropFile(selectedFile);
      setCropUrl(null);
      setCropOriginalName(selectedFile.name);
      setEditingIndex(null);
      setCropModalOpen(true);
      return;
    }

    const stagedUrls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith('image/')) continue;
      stagedUrls.push(registerPendingImageFile(f, f.name));
    }
    e.target.value = '';

    if (stagedUrls.length === 0) {
      setStatusMsg('يرجى اختيار ملفات صور صالحة');
      return;
    }

    if (single) {
      if (images[0]) revokePendingImageUrl(images[0]);
      onChange([stagedUrls[0]]);
    } else {
      onChange([...images, ...stagedUrls].slice(0, 10));
    }
    setStatusMsg('تم تجهيز الصور محلياً؛ سيتم رفعها عند حفظ التعديلات.');
  };

  const handleConfirmCrop = (file: File, originalName: string) => {
    const blobUrl = registerPendingImageFile(file, originalName);

    if (editingIndex !== null && editingIndex >= 0 && editingIndex < images.length) {
      const oldUrl = images[editingIndex];
      if (oldUrl) revokePendingImageUrl(oldUrl);
      const next = [...images];
      next[editingIndex] = blobUrl;
      onChange(next);
    } else if (single) {
      if (images[0]) revokePendingImageUrl(images[0]);
      onChange([blobUrl]);
    } else {
      onChange([...images, blobUrl].slice(0, 10));
    }

    setStatusMsg('تم ضبط الصورة؛ سيتم رفعها تلقائياً عند الحفظ.');
    closeCropModal();
  };

  const openCropExisting = (idx: number) => {
    const imgUrl = images[idx];
    if (!imgUrl) return;

    const pending = getPendingImageFile(imgUrl);
    if (pending) {
      setCropFile(pending.file);
      setCropUrl(null);
      setCropOriginalName(pending.originalName);
    } else {
      setCropFile(null);
      setCropUrl(imgUrl);
      setCropOriginalName(extractOriginalNameFromUrl(imgUrl));
    }
    setEditingIndex(idx);
    setCropModalOpen(true);
  };

  const moveImage = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    onChange(copy);
  };

  const removeImage = (idx: number) => {
    const removed = images[idx];
    if (removed) revokePendingImageUrl(removed);
    onChange(images.filter((_, i) => i !== idx));
  };

  const frameClasses = getImageFrameClasses(previewShape, previewFit);

  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold text-flow-ink">{label}</label>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>{single && images.length > 0 ? 'تغيير الصورة' : 'رفع صورة'}</span>
          <input
            type="file"
            accept="image/*"
            multiple={!single}
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
        <span className="text-[11px] text-flow-muted">
          لن يتم رفع الصورة إلى السحابة إلا بعد الضغط على زر الحفظ
        </span>
      </div>

      {statusMsg && <p className="text-xs text-flow-accent">{statusMsg}</p>}

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 items-start">
          {images.map((img, idx) => (
            <div
              key={`${img}-${idx}`}
              className="border border-flow-border rounded-lg overflow-hidden bg-flow-surface flex flex-col"
            >
              <div className={`relative ${frameClasses.outerClass}`}>
                <div className={frameClasses.innerClass}>
                  <SafeImage
                    src={img}
                    alt={`صورة ${idx + 1}`}
                    className={frameClasses.imgClass}
                  />
                </div>
                {idx === 0 && !single && (
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-flow-accent text-white text-[10px] font-semibold rounded">
                    الرئيسية
                  </span>
                )}
                {img.startsWith('blob:') && (
                  <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 bg-black/70 text-white text-[10px] rounded">
                    بانتظار الحفظ
                  </span>
                )}
              </div>
              <div className="p-1.5 flex items-center justify-between bg-flow-card border-t border-flow-border">
                {!single ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveImage(idx, -1)}
                      disabled={idx === 0}
                      aria-label="تقديم الترتيب"
                      className="p-1 text-flow-muted hover:text-flow-ink disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImage(idx, 1)}
                      disabled={idx === images.length - 1}
                      aria-label="تأخير الترتيب"
                      className="p-1 text-flow-muted hover:text-flow-ink disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[10px] text-flow-muted px-1">مختارة</span>
                )}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openCropExisting(idx)}
                    aria-label="تعديل أبعاد الصورة"
                    title="تعديل أبعاد الصورة"
                    className="p-1 text-flow-muted hover:text-flow-accent cursor-pointer"
                  >
                    <Crop className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    aria-label="حذف الصورة"
                    className="p-1 text-flow-muted hover:text-flow-danger cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ImageCropModal
        isOpen={cropModalOpen}
        onClose={closeCropModal}
        sourceFile={cropFile}
        sourceUrl={cropUrl}
        sourceOriginalName={cropOriginalName}
        onConfirm={handleConfirmCrop}
      />
    </div>
  );
}
