// Local static server for development. Sends the same response headers as
// production (read from vercel.json) so the Content-Security-Policy is exercised locally.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
// --dist serves the build output (generated experiment pages), as Vercel does with cleanUrls.
const root = resolve(process.argv.includes('--dist') ? 'dist' : 'public');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ino': 'text/plain; charset=utf-8'
};
const vercel = JSON.parse(await readFile('vercel.json', 'utf8'));
const security = Object.fromEntries(
  (vercel.headers || []).flatMap(rule => rule.headers.map(h => [h.key, h.value]))
);
const send = (res, status, type, data) => {
  res.writeHead(status, { ...security, 'Content-Type': type });
  res.end(data);
};
const exists = p =>
  stat(p).then(
    s => s.isFile(),
    () => false
  );
// Resolution order: file, <path>.html (cleanUrls), <path>/index.html, and for
// /signal/<id> the lab page itself (development without build).
async function locate(p) {
  if (await exists(p)) return p;
  if (!extname(p)) {
    for (const c of [p + '.html', resolve(p, 'index.html')]) if (await exists(c)) return c;
    const lab = resolve(p, '..', 'index.html');
    const dev = !process.argv.includes('--dist');
    if (dev && resolve(p, '..') === resolve(root, 'signal') && (await exists(lab))) return lab;
  }
  return null;
}
createServer(async (req, res) => {
  try {
    let p = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (p === root || p.endsWith(sep)) p = resolve(p, 'index.html');
    if (p !== root && !p.startsWith(root + sep)) throw Error();
    const file = await locate(p);
    if (!file) throw Error();
    send(res, 200, mime[extname(file)] || 'application/octet-stream', await readFile(file));
  } catch {
    const page = await readFile(resolve(root, '404.html')).catch(() => 'Not found');
    send(res, 404, typeof page === 'string' ? 'text/plain; charset=utf-8' : mime['.html'], page);
  }
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173 (' + root + ')'));
