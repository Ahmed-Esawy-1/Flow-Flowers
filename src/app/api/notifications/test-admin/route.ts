import { NextResponse } from 'next/server';
import {
  requireAdminOrOwnerUser,
  verifyFirebaseBearerRequest,
} from '@/src/lib/server/auth';
import {
  readTelegramEnv,
  sendTelegramOrderAlert,
} from '@/src/lib/server/telegramAlert';

function resolveRequestOrigin(req: Request): string {
  const proto = req.headers.get('x-forwarded-proto') || 'http';
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  const authResult = await verifyFirebaseBearerRequest(req);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const roleCheck = requireAdminOrOwnerUser(authResult.user);
  if (!roleCheck.ok) {
    return NextResponse.json({ error: roleCheck.error }, { status: roleCheck.status });
  }

  try {
    const env = readTelegramEnv();
    const origin = resolveRequestOrigin(req);
    const result = await sendTelegramOrderAlert(
      env,
      {
        orderCode: 'TEST-FLOW',
        customerName: authResult.user.email || 'مدير المتجر',
        phone: '01000000000',
        governorateName: 'القاهرة',
        total: 1250,
        itemCount: 1,
        paymentMethod: 'cod',
      },
      origin
    );

    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { error: 'Failed sending test alert' },
      { status: 500 }
    );
  }
}
