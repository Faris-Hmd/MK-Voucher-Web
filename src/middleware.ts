import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Only intercept requests destined for our virtual /api/vps route
  if (request.nextUrl.pathname.startsWith('/api/vps/')) {
    // Determine the path after /api/vps/
    const apiPath = request.nextUrl.pathname.replace('/api/vps/', '');
    
    // Construct the remote VPS URL without duplicating the /api prefix
    const remoteUrl = new URL(`/${apiPath}${request.nextUrl.search}`, 'https://187-127-234-201.nip.io');

    // Clone the original request headers
    const requestHeaders = new Headers(request.headers);
    
    // Inject the secret API key from our environment variables
    const apiKey = process.env.API_SECRET_KEY || 'mk-voucher-secret-2026';
    requestHeaders.set('x-api-key', apiKey);

    // Rewrite the request to the remote VPS
    return NextResponse.rewrite(remoteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }
  
  return NextResponse.next();
}

// Ensure middleware only runs on specific paths for performance
export const config = {
  matcher: '/api/vps/:path*',
};
