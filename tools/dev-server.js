#!/usr/bin/env node
// Kompyuterda sinash uchun: public/ + /api/q   (SESSIYA_SECRET="..." node tools/dev-server.js)
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const PUB = path.join(__dirname, '..', 'public');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
http.createServer((req, res) => {
  const u = url.parse(req.url, true);
  const m = u.pathname.match(/^\/api\/(q|bot)$/);
  if (m) {
    req.query = u.query;
    res.status = c => (res.statusCode = c, res);
    res.json = o => (res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(o)));
    let b = ''; req.on('data', d => b += d);
    return req.on('end', () => { try { req.body = b ? JSON.parse(b) : undefined; } catch (e) {} require('../api/' + m[1] + '.js')(req, res); });
  }
  let f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
