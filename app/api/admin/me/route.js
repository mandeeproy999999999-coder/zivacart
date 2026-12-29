import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAdminSession();
  const isAdmin = Boolean(session);
  return NextResponse.json({
    isAdmin,
    authenticated: isAdmin,
    username: session?.username || null,
  });
}
