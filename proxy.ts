import { type NextRequest, NextResponse } from 'next/server';
import {
  pageLanguage,
  pageLanguageCookie,
  pageLanguageHeader,
} from '@/lib/page-language';

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(
    pageLanguageHeader,
    pageLanguage(
      request.nextUrl.searchParams.get('lang') ??
        (request.nextUrl.pathname === '/'
          ? request.cookies.get(pageLanguageCookie)?.value
          : undefined),
    ),
  );
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/', '/cars/:path*', '/policies/:path*', '/reset-password'],
};
