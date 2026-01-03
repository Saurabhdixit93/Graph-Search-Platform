import { NextRequest, NextResponse } from 'next/server';
import { registerUser } from '@/lib/services/auth';

export async function POST(request: NextRequest) {
  try {
    const { email, password, name, orgName } = await request.json();

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Email, password, and name are required' },
        { status: 400 }
      );
    }

    const result = await registerUser(email, password, name, orgName);

    const response = NextResponse.json({
      user: result.user,
      message: 'Registration successful',
    });

    response.cookies.set('token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
