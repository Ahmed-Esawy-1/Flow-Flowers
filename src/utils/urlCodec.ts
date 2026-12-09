// URL-safe identifier encoding/obfuscation so raw internal IDs are never exposed directly in URLs

const SALT_KEY = 'FLW92';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function computeChecksum(value: string): string {
  let hash = 2166136261;
  const full = `${SALT_KEY}:${value}`;
  for (let i = 0; i < full.length; i++) {
    hash ^= full.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 4);
}

export function encodeSecureId(rawId: string): string {
  const clean = rawId.trim();
  const payload = `${clean}.${computeChecksum(clean)}`;
  return toBase64Url(payload);
}

export function decodeSecureId(token: string): string | null {
  try {
    if (!token || token.length > 256) return null;
    const decoded = fromBase64Url(token);
    const dotIndex = decoded.lastIndexOf('.');
    if (dotIndex <= 0) return null;
    const rawId = decoded.slice(0, dotIndex);
    const sig = decoded.slice(dotIndex + 1);
    if (computeChecksum(rawId) !== sig) return null;
    if (!/^[a-zA-Z0-9_\-]+$/.test(rawId)) return null;
    return rawId;
  } catch {
    return null;
  }
}
