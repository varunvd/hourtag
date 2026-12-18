// Tiny static server for the fixture pages used by the end-to-end test. Local only.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../fixtures/html/', import.meta.url));
const port = Number(process.env.PORT ?? 4173);

createServer((req, res) => {
  const path = normalize(
    join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)),
  );
  if (!path.startsWith(root) || !existsSync(path) || !statSync(path).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  createReadStream(path).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`fixtures on http://127.0.0.1:${port}`));
