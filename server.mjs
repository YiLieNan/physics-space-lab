import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const port = Number(process.env.PORT || 3100);
const host = process.env.HOST || '127.0.0.1';
const progressDir = path.join(__dirname, 'data', 'progress');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  // ---------- 学习进度云同步（学习码即凭据，数据不敏感） ----------
  if (url.pathname === '/api/sync') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const code = String(url.searchParams.get('code') || '').toUpperCase();
    const file = path.join(progressDir, `${code}.json`);
    if (req.method === 'GET') {
      if (!/^[A-Z2-7]{3}-?[A-Z2-7]{3}$/.test(code)) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('学习码格式不正确'); return; }
      fs.readFile(file, 'utf8', (err, data) => {
        if (err) { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end('{}'); return; }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(data);
      });
      return;
    }
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; if (body.length > 512 * 1024) req.destroy(); });
      req.on('end', () => {
        try {
          const json = JSON.parse(body);
          const postCode = String(json.code || '').toUpperCase();
          if (!/^[A-Z2-7]{3}-?[A-Z2-7]{3}$/.test(postCode)) throw new Error('学习码格式不正确');
          if (typeof json.state !== 'string' || json.state.length > 400 * 1024) throw new Error('state 过大或缺失');
          const file = path.join(progressDir, `${postCode}.json`);
          fs.mkdir(progressDir, { recursive: true }, () => {
            fs.writeFile(file, json.state, 'utf8', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}'); });
          });
        } catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.message || '请求体不是合法 JSON'); }
      });
      return;
    }
    res.writeHead(405); res.end();
    return;
  }

  const urlPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const safePath = path.normalize(urlPath).replace(/^([.][.][/\\])+/, '');
  const filePath = path.join(publicDir, safePath);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
});

server.listen(port, host, () => {
  console.log(`物理空间实验室已启动：http://${host}:${port}`);
});
