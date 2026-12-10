import { NextResponse } from 'next/server';
import { verifyFirebaseBearerRequest } from '@/src/lib/server/auth';
import {
  extractCloudinaryPublicId,
  getCloudinaryCredentials,
  signCloudinaryParams,
} from '@/src/lib/server/cloudinary';

export async function POST(req: Request) {
  const authResult = await verifyFirebaseBearerRequest(req);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const user = authResult.user;
  if (!user.emailVerified) {
    return NextResponse.json(
      { error: 'Email verification required' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const rawUrls = Array.isArray(body.urls) ? body.urls : [];
  const urls = rawUrls
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, 20);

  if (urls.length === 0) {
    return NextResponse.json({ ok: true, deleted: 0 });
  }

  const creds = getCloudinaryCredentials();
  if (!creds.configured) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }

  const isAdmin = user.role === 'owner' || user.role === 'admin';
  const publicIds: string[] = [];

  for (const url of urls) {
    const publicId = extractCloudinaryPublicId(url, creds.cloudName);
    if (!publicId) continue;

    if (!isAdmin) {
      const ownPrefixA = `flow-flowers/avatars/${user.uid}_`;
      const ownPrefixB = `flow flowers/avatars/${user.uid}_`;
      if (!publicId.startsWith(ownPrefixA) && !publicId.startsWith(ownPrefixB)) {
        return NextResponse.json(
          { error: 'Forbidden: Cannot delete media belonging to another account' },
          { status: 403 }
        );
      }
    }

    if (!publicIds.includes(publicId)) {
      publicIds.push(publicId);
    }
  }

  if (publicIds.length === 0) {
    return NextResponse.json({ ok: true, deleted: 0 });
  }

  let deletedCount = 0;
  for (const publicId of publicIds) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = signCloudinaryParams(
        { invalidate: 'true', public_id: publicId, timestamp },
        creds.apiSecret
      );

      const form = new FormData();
      form.append('public_id', publicId);
      form.append('api_key', creds.apiKey);
      form.append('timestamp', String(timestamp));
      form.append('invalidate', 'true');
      form.append('signature', signature);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloudName)}/image/destroy`,
        { method: 'POST', body: form }
      );
      if (res.ok) {
        const data = (await res.json()) as { result?: string };
        if (data.result === 'ok' || data.result === 'not found') {
          deletedCount += 1;
        }
      }
    } catch {
      // Continue deleting remaining images
    }
  }

  return NextResponse.json({
    ok: true,
    deleted: deletedCount,
    attempted: publicIds.length,
  });
}
