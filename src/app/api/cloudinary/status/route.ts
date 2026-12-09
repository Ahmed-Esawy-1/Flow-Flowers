import { NextResponse } from 'next/server';
import { verifyFirebaseBearerRequest } from '@/src/lib/server/auth';
import { getCloudinaryCredentials } from '@/src/lib/server/cloudinary';

export async function GET(req: Request) {
  const authResult = await verifyFirebaseBearerRequest(req);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const { configured, cloudName } = getCloudinaryCredentials();
  return NextResponse.json({
    configured,
    cloudName: configured ? cloudName : null,
  });
}
