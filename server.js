// 无依赖静态服务器（Node 内置 http），供部署运行。
// 额外提供 /api/cloud/meta 与 /api/cloud/state 的限流代理（透传上游 JSON）。
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8000;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.LICENSE': 'text/plain; charset=utf-8'
};

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

// 简单限流：每 IP 每 10 秒最多 12 次（与前端节流节奏匹配，防抖即可）
const buckets = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const b = buckets.get(ip) || { n: 0, t: now };
  if (now - b.t > 10000) { b.n = 0; b.t = now; }
  b.n += 1;
  buckets.set(ip, b);
  if (buckets.size > 5000) { // 防内存膨胀
    for (const [k, v] of buckets) {
      if (now - v.t > 30000) buckets.delete(k);
    }
  }
  return b.n > 12;
}

function proxyCloud(pathname, req, res) {
  if (rateLimited(req.socket.remoteAddress || 'unknown')) {
    return send(res, 429, JSON.stringify({ ok: false, error: '请求过于频繁，请稍后再试' }));
  }
  const upstream = 'https://lescps.sitagit.com' + pathname;
  const chunks = [];
  const ureq = http.request(upstream, { method: 'GET' }, (ures) => {
    ures.on('data', (c) => chunks.push(c));
    ures.on('end', () => {
      res.writeHead(ures.statusCode || 502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(Buffer.concat(chunks));
    });
  });
  ureq.on('error', () => send(res, 502, JSON.stringify({ ok: false, error: '上游服务不可达' })));
  ureq.end();
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath.startsWith('/api/cloud/')) return proxyCloud(urlPath, req, res);

  let fp = path.normalize(path.join(ROOT, 'public', urlPath === '/' ? 'index.html' : urlPath));
  if (!fp.startsWith(path.join(ROOT, 'public'))) {
    return send(res, 403, JSON.stringify({ ok: false, error: 'forbidden' }));
  }
  fs.readFile(fp, (err, data) => {
    if (err) {
      // SPA 兜底：找不到的路径回 index.html
      return fs.readFile(path.join(ROOT, 'public', 'index.html'), (e2, d2) => {
        if (e2) return send(res, 404, JSON.stringify({ ok: false, error: 'not found' }));
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
        res.end(d2);
      });
    }
    const ext = path.extname(fp).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=300'
    });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log('split-compare server listening on port ' + PORT);
});
