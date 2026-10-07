import { useSession } from '@tanstack/react-start/server';

type AdminSessionData = { ok?: boolean };

function sessionConfig() {
  const password = process.env['ADMIN_SESSION_SECRET'];
  if (!password) throw new Error('Admin access is not configured.');
  return {
    password,
    name: 'sca-console',
    maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, secure: true, sameSite: 'none' as const, partitioned: true, path: '/' },
  };
}

export function adminSession() {
  return useSession<AdminSessionData>(sessionConfig());
}

async function digest(value: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

/** Constant-time comparison of two strings via fixed-length digests. */
export async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Throws unless the caller holds a valid admin session; returns the privileged client. */
export async function requireAdmin() {
  const session = await adminSession();
  if (!session.data.ok) throw new Error('Unauthorized');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}
