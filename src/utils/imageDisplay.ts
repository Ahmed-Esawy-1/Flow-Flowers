import type { ImageFit, ImageShape } from '../types';

export const IMAGE_SHAPE_OPTIONS: Array<{
  value: ImageShape;
  label: string;
}> = [
  { value: 'auto', label: 'أبعاد الصورة نفسها' },
  { value: 'landscape', label: 'أفقي (4:3)' },
  { value: 'square', label: 'مربع (1:1)' },
  { value: 'portrait', label: 'طولي (3:4)' },
  { value: 'wide', label: 'عريض (16:9)' },
];

export const IMAGE_FIT_OPTIONS: Array<{
  value: ImageFit;
  label: string;
}> = [
  { value: 'cover', label: 'ملء الإطار (تلقائي)' },
  { value: 'contain', label: 'عرض الصورة كاملة بدون قص' },
];

export function resolveImageShape(shape?: string): ImageShape {
  if (
    shape === 'auto' ||
    shape === 'square' ||
    shape === 'portrait' ||
    shape === 'wide'
  ) {
    return shape;
  }
  return 'landscape';
}

export function resolveImageFit(fit?: ImageFit): ImageFit {
  return fit === 'contain' ? 'contain' : 'cover';
}

export function getImageAspectClass(shape?: ImageShape): string {
  switch (resolveImageShape(shape)) {
    case 'auto':
      return '';
    case 'square':
      return 'aspect-square';
    case 'portrait':
      return 'aspect-[3/4]';
    case 'wide':
      return 'aspect-[16/9]';
    case 'landscape':
    default:
      return 'aspect-[4/3]';
  }
}

export function getImageFitClass(fit?: ImageFit): string {
  return resolveImageFit(fit) === 'contain'
    ? 'object-contain p-2 bg-flow-surface'
    : 'object-cover';
}

export function getImageFrameClasses(shape?: ImageShape, fit?: ImageFit): {
  outerClass: string;
  innerClass: string;
  imgClass: string;
} {
  const safeShape = resolveImageShape(shape);
  const safeFit = resolveImageFit(fit);

  if (safeShape === 'auto') {
    return {
      outerClass: 'w-full bg-flow-surface overflow-hidden',
      innerClass: 'w-full overflow-hidden',
      imgClass:
        safeFit === 'contain'
          ? 'w-full h-auto max-h-[520px] object-contain p-2 bg-flow-surface mx-auto'
          : 'w-full h-auto object-cover',
    };
  }

  return {
    outerClass: `${getImageAspectClass(safeShape)} w-full bg-flow-surface overflow-hidden`,
    innerClass: 'w-full h-full overflow-hidden',
    imgClass: `w-full h-full ${getImageFitClass(safeFit)}`,
  };
}
