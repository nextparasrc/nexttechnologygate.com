// Request/response helpers shared by the API routes.

const MAX_USER_AGENT = 512;

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

/**
 * CSRF defence for state-changing JSON endpoints: the request must come
 * from our own pages. Browsers always send Origin on cross-origin POSTs;
 * Sec-Fetch-Site is the fallback for same-origin requests without it.
 */
export function isSameOrigin(request: Request, siteOrigin: string): boolean {
  const origin = request.headers.get('origin');
  if (origin) return origin === siteOrigin;
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

export class BodyError extends Error {
  readonly status: 400 | 413 | 415;
  constructor(status: 400 | 413 | 415, message: string) {
    super(message);
    this.status = status;
  }
}

/** Parses a JSON request body with a content-type check and a size cap. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) throw new BodyError(415, 'Expected application/json');
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) throw new BodyError(413, 'Body too large');
  const text = await request.text();
  if (Buffer.byteLength(text) > maxBytes) throw new BodyError(413, 'Body too large');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new BodyError(400, 'Malformed JSON');
  }
}

/**
 * The client's IP. Behind nginx (TRUST_PROXY=1) it comes from X-Real-IP,
 * which nginx overwrites; otherwise from the socket. Never from
 * X-Forwarded-For, which the client controls.
 */
export function clientIp(request: Request, socketAddress: string | undefined, trustProxy: boolean): string | null {
  if (trustProxy) {
    const real = request.headers.get('x-real-ip')?.trim();
    if (real) return real.slice(0, 64);
  }
  return socketAddress?.slice(0, 64) ?? null;
}

export function userAgent(request: Request): string | null {
  return request.headers.get('user-agent')?.slice(0, MAX_USER_AGENT) ?? null;
}
