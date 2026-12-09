'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { uploadOptimizedImageToCloudinary } from '../../utils/imageOptimizer';
import { sanitizeUrl } from '../../utils/sanitizer';

interface ImageUploaderFieldProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  single?: boolean;
  label?: string;
}

export function ImageUploaderField({
  images,
  onChange,
  single = false,
  label = 'صور المنتج',
}: ImageUploaderFieldProps) {
  const { getIdToken } = useAuth();
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setStatusMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('غير مصرح');

      const uploadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const res = await uploadOptimizedImageToCloudinary(files[i], token, 'flow flowers');
        if (res.url) {
          uploadedUrls.push(res.url);
          setStatusMsg('تم رفع الصورة وتحسينها بنجاح.');
        } else {
          setStatusMsg(res.error || 'تعذر حفظ الصورة، يرجى المحاولة مرة أخرى.');
        }
      }

      if (uploadedUrls.length > 0) {
        if (single) {
          onChange([uploadedUrls[0]]);
        } else {
          onChange([...images, ...uploadedUrls].slice(0, 10));
        }
      }
    } catch {
      setStatusMsg('تعذر ضغط أو رفع الصورة، تأكد من صلاحية الملف.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddUrl = () => {
    const clean = sanitizeUrl(urlInput, 600);
    if (!clean) {
      setStatusMsg('يرجى إدخال رابط صورة صحيح يبدأ بـ https:// أو /');
      return;
    }
    if (single) {
      onChange([clean]);
    } else {
      onChange([...images, clean].slice(0, 10));
    }
    setUrlInput('');
    setStatusMsg(null);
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
    onChange(images.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold text-flow-ink">{label}</label>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2 bg-flow-accent text-white text-xs font-semibold rounded-lg hover:bg-flow-accent-hover cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'جاري الرفع...' : 'رفع صورة'}</span>
          <input
            type="file"
            accept="image/*"
            multiple={!single}
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <div className="flex-1 min-w-[220px] flex items-center gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="أو الصق رابط صورة https://..."
            dir="ltr"
            className="flex-1 px-3 py-2 bg-flow-canvas border border-flow-border rounded-lg text-xs text-left"
          />
          <button
            type="button"
            disabled={!urlInput.trim() || uploading}
            onClick={handleAddUrl}
            className="inline-flex items-center gap-1 px-3 py-2 bg-flow-surface border border-flow-border text-xs font-semibold rounded-lg hover:border-flow-accent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة</span>
          </button>
        </div>
      </div>

      {statusMsg && <p className="text-xs text-flow-accent">{statusMsg}</p>}

      {/* Ordered Images Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {images.map((img, idx) => (
            <div
              key={`${img}-${idx}`}
              className="border border-flow-border rounded-lg overflow-hidden bg-flow-surface flex flex-col"
            >
              <div className="aspect-[4/3] relative">
                <SafeImage src={img} alt={`صورة ${idx + 1}`} className="w-full h-full object-cover" />
                {idx === 0 && !single && (
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-flow-accent text-white text-[10px] font-semibold rounded">
                    الرئيسية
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
          ))}
        </div>
      )}
    </div>
  );
}
