export const config = { runtime: 'nodejs', maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.status(204).end();
    return;
  }
  const url = new URL(req.url, 'https://x.local');
  const host = url.searchParams.get('host');
  const path = url.searchParams.get('path') || '';
  if (!host) {
    res.status(400).json({ error: 'usage: /api/proxy/<host>/<path>' });
    return;
  }
  const extra = new URLSearchParams();
  url.searchParams.forEach((v, k) => { if (k !== 'host' && k !== 'path') extra.append(k, v); });
  const qs = extra.toString();
  const target = 'https://' + host + '/' + path + (qs ? '?' + qs : '');
  const headers = {};
  for (const h of ['authorization', 'content-type', 'accept', 'openai-organization', 'openai-beta']) {
    if (req.headers[h]) headers[h] = req.headers[h];
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  try {
    const up = await fetch(target, { method: req.method, headers, body: raw.length ? raw : undefined });
    res.status(up.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    up.headers.forEach((v, k) => {
      if (!['content-encoding', 'transfer-encoding', 'content-length', 'connection'].includes(k.toLowerCase())) {
        res.setHeader(k, v);
      }
    });
    if (up.body) { for await (const chunk of up.body) res.write(chunk); }
    res.end();
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
