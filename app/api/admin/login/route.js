import { NextResponse } from 'next/server';
import {
  verifyAdminCredentials,
  signAdminToken,
  getAdminCookieOptions,
} from '@/lib/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const username = String(body.username || '');
    const password = String(body.password || '');

    if (!username.trim() || !password) {
      return NextResponse.json(
        { error: 'Please enter both Admin ID and Password.' },
        { status: 400 }
      );
    }

    const isValid = verifyAdminCredentials(username, password);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Incorrect Admin ID or Password.' },
        { status: 401 }
      );
    }

    const token = await signAdminToken(username.trim());
    const response = NextResponse.json({ authenticated: true }, { status: 200 });
    response.cookies.set({
      ...getAdminCookieOptions(),
      value: token,
    });

    return response;
  } catch (error) {
    console.error('POST /api/admin/login error:', error);
    return NextResponse.json(
      { error: 'Login failed. Please check server environment settings.' },
      { status: 500 }
    );
  }
}
