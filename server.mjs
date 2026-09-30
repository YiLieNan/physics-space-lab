import http from 'node:http';
import crypto from 'node:crypto';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const port = Number(process.env.PORT || 3100);
const host = process.env.HOST || '127.0.0.1';
const dataDir = path.join(__dirname, 'data');
const progressDir = path.join(dataDir, 'progress');
const authDir = path.join(dataDir, 'auth');

const readJsonFileSync = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };
const writeJsonFileSync = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); };

// ---------- 安全基线 ----------
const TOKEN_TTL = 30 * 24 * 3600 * 1000;   // token 30 天过期
const GUEST_TTL = 90 * 24 * 3600 * 1000;   // 游客进度文件 90 天清理
const SEC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' };
const rateBuckets = new Map();
const rateLimit = (key, max, windowMs) => {  // 通用 IP 限速：窗口内超 max → false（429）
  const b = rateBuckets.get(key) || { n: 0, resetAt: 0 };
  if (Date.now() < b.resetAt && b.n >= max) return false;
  if (Date.now() >= b.resetAt) { b.n = 0; b.resetAt = Date.now() + windowMs; }
  b.n += 1; rateBuckets.set(key, b); return true;
};
const safeEqual = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const hashPwd = (pwd, salt) => crypto.scryptSync(pwd, salt, 32).toString('hex');
const rndToken = () => crypto.randomBytes(24).toString('hex');
const mailCfg = () => readJsonFileSync(path.join(authDir, 'mail.json'), null);

// ---------- 零依赖 SMTP 发信：node:tls 直连 465（QQ/163/Gmail 等授权码均适用） ----------
// 配置文件 data/auth/mail.json：{ "host": "smtp.qq.com", "port": 465, "user": "xxx@qq.com", "pass": "授权码", "from": "可留空默认 user" }
function smtpSend(cfg, to, subject, text) {
  return new Promise((resolve) => {
    const from = cfg.from || cfg.user;
    const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
    const msgs = [
      'EHLO physics-space-lab',
      'AUTH PLAIN ' + b64('\u0000' + cfg.user + '\u0000' + cfg.pass),
      `MAIL FROM:<${from}>`,
      `RCPT TO:<${to}>`,
      'DATA',
      [
        'From: "物理空间实验室" <' + from + '>',
        'To: <' + to + '>',
        'Subject: =?UTF-8?B?' + b64(subject) + '?=',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        b64(text),
        '.'
      ].join('\r\n'),
      'QUIT'
    ];
    // 每一步期待的 SMTP 应答码：EHLO/AUTH(235)/MAIL/RCPT/DATA(354)/正文结束/QUIT
    const expect = [250, 235, 250, [250, 251], 354, 250, 221];
    // TLS 建立后主动发 EHLO；服务器会先发一条 220 问候语，数据处理器里跳过
    const sock = tls.connect({ host: cfg.host, port: cfg.port || 465, servername: cfg.host }, () => sock.write(msgs[0] + '\r\n'));
    let stepIdx = 0, buf = '';
    const done = (v) => { try { sock.destroy(); } catch { /* 忽略 */ } resolve(v); };
    const timer = setTimeout(() => done(false), 20000);
    sock.setEncoding('utf8');
    sock.on('data', (chunk) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, idx); buf = buf.slice(idx + 2);
        const m = line.match(/^(\d{3})([- ])/);
        if (!m) continue;
        if (m[2] === '-') continue; // 多行应答的中间行
        const code = Number(m[1]);
        if (stepIdx === 0 && code === 220) continue; // 服务器 220 问候语
        const want = expect[stepIdx];
        if (!want || !(Array.isArray(want) ? want.includes(code) : code === want)) { clearTimeout(timer); done(false); return; }
        stepIdx += 1;
        if (stepIdx === msgs.length) { clearTimeout(timer); done(true); return; }
        sock.write(msgs[stepIdx] + '\r\n');
      }
    });
    sock.on('error', () => { clearTimeout(timer); done(false); });
    sock.setTimeout(20000, () => { clearTimeout(timer); done(false); });
  });
}

function pruneAuth() {  // 清理过期 token / 锁定记录 / 待验证注册（防止文件无限膨胀）
  try {
    const now = Date.now();
    const tPath = path.join(authDir, 'tokens.json');
    const tokens = readJsonFileSync(tPath, {});
    let dirty = false;
    for (const k of Object.keys(tokens)) if (now - (Date.parse(tokens[k].created) || 0) > TOKEN_TTL) { delete tokens[k]; dirty = true; }
    if (dirty) writeJsonFileSync(tPath, tokens);
    const fPath = path.join(authDir, 'fails.json');
    const fails = readJsonFileSync(fPath, {});
    for (const ip of Object.keys(fails)) if (now > (fails[ip].until || 0)) { delete fails[ip]; dirty = true; }
    const pPath = path.join(authDir, 'pending.json');
    const pend = readJsonFileSync(pPath, {});
    let dirtyP = false;
    for (const k of Object.keys(pend)) if (now > (pend[k].expires || 0)) { delete pend[k]; dirtyP = true; }
    if (dirtyP) writeJsonFileSync(pPath, pend);
    if (dirty) writeJsonFileSync(fPath, fails);
  } catch { /* 忽略 */ }
}
function pruneGuestProgress() {  // 游客进度 90 天未更新即清理（账号进度不受限）
  try {
    if (!fs.existsSync(progressDir)) return;
    for (const f of fs.readdirSync(progressDir)) {
      if (!f.startsWith('guest-')) continue;
      const p = path.join(progressDir, f);
      try { if (Date.now() - fs.statSync(p).mtimeMs > GUEST_TTL) fs.unlinkSync(p); } catch { /* 忽略单文件失败 */ }
    }
  } catch { /* 忽略 */ }
}
pruneAuth(); pruneGuestProgress();

