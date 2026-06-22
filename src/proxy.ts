import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/vps/')) {
    const apiPath = request.nextUrl.pathname.replace('/api/vps/', '');
    const remoteUrl = new URL(`/${apiPath}${request.nextUrl.search}`, 'https://2a02-4780-7-43e7--1.sslip.io');

    const requestHeaders = new Headers(request.headers);
    const apiKey = process.env.API_SECRET_KEY || 'mk-voucher-secret-2026';
    requestHeaders.set('x-api-key', apiKey);

    return NextResponse.rewrite(remoteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: '/api/vps/:path*',
};
