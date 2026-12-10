import crypto from 'node:crypto';

export const ALLOWED_CLOUDINARY_FOLDERS = [
  'flow-flowers',
  'flow-flowers/avatars',
] as const;

export const LEGACY_ALLOWED_PREFIXES = [
  'flow-flowers/',
  'flow flowers/',
] as const;

export function getCloudinaryCredentials() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  return {
    cloudName,
    apiKey,
    apiSecret,
    configured: Boolean(cloudName && apiKey && apiSecret),
  };
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto
    .createHash('sha1')
    .update(`${sorted}${apiSecret}`)
    .digest('hex');
}

function formatCurrentTimestamp(): string {
  const now = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}_${pad2(
    now.getHours()
  )}${pad2(now.getMinutes())}${pad2(now.getSeconds())}_${pad3(now.getMilliseconds())}`;
}

export function buildCloudinaryPublicId(
  rawFileName: string,
  ownerUidPrefix?: string
): string {
  const justName = (rawFileName || '').split(/[\\/]/).pop() || '';
  const withoutExt = justName.replace(/\.[^.]+$/, '');
  // Strip any previous timestamp tag if an image was re-cropped and re-uploaded
  const withoutOldTime = withoutExt.replace(/_(?:\d{8}_\d{6}_\d{3}|\d{10,13})$/, '');
  const sanitizedBase = withoutOldTime
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]/g, '')
    .replace(/_+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 60);

  const safeBase = sanitizedBase || 'image';
  const timeTag = formatCurrentTimestamp();
  const safePrefix = ownerUidPrefix
    ? `${ownerUidPrefix.replace(/[^a-zA-Z0-9_-]/g, '')}_`
    : '';

  return `${safePrefix}${safeBase}_${timeTag}`;
}

export function extractCloudinaryPublicId(
  rawUrl: string,
  cloudName: string
): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || !cloudName) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
      return null;
    }

    const encodedPrefix = `/${encodeURIComponent(cloudName)}/image/upload/`;
    const plainPrefix = `/${cloudName}/image/upload/`;

    let remainder = '';
    if (parsed.pathname.startsWith(encodedPrefix)) {
      remainder = parsed.pathname.slice(encodedPrefix.length);
    } else if (parsed.pathname.startsWith(plainPrefix)) {
      remainder = parsed.pathname.slice(plainPrefix.length);
    } else {
      return null;
    }

    const segments = remainder.split('/').filter(Boolean);
    if (segments.length === 0) return null;

    const versionIdx = segments.findIndex((seg) => /^v\d+$/.test(seg));
    let assetSegments =
      versionIdx >= 0 ? segments.slice(versionIdx + 1) : segments;

    if (versionIdx < 0) {
      while (
        assetSegments.length > 2 &&
        (assetSegments[0].includes(',') || /^[a-z]{1,3}_[^/]+$/.test(assetSegments[0]))
      ) {
        assetSegments = assetSegments.slice(1);
      }
    }

    if (assetSegments.length === 0) return null;

    const decodedPath = decodeURIComponent(assetSegments.join('/'));
    const publicId = decodedPath.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
    if (!publicId) return null;

    const isAllowedScope = LEGACY_ALLOWED_PREFIXES.some((prefix) =>
      publicId.startsWith(prefix)
    );
    return isAllowedScope ? publicId : null;
  } catch {
    return null;
  }
}
