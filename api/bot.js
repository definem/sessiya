// Telegram bot (webhook). Xaridorlar faqat botga yozadi; admin faqat chek va 2 ta tugmani ko'radi.
// Kerakli sozlamalar (Vercel → Environment Variables):
//   TG_BOT_TOKEN, TG_ADMIN_ID, TG_WEBHOOK_SECRET, SESSIYA_SECRET, SESSIYA_EXPIRY (YYYY-MM-DD)
const fs = require('fs'), path = require('path'), L = require('../lib/license.js');
const E = process.env;
const tg = (method, body) => fetch(`https://api.telegram.org/bot${E.TG_BOT_TOKEN}/${method}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
}).then(r => r.json()).catch(e => ({ ok: false, error: String(e) }));
const cfg = () => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'config.json'), 'utf8')); } catch (e) { return {}; } };
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const ID_RE = /\b([A-HJ-NP-Z2-9]{4})[-\s]?([A-HJ-NP-Z2-9]{4})\b/;
const isAdmin = id => E.TG_ADMIN_ID && String(id) === String(E.TG_ADMIN_ID);
const ddmmyyyy = iso => iso.split('-').reverse().join('.');
const expiryOK = () => /^\d{4}-\d{2}-\d{2}$/.test(E.SESSIYA_EXPIRY || '');

const SITE = 'https://sessiyaa.vercel.app';
// /start va oddiy matn: faqat qisqa salomlashuv (to'lov ham, ma'lumot ham yo'q)
function hello() {
  return 'Assalomu alaykum! 👋 Bu DNT sessiya test saytining yordamchi boti.\n\nSayt haqida ma’lumot uchun /sayt ni bosing.\nTo‘lov tartibini ko‘rish uchun esa /tolov ni bosing.';
}
// /sayt: sayt haqida ma'lumot
function about() {
  const c = cfg();
  return '<b>DNT sessiya testlari</b> 📚\n\n' +
    '✅ 9 ta fan, imtihonda tushadigan savollar\n' +
    '✅ Har testda 30 ta savol, takrorlanmaydi\n' +
    '✅ Javob darhol yashil yoki qizil — yodlash uchun qulay\n' +
    '✅ Xatolar ustida alohida ishlash rejimi\n' +
    '✅ Statistika: qaysi fandan qanchalik tayyorsiz\n' +
    '✅ Imtihon sanasi kiritilsa, qaysi fanga birinchi tayyorlanishni aytadi\n' +
    '✅ Telefon va kompyuterga moslangan dizayn\n\n' +
    'Har fandan 30 ta savol bepul sinab ko‘rish mumkin.\n' +
    'Sayt: ' + esc(c.site || SITE);
}
// /tolov: to'lov tartibi
function payInfo() {
  const c = cfg();
  return `To‘liq kirish narxi: <b>${esc(c.price || '')}</b>\n\n` +
    `1. Saytda «To‘liq kirish» sahifasini oching va <b>qurilma raqamingizni</b> ko‘ring (masalan <code>K7M2-9QX4</code>).\n` +
    (c.pay ? `2. To‘lov qiling: ${esc(c.pay)}\n` : `2. To‘lov qiling.\n`) +
    `3. To‘lov chekini <b>rasm</b> qilib shu yerga yuboring, rasm tagiga qurilma raqamini yozing.\n\n` +
    `Tekshirilgach, kod shu yerga avtomatik keladi.`;
}
const say = (chat_id, text, extra) => tg('sendMessage', { chat_id, text, parse_mode: 'HTML', ...extra });

async function onMessage(m) {
  if (!m.chat || m.chat.type !== 'private' || !m.from) return;
  const chat = m.chat.id, text = (m.text || '').trim();
  if (/^\/sayt\b/.test(text)) return say(chat, about());
  if (/^\/tolov\b/.test(text)) return say(chat, payInfo());
  if (/^\/id\b/.test(text)) return say(chat, `Sizning Telegram ID: <code>${m.from.id}</code>`);
  // admin: qo'lda kod
  if (isAdmin(m.from.id) && /^\/kod\b/.test(text)) {
    const [, idRaw, date] = text.split(/\s+/);
    try { return say(chat, `<code>${esc(L.makeCode(E.SESSIYA_SECRET, idRaw, date || E.SESSIYA_EXPIRY))}</code>`); }
    catch (e) { return say(chat, 'Xato: ' + esc(e.message) + '\nIshlatish: /kod QURILMA-RAQAMI [YYYY-MM-DD]'); }
  }
  const media = (m.photo && m.photo.length && { type: 'photo', file: m.photo[m.photo.length - 1].file_id }) ||
                (m.document && { type: 'document', file: m.document.file_id });
  if (!media) return say(chat, hello());                          // oddiy matn: faqat avtomatik javob, adminga o'tmaydi
  const mt = (m.caption || '').toUpperCase().match(ID_RE);
  if (!mt) return say(chat, 'Rasm tagiga <b>qurilma raqamingizni</b> yozib qayta yuboring (masalan <code>K7M2-9QX4</code>). Raqamni saytdagi «Kod kiritish» sahifasidan olasiz.');
  const id = mt[1] + mt[2], who = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ');
  const label = expiryOK() ? ` (${ddmmyyyy(E.SESSIYA_EXPIRY)} gacha)` : '';
  const r = await tg(media.type === 'photo' ? 'sendPhoto' : 'sendDocument', {
    chat_id: E.TG_ADMIN_ID, [media.type]: media.file, parse_mode: 'HTML',
    caption: `🧾 Yangi to‘lov\nQurilma: <code>${id.slice(0, 4)}-${id.slice(4)}</code>\nKimdan: ${esc(who)}`,
    reply_markup: { inline_keyboard: [[{ text: '✅ Tasdiqlash' + label, callback_data: `ok:${chat}:${id}` }, { text: '❌ Rad', callback_data: `no:${chat}` }]] }
  });
  return say(chat, r.ok ? 'Chek qabul qilindi ✅ Tekshirilgach, kod shu yerga keladi.' : 'Hozir chekni yuborib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.');
}

async function onCallback(q) {
  const answer = (text, alert) => tg('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: !!alert });
  if (!isAdmin(q.from && q.from.id)) return answer('Ruxsat yo‘q', true);
  const d = q.data || '', ok = d.match(/^ok:(\d{1,15}):([A-HJ-NP-Z2-9]{8})$/), no = d.match(/^no:(\d{1,15})$/);
  const msg = q.message;
  const done = status => tg('editMessageCaption', { chat_id: msg.chat.id, message_id: msg.message_id, caption: (msg.caption || '') + '\n\n' + status, reply_markup: { inline_keyboard: [] } });
  if (ok) {
    if (!expiryOK()) return answer('Vercel’da SESSIYA_EXPIRY (YYYY-MM-DD) sozlanmagan', true);
    let code; try { code = L.makeCode(E.SESSIYA_SECRET, ok[2], E.SESSIYA_EXPIRY); } catch (e) { return answer('Xato: ' + e.message, true); }
    const s = await say(ok[1], `✅ <b>To‘lov tasdiqlandi!</b>\n\nKodingiz:\n<code>${code}</code>\n\nSaytda «Kod kiritish» sahifasiga shu kodni kiriting. Kod <b>${ddmmyyyy(E.SESSIYA_EXPIRY)}</b> gacha amal qiladi va faqat shu qurilmada ishlaydi.`);
    await done(s.ok ? '✅ Tasdiqlandi, kod yuborildi' : '⚠️ Kod yuborilmadi (foydalanuvchi botni to‘xtatgan bo‘lishi mumkin)');
    return answer(s.ok ? 'Kod yuborildi' : 'Foydalanuvchiga yuborib bo‘lmadi', !s.ok);
  }
  if (no) {
    await say(no[1], '❌ To‘lov topilmadi. To‘lov qilgan bo‘lsangiz, chekni aniq ko‘rinadigan qilib qayta yuboring.');
    await done('❌ Rad etildi'); return answer('Rad etildi');
  }
  return answer('Noma’lum tugma');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).json({ ok: true });
  if (!E.TG_WEBHOOK_SECRET || req.headers['x-telegram-bot-api-secret-token'] !== E.TG_WEBHOOK_SECRET) return res.status(401).json({ error: 'secret' });
  let u = req.body; if (typeof u === 'string') { try { u = JSON.parse(u); } catch (e) { u = null; } }
  try { if (u && u.message) await onMessage(u.message); else if (u && u.callback_query) await onCallback(u.callback_query); }
  catch (e) { console.error('bot xato', e); }
  res.status(200).json({ ok: true });                              // Telegram qayta yubormasligi uchun doim 200
};
