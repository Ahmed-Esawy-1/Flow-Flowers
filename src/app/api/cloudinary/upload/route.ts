import { NextResponse } from 'next/server';
import { verifyFirebaseBearerRequest } from '@/src/lib/server/auth';
import {
  buildCloudinaryPublicId,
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
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const folderInput =
    typeof body.folder === 'string' ? body.folder : 'flow-flowers';
  const isAvatarUpload = folderInput === 'flow-flowers/avatars';

  if (!isAvatarUpload && user.role !== 'owner' && user.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Admin or Owner role required to upload media' },
      { status: 403 }
    );
  }

  const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
  const dataMatch = dataUrl.match(
    /^data:image\/(webp|jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/
  );
  if (!dataMatch) {
    return NextResponse.json(
      { error: 'Invalid image payload format; expected compressed WebP/image data URL' },
      { status: 400 }
    );
  }

  if (dataUrl.length > 6 * 1024 * 1024) {
    return NextResponse.json({ error: 'Image size exceeds 6MB limit' }, { status: 413 });
  }

  const safeFolder = isAvatarUpload ? 'flow-flowers/avatars' : 'flow-flowers';
  const rawFileName = typeof body.fileName === 'string' ? body.fileName : 'image';
  const publicId = buildCloudinaryPublicId(
    rawFileName,
    isAvatarUpload ? user.uid : undefined
  );

  const creds = getCloudinaryCredentials();

  if (!creds.configured) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'خدمة Cloudinary غير مفعّلة على السيرفر. يرجى ضبط متغيرات CLOUDINARY_CLOUD_NAME وCLOUDINARY_API_KEY وCLOUDINARY_API_SECRET في إعدادات البيئة.',
      },
      { status: 503 }
    );
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams(
      { folder: safeFolder, public_id: publicId, timestamp },
      creds.apiSecret
    );

    const form = new FormData();
    form.append('file', dataUrl);
    form.append('api_key', creds.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', safeFolder);
    form.append('public_id', publicId);
    form.append('signature', signature);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloudName)}/image/upload`,
      { method: 'POST', body: form }
    );

    const uploadData = (await uploadRes.json()) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    };

    if (!uploadRes.ok || !uploadData.secure_url) {
      return NextResponse.json(
        {
          configured: true,
          error: uploadData.error?.message || 'Cloudinary upload failed',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      configured: true,
      url: uploadData.secure_url,
      publicId: uploadData.public_id,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to upload image to Cloudinary' },
      { status: 500 }
    );
  }
}
