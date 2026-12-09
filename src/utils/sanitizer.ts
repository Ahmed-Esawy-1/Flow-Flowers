// Strict input sanitization to prevent XSS/script injection and enforce blueprint bounds

const HTML_TAG_REGEX = /<[^>]*>?/gm;
const SCRIPT_PROTOCOL_REGEX = /(javascript:|vbscript:|data:text\/html)/gi;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeText(input: string, maxLength = 200): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .replace(SCRIPT_PROTOCOL_REGEX, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultiline(input: string, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .replace(SCRIPT_PROTOCOL_REGEX, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizePhone(input: string): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[^\d+\-\s]/g, '').trim().slice(0, 30);
}

export function sanitizeUrl(input: string, maxLength = 600): string {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim().slice(0, maxLength);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.replace(/[<>"'`]/g, '');
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, maxLength);
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(id);
}
