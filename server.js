/*!
 * 分成对比工具 - 极简服务端
 * 提供静态页面 + 云端同步接口。同步数据是浏览器里用口令加密后的密文，
 * 服务端只保存密文（不含口令），口令不对时浏览器端无法解密。
 * 数据保存在临时目录（重新部署或实例重启会清空），浏览器本地始终另有一份。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const PORT = Number(process.env.PORT) || 8000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
// 参考运行环境要求：运行期生成的文件只能写在临时目录，并容忍文件被清空
const DATA_DIR = process.env.TMPDIR || '/tmp';
const DATA_FILE = path.join(DATA_DIR, 'split-compare-cloud.json');
const MAX_BODY = 8 * 1024 * 1024; // 8MB
// 限流：每个 IP 每分钟读最多 60 次、写最多 12 次
const READ_LIMIT = 60;
const WRITE_LIMIT = 12;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

// ---------- 限流 ----------

const hits = new Map(); // ip -> { r: 最近读的时间戳数组, w: 最近写的时间戳数组 }

function rateLimit(ip, kind, limit) {
  const now = Date.now();
  let rec = hits.get(ip);
  if (!rec) {
    rec = { r: [], w: [] };
    hits.set(ip, rec);
  }
  const list = rec[kind];
  while (list.length && now - list[0] > 60000) list.shift();
  if (list.length >= limit) return false;
  list.push(now);
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of hits) {
    rec.r = rec.r.filter((t) => now - t <= 60000);
    rec.w = rec.w.filter((t) => now - t <= 60000);
    if (!rec.r.length && !rec.w.length) hits.delete(ip);
  }
}, 60000).unref();

// ---------- 云端数据 ----------

async function readCloud() {
  try {
    return JSON.parse(await fsp.readFile(DATA_FILE, 'utf8'));
  } catch (e) {
    if (e && e.code === 'ENOENT') return null;
    throw e;
  }
}

async function writeCloud(obj) {
  // 显式创建父目录；用「先写临时文件再改名」避免写一半被读到
  await fsp.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + '.tmp-' + process.pid + '-' + Date.now();
  await fsp.writeFile(tmp, JSON.stringify(obj), 'utf8');
  await fsp.rename(tmp, DATA_FILE);
}

// 密文包的字段校验：只收字符串字段，总大小限制在 MAX_BODY 内
function validPack(pack) {
  if (!pack || typeof pack !== 'object') return false;
  if (typeof pack.salt !== 'string' || typeof pack.iv !== 'string' || typeof pack.data !== 'string') return false;
  if (!pack.salt.length || !pack.iv.length || !pack.data.length) return false;
  if (pack.data.length > MAX_BODY) return false;
  if (pack.v !== undefined && pack.v !== 1) return false;
  return true;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('body_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname, ip) {
  if (pathname === '/api/cloud/meta' && (req.method === 'GET' || req.method === 'HEAD')) {
    if (!rateLimit(ip, 'r', READ_LIMIT)) return sendJson(res, 429, { ok: false, error: 'rate_limited' });
    const pack = await readCloud();
    return sendJson(res, 200, {
      ok: true,
      exists: !!pack,
      updatedAt: pack ? pack.updatedAt || '' : '',
      hint: pack && typeof pack.hint === 'string' ? pack.hint : '',
      size: pack ? (pack.data || '').length : 0,
    });
  }

  if (pathname === '/api/cloud/state' && (req.method === 'GET' || req.method === 'HEAD')) {
    if (!rateLimit(ip, 'r', READ_LIMIT)) return sendJson(res, 429, { ok: false, error: 'rate_limited' });
    const pack = await readCloud();
    if (!pack) return sendJson(res, 404, { ok: false, error: 'not_found' });
    return sendJson(res, 200, {
      ok: true,
      v: pack.v,
      cipher: pack.cipher,
      kdf: pack.kdf,
      iter: pack.iter,
      salt: pack.salt,
      iv: pack.iv,
      data: pack.data,
    });
  }

  if (pathname === '/api/cloud/state' && req.method === 'PUT') {
    if (!rateLimit(ip, 'w', WRITE_LIMIT)) return sendJson(res, 429, { ok: false, error: 'rate_limited' });
    let pack = null;
    try {
      pack = JSON.parse(await readBody(req, MAX_BODY));
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: 'bad_request' });
    }
    if (!validPack(pack)) return sendJson(res, 400, { ok: false, error: 'bad_request' });
    const stored = {
      v: 1,
      cipher: typeof pack.cipher === 'string' ? pack.cipher.slice(0, 50) : '',
      kdf: typeof pack.kdf === 'string' ? pack.kdf.slice(0, 50) : '',
      iter: Number(pack.iter) || 0,
      salt: pack.salt,
      iv: pack.iv,
      data: pack.data,
      hint: typeof pack.hint === 'string' ? pack.hint.slice(0, 50) : '',
      updatedAt: new Date().toISOString(),
    };
    await writeCloud(stored);
    return sendJson(res, 200, { ok: true, updatedAt: stored.updatedAt });
  }

  return sendJson(res, 404, { ok: false, error: 'not_found' });
}

// ---------- 静态文件 ----------

function serveStatic(req, res, pathname) {
  let filePath = path.normalize(path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname));
  // 防目录穿越：解析后的路径必须仍在 public 里
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      // html/js/css 都会随部署更新，不缓存；第三方库基本不变，允许缓存一天
      'Cache-Control': ext === '.js' && filePath.includes('vendor') ? 'public, max-age=86400' : 'no-store',
    };
    if (req.method === 'HEAD') {
      headers['Content-Length'] = stat.size;
      res.writeHead(200, headers);
      return res.end();
    }
    res.writeHead(200, headers);
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const ip = (req.socket && req.socket.remoteAddress) || 'unknown';
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (e) {
    return sendJson(res, 400, { ok: false, error: 'bad_request' });
  }
  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname, ip).catch(() => {
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'server_error' });
      else res.end();
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    return res.end('Method Not Allowed');
  }
  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log('split-compare server listening on ' + HOST + ':' + PORT);
});

// 启动失败时以非零退出
server.on('error', (err) => {
  console.error('server error:', err && err.message);
  process.exit(1);
});
