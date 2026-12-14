'use strict';
/*!
 * 分成对比工具 - 极简服务
 * 托管 public/ 静态文件，并提供云端备份接口（只存加密后的密文，服务端无法解密）。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 8000;
const PUB = path.join(__dirname, 'public');
const DATA_FILE = path.join(os.tmpdir() || '/tmp', 'split-compare-cloud.json');
const READ_LIMIT = 60; // 每 IP 每分钟允许的读次数
const WRITE_LIMIT = 12; // 每 IP 每分钟允许的写次数
const BODY_LIMIT = 48 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.LICENSE': 'text/plain; charset=utf-8',
};

// 每个来源 IP 的近期请求时间戳，超限就拒绝
const hits = new Map(); // ip -> { read: [], write: [] }
setInterval(() => {
  const now = Date.now();
  for (const [ip, v] of hits) {
    v.read = v.read.filter((t) => now - t < 60000);
    v.write = v.write.filter((t) => now - t < 60000);
    if (!v.read.length && !v.write.length) hits.delete(ip);
  }
}, 60000).unref();

function limited(ip, kind, limit) {
  const now = Date.now();
  let v = hits.get(ip);
  if (!v) {
    v = { read: [], write: [] };
    hits.set(ip, v);
  }
  const list = v[kind];
  while (list.length && now - list[0] >= 60000) list.shift();
  if (list.length >= limit) return false;
  list.push(now);
  return true;
}

// 合法的密文包：三个 base64 字符串，大小受限
function validPack(p) {
  return (
    p &&
    typeof p === 'object' &&
    typeof p.salt === 'string' &&
    typeof p.iv === 'string' &&
    typeof p.data === 'string' &&
    p.salt.length <= 128 &&
    p.iv.length <= 64 &&
    p.data.length <= 32 * 1024 * 1024
  );
}

function sendJSON(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > BODY_LIMIT) {
        reject(new Error('too_large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function serveStatic(res, urlPath) {
  let rel = urlPath.split('?')[0];
  try {
    rel = decodeURIComponent(rel);
  } catch (e) {
    rel = '/';
  }
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUB, rel));
  if (file !== PUB && !file.startsWith(PUB + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      // 供应商库按天缓存；其余文件每次都拿最新的，避免改版后浏览器还跑旧代码
      'Cache-Control': rel.indexOf('/vendor/') === 0 ? 'public, max-age=86400' : 'no-store',
    });
    res.end(data);
  });
}

function readMeta() {
  try {
    const pack = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (validPack(pack)) return { exists: true, updatedAt: pack.updatedAt || null, hint: String(pack.hint || '') };
  } catch (e) {
    /* 文件不存在或内容坏了都按“云端没有数据”处理 */
  }
  return { exists: false, updatedAt: null, hint: '' };
}

const server = http.createServer(async (req, res) => {
  const urlPath = req.url || '/';
  const ip = String((req.socket && req.socket.remoteAddress) || 'x').replace(/^::ffff:/, '');
  try {
    if (urlPath === '/api/cloud/meta' && (req.method === 'GET' || req.method === 'HEAD')) {
      if (!limited(ip, 'read', READ_LIMIT)) return sendJSON(res, 429, { error: 'rate_limited' });
      const meta = readMeta();
      if (req.method === 'HEAD') {
        res.writeHead(meta.exists ? 200 : 404, { 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      return sendJSON(res, 200, meta);
    }
    if (urlPath === '/api/cloud/state' && req.method === 'GET') {
      if (!limited(ip, 'read', READ_LIMIT)) return sendJSON(res, 429, { error: 'rate_limited' });
      let body;
      try {
        body = fs.readFileSync(DATA_FILE);
      } catch (e) {
        return sendJSON(res, 404, { error: 'not_found' });
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(body);
    }
    if (urlPath === '/api/cloud/state' && req.method === 'PUT') {
      if (!limited(ip, 'write', WRITE_LIMIT)) return sendJSON(res, 429, { error: 'rate_limited' });
      const raw = await readBody(req);
      let pack;
      try {
        pack = JSON.parse(raw.toString('utf8'));
      } catch (e) {
        return sendJSON(res, 400, { error: 'bad_json' });
      }
      if (!validPack(pack)) return sendJSON(res, 400, { error: 'bad_pack' });
      pack.updatedAt = new Date().toISOString().slice(0, 19);
      const tmp = DATA_FILE + '.tmp-' + process.pid + '-' + Math.random().toString(36).slice(2);
      fs.writeFileSync(tmp, JSON.stringify(pack));
      fs.renameSync(tmp, DATA_FILE);
      return sendJSON(res, 200, { ok: true, updatedAt: pack.updatedAt });
    }
    if (urlPath.indexOf('/api/') === 0) return sendJSON(res, 404, { error: 'not_found' });
    return serveStatic(res, urlPath);
  } catch (e) {
    try {
      sendJSON(res, 500, { error: 'server_error' });
    } catch (e2) {
      /* 连接已断，忽略 */
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  process.stdout.write('split-compare server listening on ' + PORT + '\n');
});
