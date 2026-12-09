import { NextResponse } from 'next/server';
import {
  checkNewOrderAlertRateLimit,
  cleanAlertText,
  readTelegramEnv,
  sendTelegramOrderAlert,
} from '@/src/lib/server/telegramAlert';

function resolveRequestOrigin(req: Request): string {
  const proto = req.headers.get('x-forwarded-proto') || 'http';
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  try {
    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const orderCode = cleanAlertText(body.orderCode, 40);
    const customerName = cleanAlertText(body.customerName, 80);
    const governorateName = cleanAlertText(body.governorateName, 60);
    if (!orderCode || !customerName) {
      return NextResponse.json(
        { error: 'Invalid order notification payload' },
        { status: 400 }
      );
    }

    const forwardedFor = req.headers.get('x-forwarded-for') || '';
    const clientIp =
      forwardedFor.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!checkNewOrderAlertRateLimit(clientIp, orderCode)) {
      return NextResponse.json({ ok: true, sent: false, rateLimited: true });
    }

    const env = readTelegramEnv();
    const origin = resolveRequestOrigin(req);
    const result = await sendTelegramOrderAlert(
      env,
      {
        orderCode,
        customerName,
        phone: cleanAlertText(body.phone, 30),
        governorateName,
        total: Number(body.total) || 0,
        itemCount: Number(body.itemCount) || 1,
        paymentMethod: cleanAlertText(body.paymentMethod, 20),
      },
      origin
    );

    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { error: 'Failed dispatching order alert' },
      { status: 500 }
    );
  }
}
