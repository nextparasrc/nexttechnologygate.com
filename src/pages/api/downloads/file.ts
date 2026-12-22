// GET /api/downloads/file?ticket=…: streams a purchased file. The ticket
// is single-use and short-lived, issued by POST /api/downloads.
import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { APIRoute } from 'astro';
import { clientIp, userAgent } from '../../../server/http';
import { redeemTicket } from '../../../server/orders/downloads';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  epub: 'application/epub+zip',
  zip: 'application/zip',
};

const gone = () =>
  new Response('This download link has expired. Please go back and press Download again.\n', {
    status: 410,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export const GET: APIRoute = ({ request, url, clientAddress }) => {
  try {
    const rt = getRuntime();
    const ip = clientIp(request, clientAddress, rt.env.TRUST_PROXY === '1');
    const result = redeemTicket(url.searchParams.get('ticket'), { ip, ua: userAgent(request) }, rt.orderDeps);
    if (!result.ok) return gone();

    const { size } = statSync(result.path);
    const ext = result.filename.split('.').pop()?.toLowerCase() ?? '';
    const body = Readable.toWeb(createReadStream(result.path)) as ReadableStream<Uint8Array>;
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': TYPES[ext] ?? 'application/octet-stream',
        'Content-Length': String(size),
        'Content-Disposition': `attachment; filename="${result.filename.replace(/"/g, '')}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('[shop] GET /api/downloads/file failed', error);
    return new Response('Download failed. Please try again.\n', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
};
