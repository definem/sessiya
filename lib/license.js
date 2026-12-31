// Qurilma raqami + sir -> aktivatsiya kodi (database kerak emas)
const crypto = require('crypto');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';          // 0,1,O,I yo'q — adashmaslik uchun

function enc(buf, n) {
  let out = '', bits = 0, val = 0;
  for (const b of buf) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5 && out.length < n) { out += ALPHA[(val >>> (bits - 5)) & 31]; bits -= 5; }
    val &= (1 << bits) - 1;
  }
  return out;
}
const normId = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const validId = id => /^[A-HJ-NP-Z2-9]{8}$/.test(id);
const sig = (secret, id, ymd) => enc(crypto.createHmac('sha256', secret).update(id + '|' + ymd).digest(), 10);

// dateISO: '2027-02-28' — shu kunning oxirigacha (Toshkent vaqti) amal qiladi
function makeCode(secret, idRaw, dateISO) {
  const id = normId(idRaw);
  if (!secret) throw new Error('SESSIYA_SECRET berilmagan');
  if (!validId(id)) throw new Error('Qurilma raqami noto‘g‘ri (8 ta belgi bo‘lishi kerak)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) throw new Error('Sana YYYY-MM-DD ko‘rinishida bo‘lsin');
  const ymd = dateISO.replace(/-/g, '').slice(2), s = sig(secret, id, ymd);
  return `${ymd}-${s.slice(0, 5)}-${s.slice(5)}`;
}

function check(secret, idRaw, codeRaw, now = Date.now()) {
  const id = normId(idRaw), c = String(codeRaw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!secret || !c) return { ok: false };
  if (!validId(id) || c.length !== 16 || !/^\d{6}/.test(c)) return { ok: false, reason: 'bad' };
  const ymd = c.slice(0, 6), a = Buffer.from(c.slice(6)), b = Buffer.from(sig(secret, id, ymd));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'bad' };
  const exp = Date.parse(`20${ymd.slice(0, 2)}-${ymd.slice(2, 4)}-${ymd.slice(4, 6)}T23:59:59+05:00`);
  if (isNaN(exp)) return { ok: false, reason: 'bad' };
  if (exp < now) return { ok: false, reason: 'expired', exp };
  return { ok: true, exp };
}
module.exports = { makeCode, check, normId, validId, ALPHA };
