import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const port = Number(process.env.PORT || 3100);
const host = process.env.HOST || '127.0.0.1';
const progressDir = path.join(__dirname, 'data', 'progress');
const readJsonFileSync = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };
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
  // ---------- 账号系统（学习码的升级凭据：用户名+密码） ----------
  if (url.pathname.startsWith('/api/auth/')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const authDirP = path.join(__dirname, 'data', 'auth');
    const readJ = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };
    const writeJ = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); };
    const hashPwd = (pwd, salt) => crypto.scryptSync(pwd, salt, 32).toString('hex');
    const rndToken = () => crypto.randomBytes(24).toString('hex');
    const ip = req.socket.remoteAddress || '?';
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const tokenUser = () => { const t = readJ(path.join(authDirP, 'tokens.json'), {}); return t[token] ? t[token].user : null; };

    if (url.pathname === '/api/auth/register' && req.method === 'POST') {
      let body = ''; req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
      req.on('end', () => {
        try {
          const { username, password } = JSON.parse(body);
          const u = String(username || '').trim();
          if (!/^[A-Za-z0-9_一-龥]{2,20}$/.test(u)) throw new Error('用户名需 2-20 位（字母/数字/下划线/中文）');
          if (typeof password !== 'string' || password.length < 6 || password.length > 64) throw new Error('密码需 6-64 位');
          const users = readJ(path.join(authDirP, 'users.json'), {});
          if (users[u]) throw new Error('用户名已存在');
          const salt = crypto.randomBytes(16).toString('hex');
          users[u] = { salt, hash: hashPwd(password, salt), created: new Date().toISOString() };
          writeJ(path.join(authDirP, 'users.json'), users);
          const tk = rndToken();
          const tokens = readJ(path.join(authDirP, 'tokens.json'), {});
          tokens[tk] = { user: u, created: new Date().toISOString() };
          writeJ(path.join(authDirP, 'tokens.json'), tokens);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, user: u, token: tk }));
        } catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.message); }
      });
      return;
    }
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      let body = ''; req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
      req.on('end', () => {
        try {
          const fails = readJ(path.join(authDirP, 'fails.json'), {});
          const lim = fails[ip] || { n: 0, until: 0 };
          if (lim.n >= 8 && Date.now() < lim.until) throw new Error('尝试次数过多，请 10 分钟后再试');
          const { username, password } = JSON.parse(body);
          const users = readJ(path.join(authDirP, 'users.json'), {});
          const rec = users[String(username || '').trim()];
          const ok = rec && hashPwd(String(password || ''), rec.salt) === rec.hash;
          if (!ok) {
            fails[ip] = { n: lim.n + 1, until: Date.now() + 10 * 60 * 1000 };
            writeJ(path.join(authDirP, 'fails.json'), fails);
            throw new Error('用户名或密码不正确');
          }
          delete fails[ip]; writeJ(path.join(authDirP, 'fails.json'), fails);
          const tk = rndToken();
          const tokens = readJ(path.join(authDirP, 'tokens.json'), {});
          tokens[tk] = { user: username, created: new Date().toISOString() };
          writeJ(path.join(authDirP, 'tokens.json'), tokens);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, user: username, token: tk }));
        } catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.message); }
      });
      return;
    }
    if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
      if (token) {
        const tokens = readJ(path.join(authDirP, 'tokens.json'), {});
        delete tokens[token];
        writeJ(path.join(authDirP, 'tokens.json'), tokens);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
      return;
    }
    if (url.pathname === '/api/auth/me' && req.method === 'GET') {
      const u = tokenUser();
      if (!u) { res.writeHead(401); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ user: u }));
      return;
    }
  }

  if (url.pathname === '/api/sync') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    // 身份：优先账号 token，其次学习码（游客）
    const syncAuth = req.headers.authorization || '';
    let syncUser = null;
    if (syncAuth.startsWith('Bearer ')) {
      const tk = syncAuth.slice(7);
      const tokens = readJsonFileSync(path.join(__dirname, 'data', 'auth', 'tokens.json'), {});
      if (tokens[tk]) syncUser = tokens[tk].user;
    }
    const code = String(url.searchParams.get('code') || '').toUpperCase();
    const file = syncUser
      ? path.join(progressDir, `${syncUser}.json`)
      : path.join(progressDir, `guest-${code}.json`);
    if (req.method === 'GET') {
      if (!syncUser && !/^[A-Z2-7]{3}-?[A-Z2-7]{3}$/.test(code)) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('学习码格式不正确'); return; }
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
          // 账号身份：state 存入 用户名.json；否则回落学习码
          const target = syncUser
            ? path.join(progressDir, `${syncUser}.json`)
            : path.join(progressDir, `guest-${String(json.code || '').toUpperCase()}.json`);
          if (!syncUser && !/^[A-Z2-7]{3}-?[A-Z2-7]{3}$/.test(String(json.code || '').toUpperCase())) throw new Error('学习码格式不正确');
          if (typeof json.state !== 'string' || json.state.length > 400 * 1024) throw new Error('state 过大或缺失');
          fs.mkdir(progressDir, { recursive: true }, () => {
            fs.writeFile(target, json.state, 'utf8', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}'); });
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
