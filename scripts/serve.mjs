// Local static server for development. Sends the same response headers as
// production (read from vercel.json) so the Content-Security-Policy is exercised locally.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('public');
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
createServer(async (req, res) => {
  try {
    let p = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (p === root || p.endsWith(sep)) p = resolve(p, 'index.html');
    if (p !== root && !p.startsWith(root + sep)) throw Error();
    try {
      send(res, 200, mime[extname(p)] || 'application/octet-stream', await readFile(p));
    } catch {
      send(res, 200, mime['.html'], await readFile(resolve(p, 'index.html')));
    }
  } catch {
    send(res, 404, 'text/plain; charset=utf-8', 'Not found');
  }
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'));
