import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // 1. API Proxy Logic (formerly in proxy.ts)
  if (pathname.startsWith('/api/')) {
    const remoteUrl = new URL(
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      'https://187-127-234-201.nip.io'
    );

    const requestHeaders = new Headers(request.headers);
    const apiKey = process.env.API_SECRET_KEY || 'mk-voucher-secret-2026';
    requestHeaders.set('x-api-key', apiKey);

    return NextResponse.rewrite(remoteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 2. Authentication & Session Validation
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  const isPublicPath = pathname === '/login' || pathname === '/unapproved' || pathname === '/plans';

  // Allow static assets and auth callback routes directly
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/auth') ||
    pathname === '/favicon.ico' ||
    pathname === '/manifest.json' ||
    pathname === '/icon-192.png' ||
    pathname === '/icon-512.png'
  ) {
    return response;
  }

  if (!user && !isPublicPath) {
    // If not authenticated and trying to access a protected dashboard route, redirect to login
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (user && pathname === '/login') {
    // If authenticated and trying to visit login, redirect to dashboard landing page
    return NextResponse.redirect(new URL('/', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Files with extensions (svg, png, jpg, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
