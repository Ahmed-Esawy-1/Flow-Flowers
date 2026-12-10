import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from '../../../firebase-applet-config.json';
import { BOOTSTRAPPED_OWNER_EMAILS } from '../../config/ownerEmails';

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: 'owner' | 'admin' | 'user';
}

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

async function fetchUserRoleFromFirestore(
  uid: string,
  bearerToken: string
): Promise<'owner' | 'admin' | 'user'> {
  try {
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${bearerToken}` },
      cache: 'no-store',
    });
    if (!res.ok) return 'user';

    const doc = (await res.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    const roleVal = doc?.fields?.role?.stringValue;
    if (roleVal === 'owner' || roleVal === 'admin') {
      return roleVal;
    }
    return 'user';
  } catch {
    return 'user';
  }
}

export type VerifyAuthResult =
  | { ok: true; user: VerifiedUser; status?: number; error?: string }
  | { ok: false; user?: VerifiedUser; status: number; error: string };

export type RoleCheckResult =
  | { ok: true; status?: number; error?: string }
  | { ok: false; status: number; error: string };

export async function verifyFirebaseBearerRequest(
  req: Request
): Promise<VerifyAuthResult> {
  try {
    const customToken = (req.headers.get('x-firebase-auth') || '').trim();
    const authHeader = req.headers.get('authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

    const token = customToken || bearerToken;
    if (!token) {
      return { ok: false, status: 401, error: 'Missing authentication token' };
    }

    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${firebaseConfig.projectId}`,
      audience: firebaseConfig.projectId,
    });

    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = Boolean(payload.email_verified);

    if (!uid) {
      return { ok: false, status: 401, error: 'Invalid user subject' };
    }

    let role: 'owner' | 'admin' | 'user' = 'user';
    if (emailVerified && BOOTSTRAPPED_OWNER_EMAILS.includes(email.toLowerCase())) {
      role = 'owner';
    } else if (emailVerified) {
      role = await fetchUserRoleFromFirestore(uid, token);
    }

    return {
      ok: true,
      user: { uid, email, emailVerified, role },
    };
  } catch {
    return { ok: false, status: 401, error: 'Unauthorized or expired token' };
  }
}

export function requireAdminOrOwnerUser(user: VerifiedUser): RoleCheckResult {
  if (!user.emailVerified) {
    return {
      ok: false,
      status: 403,
      error: 'Email verification required for admin operations',
    };
  }
  if (user.role !== 'owner' && user.role !== 'admin') {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: Admin or Owner role required',
    };
  }
  return { ok: true };
}
