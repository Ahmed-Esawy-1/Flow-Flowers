import { NextResponse } from 'next/server';
import {
  requireAdminOrOwnerUser,
  verifyFirebaseBearerRequest,
} from '@/src/lib/server/auth';

export async function GET(req: Request) {
  const authResult = await verifyFirebaseBearerRequest(req);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  const roleCheck = requireAdminOrOwnerUser(authResult.user);
  if (!roleCheck.ok) {
    return NextResponse.json({ error: roleCheck.error }, { status: roleCheck.status });
  }

  return NextResponse.json({
    authorized: true,
    role: authResult.user.role,
    email: authResult.user.email,
  });
}
