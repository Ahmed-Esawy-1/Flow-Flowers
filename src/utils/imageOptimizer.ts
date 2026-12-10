// Client-side proportional dimension scaling, 78% quality compression, WebP conversion,
// deferred Cloudinary upload on save, and Cloudinary deletion helper.

export type CloudinaryFolder = 'flow-flowers' | 'flow-flowers/avatars';

export interface OptimizedImageResult {
  dataUrl: string;
  originalWidth: number;
  originalHeight: number;
  newWidth: number;
  newHeight: number;
  aspectRatio: number;
  originalBytes: number;
  compressedBytes: number;
}

interface PendingImageEntry {
  file: File;
  originalName: string;
}

const pendingFilesRegistry = new Map<string, PendingImageEntry>();

export function registerPendingImageFile(file: File, originalName?: string): string {
  const blobUrl = URL.createObjectURL(file);
  pendingFilesRegistry.set(blobUrl, {
    file,
    originalName: (originalName || file.name || 'image').trim(),
  });
  return blobUrl;
}

export function getPendingImageFile(url: string): PendingImageEntry | undefined {
  return pendingFilesRegistry.get(url);
}

export function revokePendingImageUrl(url: string): void {
  if (!url.startsWith('blob:')) return;
  if (pendingFilesRegistry.has(url)) {
    pendingFilesRegistry.delete(url);
  }
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke failures
  }
}

export function extractOriginalNameFromUrl(url: string): string {
  try {
    const cleanPath = decodeURIComponent(new URL(url).pathname);
    const filePart = cleanPath.split('/').pop() || 'image';
    const noExt = filePart.replace(/\.[^.]+$/, '');
    const strippedTime = noExt.replace(/_(?:\d{8}_\d{6}_\d{3}|\d{10,13})$/, '');
    return strippedTime || 'image';
  } catch {
    return 'image';
  }
}

export function isCloudinaryUrl(url?: string | null): boolean {
  if (typeof url !== 'string') return false;
  return url.trim().startsWith('https://res.cloudinary.com/');
}

export async function compressImageToWebP(
  file: File,
  maxDimension = 1200,
  quality = 0.78
): Promise<OptimizedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
      el.src = imageUrl;
    });

    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;
    const aspectRatio = originalWidth / Math.max(1, originalHeight);

    let newWidth = originalWidth;
    let newHeight = originalHeight;

    if (originalWidth > maxDimension || originalHeight > maxDimension) {
      if (aspectRatio >= 1) {
        newWidth = maxDimension;
        newHeight = Math.round(maxDimension / aspectRatio);
      } else {
        newHeight = maxDimension;
        newWidth = Math.round(maxDimension * aspectRatio);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, newWidth);
    canvas.height = Math.max(1, newHeight);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة معالج الصور');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/webp', quality);
    const base64Length = dataUrl.split(',')[1]?.length || 0;
    const compressedBytes = Math.round((base64Length * 3) / 4);

    return {
      dataUrl,
      originalWidth,
      originalHeight,
      newWidth: canvas.width,
      newHeight: canvas.height,
      aspectRatio,
      originalBytes: file.size,
      compressedBytes,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function uploadOptimizedImageToCloudinary(
  file: File,
  idToken: string,
  folder: CloudinaryFolder = 'flow-flowers',
  originalName?: string
): Promise<{
  url: string | null;
  configured: boolean;
  stats: OptimizedImageResult;
  error?: string;
}> {
  const stats = await compressImageToWebP(
    file,
    folder === 'flow-flowers/avatars' ? 512 : 1200,
    0.78
  );

  const response = await fetch('/api/cloudinary/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Firebase-Auth': idToken,
    },
    body: JSON.stringify({
      dataUrl: stats.dataUrl,
      folder,
      fileName: originalName || file.name || 'image',
    }),
  });

  const rawText = await response.text();
  let result: {
    configured?: boolean;
    url?: string;
    error?: string;
  } = {};

  if (rawText) {
    try {
      result = JSON.parse(rawText) as typeof result;
    } catch {
      const looksLikeHtml = rawText.trim().startsWith('<');
      const htmlTitleMatch = looksLikeHtml ? rawText.match(/<title[^>]*>([^<]+)<\/title>/i) : null;
      const htmlHint = htmlTitleMatch?.[1]?.trim() ? ` (${htmlTitleMatch[1].trim()})` : '';
      return {
        url: null,
        configured: false,
        stats,
        error:
          response.status === 413
            ? 'حجم الصورة بعد الضغط ما زال كبيراً على السيرفر؛ يرجى اختيار صورة أصغر.'
            : looksLikeHtml
              ? `تعذر رفع الصورة: أعاد السيرفر أو المعاينة صفحة HTML${htmlHint} بدلاً من JSON (HTTP ${response.status}). جرّب فتح المعاينة في تبويب مستقل أو التحقق من إعدادات البيئة.`
              : `تعذر قراءة استجابة السيرفر أثناء رفع الصورة (HTTP ${response.status}).`,
      };
    }
  }

  if (!response.ok) {
    return {
      url: null,
      configured: Boolean(result.configured),
      stats,
      error: result.error || 'تعذر حفظ الصورة، يرجى المحاولة مرة أخرى',
    };
  }

  return {
    url: result.url || null,
    configured: Boolean(result.configured),
    stats,
    error: result.error,
  };
}

export async function resolvePendingImagesForSave(
  images: string[],
  idToken: string,
  folder: CloudinaryFolder = 'flow-flowers'
): Promise<{
  resolvedUrls: string[];
  newlyUploadedUrls: string[];
  pendingBlobUrls: string[];
}> {
  const resolvedUrls: string[] = [];
  const newlyUploadedUrls: string[] = [];
  const pendingBlobUrls: string[] = [];

  for (const imgUrl of images) {
    if (!imgUrl) continue;
    if (!imgUrl.startsWith('blob:')) {
      resolvedUrls.push(imgUrl);
      continue;
    }

    const pending = getPendingImageFile(imgUrl);
    if (!pending) {
      throw new Error('تعذر العثور على ملف إحدى الصور المختارة، يرجى إعادة اختيارها');
    }

    const res = await uploadOptimizedImageToCloudinary(
      pending.file,
      idToken,
      folder,
      pending.originalName
    );
    if (!res.url) {
      if (newlyUploadedUrls.length > 0) {
        await deleteCloudinaryImages(newlyUploadedUrls, idToken);
      }
      throw new Error(res.error || 'تعذر رفع الصورة إلى Cloudinary');
    }

    resolvedUrls.push(res.url);
    newlyUploadedUrls.push(res.url);
    pendingBlobUrls.push(imgUrl);
  }

  return { resolvedUrls, newlyUploadedUrls, pendingBlobUrls };
}

export async function deleteCloudinaryImages(
  urls: string[],
  idToken: string
): Promise<void> {
  const cloudinaryUrls = Array.from(
    new Set(urls.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(isCloudinaryUrl))
  );
  if (cloudinaryUrls.length === 0 || !idToken) return;

  try {
    await fetch('/api/cloudinary/delete', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Firebase-Auth': idToken,
      },
      body: JSON.stringify({ urls: cloudinaryUrls }),
    });
  } catch {
    // Best-effort cleanup; do not block primary operation
  }
}
