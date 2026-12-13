// سرور استاتیک ساده برای اجرای محلی: node server.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// خروجی ساخته‌شده را سرو می‌کند (اول npm run build)
const root = resolve(fileURLToPath(new URL('./_site', import.meta.url)));
const port = Number(process.env.PORT) || 5173;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' };

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // مثل GitHub Pages: /fa به /fa/ منتقل می‌شود
    if (/^\/[a-z]{2}$/.test(path)) return res.writeHead(301, { location: `${path}/` }).end();
    const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
    const type = types[extname(file)];
    if (!file.startsWith(root + sep) || !type) throw new Error('not found');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-cache' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
