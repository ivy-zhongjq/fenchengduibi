/*!
 * 分成对比工具 - 云端同步加密
 * 数据在浏览器里用口令加密（PBKDF2 + AES-GCM）后再上传，
 * 服务端只保存密文，不知道口令就解不开。
 */
(function (global) {
  'use strict';

  const ITER = 310000;

  function subtle() {
    if (!global.crypto || !global.crypto.subtle) {
      throw new Error('当前浏览器不支持加密功能，请换用较新的 Chrome/Edge 浏览器');
    }
    return global.crypto.subtle;
  }

  function randomBytes(n) {
    return global.crypto.getRandomValues(new Uint8Array(n));
  }

  function bytesToB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function b64ToBytes(b64) {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  async function deriveKey(password, salt) {
    const base = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: ITER, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  // 把数据用口令加密成可以上传的密文包
  async function encrypt(password, obj) {
    if (!password) throw new Error('missing_password');
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = await deriveKey(password, salt);
    const data = await subtle().encrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      new TextEncoder().encode(JSON.stringify(obj))
    );
    return {
      v: 1,
      cipher: 'AES-GCM-256',
      kdf: 'PBKDF2-SHA256',
      iter: ITER,
      salt: bytesToB64(salt),
      iv: bytesToB64(iv),
      data: bytesToB64(new Uint8Array(data)),
    };
  }

  // 用口令解开密文包；口令不对或数据损坏时抛错
  async function decrypt(password, pack) {
    if (!pack || typeof pack.salt !== 'string' || typeof pack.iv !== 'string' || typeof pack.data !== 'string') {
      throw new Error('bad_pack');
    }
    const key = await deriveKey(password, b64ToBytes(pack.salt));
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv: b64ToBytes(pack.iv) }, key, b64ToBytes(pack.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  global.SC = global.SC || {};
  global.SC.cloud = { encrypt: encrypt, decrypt: decrypt };
})(typeof window !== 'undefined' ? window : globalThis);
