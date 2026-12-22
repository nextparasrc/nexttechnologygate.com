// GET /api/health: liveness for nginx/uptime monitoring. Also nudges the
// email worker, so mail queued before a restart goes out within one
// monitor interval even if no customer has visited the API since.
import type { APIRoute } from 'astro';
import { json } from '../../server/http';
import { getRuntime } from '../../server/runtime';

export const prerender = false;

export const GET: APIRoute = () => {
  try {
    const rt = getRuntime();
    rt.db.prepare('SELECT 1').get();
    rt.kick();
    return json(200, { ok: true });
  } catch (error) {
    console.error('[shop] health check failed', error);
    return json(503, { ok: false });
  }
};
