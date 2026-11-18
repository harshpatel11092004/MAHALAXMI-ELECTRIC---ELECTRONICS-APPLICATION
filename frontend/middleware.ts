import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Allow client-side auth state validation via /auth/me and useAuthStore
  // to avoid cross-port cookie redirect loops between Next.js SSR server and NestJS backend.
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/signup'],
};
