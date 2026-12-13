import { isIP } from 'node:net';

// This service listens on loopback behind Caddy. Never trust a visitor's
// leftmost X-Forwarded-For value or use it to allocate arbitrary map keys.
export function clientAddress(req) {
  const address = req.socket.remoteAddress || '';
  if (['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)) {
    const last = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim();
    if (isIP(last)) return last;
  }
  return address;
}

const budgets = {
  covers: [120, 4],
  playlist: [24, 0.5],
  view: [12, 0.2],
  invalid: [30, 1]
};

export function budgetFor(path) {
  if (path === '/api/pageview') return 'view';
  if (path === '/api/playlist') return 'playlist';
  if (/^\/api\/covers\/\d{1,20}$/.test(path)) return 'covers';
  if (path.startsWith('/api/')) return 'invalid';
}

// Burst capacity allows a whole cover collection at entry. State is bounded,
// expires after inactivity, and is never written to disk or included in logs.
export function createLimiter(maxKeys = 8192) {
  const clients = new Map();
  return (group, address, now = performance.now()) => {
    if (!group) return true;
    const [capacity, rate] = budgets[group];
    const key = group + '|' + address;
    const prev = clients.get(key);
    const available = prev ? Math.min(capacity, prev.left + (now - prev.at) * rate / 1000) : capacity;
    while (clients.size) {
      const [first, entry] = clients.entries().next().value;
      if (entry.at > now - 120000 && (clients.size < maxKeys || prev)) break;
      clients.delete(first);
    }
    clients.delete(key);
    clients.set(key, { left: Math.max(0, available >= 1 ? available - 1 : available), at: now });
    return available >= 1;
  };
}

const domains = ['yueb1ng.com', 'www.yueb1ng.com'];
const pages = new Set(['/', '/share', '/share/', '/404.html', '/500.html']);
const noCache = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
export function analytics(id, send = fetch) {
  const enabled = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id || '');
  return {
    config() {
      return enabled ? {enabled, domains, relay: '/api/pageview'} : {enabled};
    },
    async view(req, address) {
      const reply = status => new Response(null, {status, headers:noCache});
      if (!enabled) return reply(404);
      const host = req.headers.host;
      if (!domains.includes(host) || req.headers.origin !== 'https://' + host ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return reply(403);
      if (req.headers.dnt === '1' || req.headers['sec-gpc'] === '1') return reply(204);
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '') ||
          req.headers['content-encoding']) return reply(415);
      if (Number(req.headers['content-length']) > 512) return reply(413);
      const agent = req.headers['user-agent'];
      if (!agent || agent.length > 512) return reply(400);
      let page;
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          if ((size += chunk.length) > 512) return reply(413);
          chunks.push(chunk);
        }
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        page = body?.page;
        if (!pages.has(page) || Object.keys(body).length !== 1) return reply(400);
      } catch { return reply(400); }
      try {
        const result = await send('http://127.0.0.1:3001/api/send', {
          method: 'POST', redirect:'error', signal:AbortSignal.timeout(2500),
          headers: {'Content-Type':'application/json', 'User-Agent':agent, 'X-Real-IP':address},
          body: JSON.stringify({type:'event', payload:{website:id, hostname:host, url:page, title:'YUEB1NG'}})
        });
        await result.body?.cancel();
        return reply(result.ok ? 204 : 503);
      } catch { return reply(503); }
    }
  };
}
