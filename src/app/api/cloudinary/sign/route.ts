import { NextResponse } from 'next/server';
import { verifyFirebaseBearerRequest } from '@/src/lib/server/auth';
import {
  getCloudinaryCredentials,
  signCloudinaryParams,
} from '@/src/lib/server/cloudinary';

export async function POST(req: Request) {
  const authResult = await verifyFirebaseBearerRequest(req);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const user = authResult.user;
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const requestedFolder =
    typeof body.folder === 'string' ? body.folder : 'flow flowers';
  const isAvatarUpload = requestedFolder === 'flow flowers/avatars';

  if (!isAvatarUpload && user.role !== 'owner' && user.role !== 'admin') {
    return NextResponse.json(
      { error: 'Only admins can sign product media uploads' },
      { status: 403 }
    );
  }

  const creds = getCloudinaryCredentials();
  if (!creds.configured) {
    return NextResponse.json({ configured: false });
  }

  const safeFolder = isAvatarUpload ? 'flow flowers/avatars' : 'flow flowers';
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    { folder: safeFolder, timestamp },
    creds.apiSecret
  );

  return NextResponse.json({
    configured: true,
    cloudName: creds.cloudName,
    apiKey: creds.apiKey,
    timestamp,
    folder: safeFolder,
    signature,
  });
}
