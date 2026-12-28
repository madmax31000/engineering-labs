import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('public');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml'
};
createServer(async (req, res) => {
  try {
    let p = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (p === root || p.endsWith(sep)) p = resolve(p, 'index.html');
    if (!p.startsWith(root + sep)) throw Error();
    try {
      const data = await readFile(p);
      res.writeHead(200, { 'Content-Type': mime[extname(p)] || 'application/octet-stream' });
      res.end(data);
    } catch {
      const data = await readFile(resolve(p, 'index.html'));
      res.writeHead(200, { 'Content-Type': mime['.html'] });
      res.end(data);
    }
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'));
