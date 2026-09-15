/** 截图接收器：POST dataURL → reference/shots/<name>.png（用于浏览器回传画布快照）。 */
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'reference', 'shots');
mkdirSync(dir, { recursive: true });

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    res.statusCode = 404;
    res.end();
    return;
  }
  const name = (new URL(req.url ?? '/', 'http://localhost').searchParams.get('name') ?? 'shot').replace(/[^\w.-]/g, '');
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks).toString('utf8');
    const b64 = body.replace(/^data:image\/png;base64,/, '');
    const file = join(dir, name.endsWith('.png') ? name : `${name}.png`);
    writeFileSync(file, Buffer.from(b64, 'base64'));
    console.log('saved', file);
    res.end('ok');
  });
}).listen(5178, () => console.log('shot server on http://localhost:5178'));
