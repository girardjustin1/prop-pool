/**
 * Live sync for the prototype (dev server only): one shared card state that every open phone
 * and tab sees at once. Changes are pushed with Server-Sent Events the moment they land, so a
 * locked card shows as locked on every screen in well under a second; no polling needed.
 *
 *   GET  /api/live         → { version, state }
 *   POST /api/live         { base, state, from, force? } → { version } | 409 { version, state }
 *   GET  /api/live/events  → event stream: { version, state, from } on every change,
 *                            { type: 'presence', clients } as devices come and go
 *
 * A write must name the version it was based on; a stale write gets 409 and the latest state,
 * and the client replays its action on top (so "lock" wins over a pick sent a moment later).
 * State lives in memory: restarting the dev server starts a fresh demo. This stands in for
 * Supabase Realtime until Supabase is hooked up; nothing leaves the local network.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

export function liveSync(): Plugin {
  let version = 0;
  let state: unknown = null;
  const clients = new Set<ServerResponse>();

  const send = (res: ServerResponse, data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const broadcast = (data: unknown) => clients.forEach((c) => send(c, data));
  const presence = () => broadcast({ type: 'presence', clients: clients.size });
  const json = (res: ServerResponse, code: number, body: unknown) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
  };
  const readBody = (req: IncomingMessage) =>
    new Promise<string>((resolve, reject) => {
      let raw = '';
      req.on('data', (c) => { raw += c; if (raw.length > 5_000_000) reject(new Error('too large')); });
      req.on('end', () => resolve(raw));
      req.on('error', reject);
    });

  return {
    name: 'prop-pool-live-sync',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/live/events', (req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        send(res, { version, state, from: 'server' });
        clients.add(res);
        presence();
        // A comment line every 15 s keeps phones' connections from being dropped as idle.
        const beat = setInterval(() => res.write(': ping\n\n'), 15_000);
        req.on('close', () => {
          clearInterval(beat);
          clients.delete(res);
          presence();
        });
      });

      server.middlewares.use('/api/live', async (req, res, next) => {
        if (req.url && req.url !== '/' && !req.url.startsWith('/?')) return next();
        if (req.method === 'GET') return json(res, 200, { version, state, clients: clients.size });
        if (req.method !== 'POST') return json(res, 405, { error: 'GET or POST' });
        try {
          const body = JSON.parse(await readBody(req)) as { base: number; state: unknown; from: string; force?: boolean };
          if (!body.force && body.base !== version) return json(res, 409, { version, state });
          version += 1;
          state = body.state;
          broadcast({ version, state, from: body.from });
          return json(res, 200, { version });
        } catch (e) {
          return json(res, 400, { error: String(e) });
        }
      });
    },
  };
}
