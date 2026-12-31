// Savollarni faqat to'g'ri kod bilan beradi. Kodsiz — har fandan 30 ta (sinov).
const fs = require('fs'), path = require('path'), L = require('../lib/license.js');
const TRIAL = 30;

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const r = L.check(process.env.SESSIYA_SECRET, req.headers['x-dev'], req.headers['x-code']);
  const status = { access: r.ok ? 'full' : 'trial', exp: r.ok ? r.exp : null, reason: r.reason || null, trialN: TRIAL };
  const fan = req.query && req.query.fan;
  if (!fan) return res.status(200).json(status);
  if (!/^[a-z0-9]+$/.test(fan)) return res.status(400).json({ error: 'fan' });
  let list;
  try { list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'private', 'fanlar', fan, 'questions.json'), 'utf8')); }
  catch (e) { return res.status(404).json({ error: 'topilmadi' }); }
  if (!r.ok) list = list.slice(0, TRIAL);
  res.status(200).json({ ...status, list });
};
