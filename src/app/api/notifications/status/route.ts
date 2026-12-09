import { NextResponse } from 'next/server';
import { isTelegramConfigured, readTelegramEnv } from '@/src/lib/server/telegramAlert';

export async function GET() {
  const env = readTelegramEnv();
  return NextResponse.json({
    telegramConfigured: isTelegramConfigured(env),
  });
}
