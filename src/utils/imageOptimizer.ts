// Client-side proportional dimension scaling, 78% quality compression, and WebP conversion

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

    // Proportional dimension calculation preserving exact aspect ratio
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

    // Convert to WebP with 78% quality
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
  folder: 'flow flowers' | 'flow flowers/avatars' = 'flow flowers'
): Promise<{
  url: string | null;
  configured: boolean;
  stats: OptimizedImageResult;
  error?: string;
}> {
  const stats = await compressImageToWebP(
    file,
    folder === 'flow flowers/avatars' ? 512 : 1200,
    0.78
  );

  const response = await fetch('/api/cloudinary/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      dataUrl: stats.dataUrl,
      folder: folder === 'flow flowers/avatars' ? 'flow flowers/avatars' : 'flow flowers',
    }),
  });

  const result = (await response.json()) as {
    configured?: boolean;
    url?: string;
    error?: string;
  };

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
