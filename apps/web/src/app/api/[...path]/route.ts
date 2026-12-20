import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const API_BASE = (
  process.env.DRIFTGUARD_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:4000/api'
).replace(/\/+$/, '');

const DASHBOARD_API_KEY = process.env.DRIFTGUARD_DASHBOARD_API_KEY;

interface RouteContext {
  params: { path: string[] };
}

async function proxy(request: NextRequest, { params }: RouteContext): Promise<NextResponse> {
  const path = params.path.map((segment) => encodeURIComponent(segment)).join('/');
  const target = new URL(`${API_BASE}/${path}${request.nextUrl.search}`);

  const headers = new Headers({ accept: 'application/json' });
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);

  // The browser never sees this credential. It is injected server-side by the
  // Next.js proxy and sent only to the configured NestJS API.
  if (DASHBOARD_API_KEY) headers.set('x-api-key', DASHBOARD_API_KEY);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      cache: 'no-store',
    });

    const responseHeaders = new Headers();
    const responseContentType = response.headers.get('content-type');
    if (responseContentType) responseHeaders.set('content-type', responseContentType);

    return new NextResponse(await response.text(), {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'API proxy request failed';
    return NextResponse.json(
      { statusCode: 502, message: 'DriftGuard API is unavailable', error: message },
      { status: 502 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