// 静态文件类型表（0.9.2 重写时曾遗漏导致进程崩溃的回归，勿删）
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.cif': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  Object.entries(SEC_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  // ---------- 账号系统（scrypt + 30 天 token + 限速） ----------
  if (url.pathname.startsWith('/api/auth/')) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const ip = req.socket.remoteAddress || '?';
    const readJ = readJsonFileSync, writeJ = writeJsonFileSync;
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const tokenUser = () => {
      if (!token) return null;
      const tokens = readJ(path.join(authDir, 'tokens.json'), {});
      const rec = tokens[token];
      if (!rec) return null;
      if (Date.now() - (Date.parse(rec.created) || 0) > TOKEN_TTL) { delete tokens[token]; writeJ(path.join(authDir, 'tokens.json'), tokens); return null; }
      return rec.user;
    };

    // 注册第一步：校验信息 → 发送邮箱验证码（账号此时还未创建，暂存 pending）
    if (url.pathname === '/api/auth/register' && req.method === 'POST') {
      if (!rateLimit('reg|' + ip, 8, 10 * 60 * 1000)) { res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('尝试过多，请稍后再试'); return; }
      let body = ''; let tooBig = false;
      req.on('data', (c) => { body += c; if (body.length > 4096) tooBig = true; });
      req.on('end', async () => {
        if (tooBig) { res.writeHead(413); res.end(); return; }
        try {
          const { username, password, email } = JSON.parse(body);
          const u = String(username || '').trim();
          if (!/^[A-Za-z0-9_\u4e00-\u9fa5]{2,20}$/.test(u)) throw new Error('用户名需 2-20 位（字母/数字/下划线/中文）');
          if (typeof password !== 'string' || password.length < 6 || password.length > 64) throw new Error('密码需 6-64 位');
          const mail = String(email || '').trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(mail)) throw new Error('邮箱格式不正确');
          const users = readJ(path.join(authDir, 'users.json'), {});
          if (users[u]) throw new Error('用户名已存在');
          const pPath = path.join(authDir, 'pending.json');
          const pending = readJ(pPath, {});
          if (pending[u] && Date.now() - pending[u].lastSend < 60 * 1000) throw new Error('发送太频繁，请 1 分钟后再试');
          if (!rateLimit('mail|' + mail, 3, 10 * 60 * 1000)) throw new Error('该邮箱发送次数过多，请 10 分钟后再试');
          const salt = crypto.randomBytes(16).toString('hex');
          const codeSalt = crypto.randomBytes(16).toString('hex');
          const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
          pending[u] = { email: mail, salt, hash: hashPwd(password, salt), codeSalt, codeHash: hashPwd(code, codeSalt), expires: Date.now() + 10 * 60 * 1000, attempts: 0, lastSend: Date.now() };
          writeJ(pPath, pending);
          const cfg = mailCfg();
          let devCode;
          if (cfg && cfg.user && cfg.pass) {
            const sent = await smtpSend(cfg, mail, '物理空间实验室 · 注册验证码', `你的注册验证码是 ${code}，10 分钟内有效。若非本人操作请忽略本邮件。`);
            if (!sent) throw new Error('验证邮件发送失败，请稍后重试（服务器已保留你的注册信息，1 分钟后可重发）');
          } else {
            // 未配置邮箱服务：本地开发模式，验证码回显给请求方（配置 mail.json 后此通道自动关闭）
            devCode = code;
            console.log('[注册验证码] ' + u + ' <' + mail + '> : ' + code);
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, sent: true, delivered: !devCode, devCode }));
        } catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.message); }
      });
      return;
    }
    // 注册第二步：校验验证码 → 真正建号（仅此入口产生带 verified 标记的账号）→ 自动登录
    if (url.pathname === '/api/auth/verify' && req.method === 'POST') {
      if (!rateLimit('verify|' + ip, 10, 10 * 60 * 1000)) { res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('尝试过多，请稍后再试'); return; }
      let body = ''; let tooBig = false;
      req.on('data', (c) => { body += c; if (body.length > 4096) tooBig = true; });
      req.on('end', () => {
        if (tooBig) { res.writeHead(413); res.end(); return; }
        try {
          const { username, code } = JSON.parse(body);
          const u = String(username || '').trim();
          const pPath = path.join(authDir, 'pending.json');
          const pending = readJ(pPath, {});
          const rec = pending[u];
          if (!rec || Date.now() > rec.expires) throw new Error('验证已过期，请重新发送验证码');
          if (rec.attempts >= 5) throw new Error('错误次数过多，请重新发送验证码');
          const ok = safeEqual(hashPwd(String(code || ''), rec.codeSalt), rec.codeHash);
          if (!ok) { rec.attempts += 1; writeJ(pPath, pending); throw new Error('验证码不正确'); }
          const users = readJ(path.join(authDir, 'users.json'), {});
          if (users[u]) { delete pending[u]; writeJ(pPath, pending); throw new Error('用户名已存在'); }
          users[u] = { salt: rec.salt, hash: rec.hash, email: rec.email, verified: true, created: new Date().toISOString() };
          writeJ(path.join(authDir, 'users.json'), users);
          delete pending[u]; writeJ(pPath, pending);
          const tk = rndToken();
          const tokens = readJ(path.join(authDir, 'tokens.json'), {});
          tokens[tk] = { user: u, created: new Date().toISOString() };
          writeJ(path.join(authDir, 'tokens.json'), tokens);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, user: u, token: tk }));
        } catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.message); }
      });
      return;
    }
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      if (!rateLimit('login|' + ip, 10, 10 * 60 * 1000)) { res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('尝试过多，请稍后再试'); return; }
      let body = ''; let tooBig = false;
      req.on('data', (c) => { body += c; if (body.length > 4096) tooBig = true; });
      req.on('end', () => {
        if (tooBig) { res.writeHead(413); res.end(); return; }
        try {
          const fails = readJ(path.join(authDir, 'fails.json'), {});
          const lim = fails[ip] || { n: 0, until: 0 };
          if (lim.n >= 8 && Date.now() < lim.until) throw new Error('失败次数过多，请 10 分钟后再试');
          const { username, password } = JSON.parse(body);
          const u = String(username || '').trim();
          const users = readJ(path.join(authDir, 'users.json'), {});
          const rec = users[u];
          const ok = rec ? safeEqual(hashPwd(String(password || ''), rec.salt), rec.hash) : false;
          if (!ok) {
            fails[ip] = { n: lim.n + 1, until: Date.now() + 10 * 60 * 1000 };
            writeJ(path.join(authDir, 'fails.json'), fails);
            throw new Error('用户名或密码不正确');
          }
          delete fails[ip]; writeJ(path.join(authDir, 'fails.json'), fails);
          const tk = rndToken();
          const tokens = readJ(path.join(authDir, 'tokens.json'), {});
          tokens[tk] = { user: u, created: new Date().toISOString() };
          writeJ(path.join(authDir, 'tokens.json'), tokens);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, user: u, token: tk }));
        } catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.message); }
      });
      return;
    }
    if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
      if (token) {
        const tokens = readJ(path.join(authDir, 'tokens.json'), {});
        delete tokens[token];
        writeJ(path.join(authDir, 'tokens.json'), tokens);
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

  // ---------- 学习进度同步（账号 Bearer 优先，游客学习码回落） ----------
  if (url.pathname === '/api/sync') {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (!rateLimit('sync|' + (req.socket.remoteAddress || '?'), 30, 60 * 1000)) { res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('请求过多，请稍后再试'); return; }
    const syncAuth = req.headers.authorization || '';
    let syncUser = null;
    if (syncAuth.startsWith('Bearer ')) {
      const tk = syncAuth.slice(7);
      const tokens = readJsonFileSync(path.join(authDir, 'tokens.json'), {});
      const rec = tokens[tk];
      if (rec && Date.now() - (Date.parse(rec.created) || 0) <= TOKEN_TTL) syncUser = rec.user;
    }
    const code = String(url.searchParams.get('code') || '').toUpperCase();
    const file = syncUser ? path.join(progressDir, `${syncUser}.json`) : path.join(progressDir, `guest-${code}.json`);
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
      let body = ''; let tooBig = false;
      req.on('data', (c) => { body += c; if (body.length > 512 * 1024) tooBig = true; });
      req.on('end', () => {
        if (tooBig) { res.writeHead(413, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('payload 过大'); return; }
        try {
          const json = JSON.parse(body);
          const postCode = String(json.code || '').toUpperCase();
          const target = syncUser ? path.join(progressDir, `${syncUser}.json`) : path.join(progressDir, `guest-${postCode}.json`);
          if (!syncUser && !/^[A-Z2-7]{3}-?[A-Z2-7]{3}$/.test(postCode)) throw new Error('学习码格式不正确');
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
  if (!filePath.startsWith(publicDir)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (error, data) => {
    if (error) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

server.listen(port, host, () => {
  console.log(`物理空间实验室已启动：http://${host}:${port}`);
});
