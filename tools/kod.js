#!/usr/bin/env node
// Aktivatsiya kodi yasash:
//   SESSIYA_SECRET="sirli-soz" node tools/kod.js K7M2-9QX4 2027-02-28
const L = require('../lib/license.js');
const [id, date] = process.argv.slice(2);
if (!id || !date) { console.log('Ishlatish: SESSIYA_SECRET="..." node tools/kod.js QURILMA-RAQAMI YYYY-MM-DD'); process.exit(1); }
try { console.log('\nKod:  ' + L.makeCode(process.env.SESSIYA_SECRET, id, date) + '\n(' + date + ' kunining oxirigacha, faqat shu qurilmada ishlaydi)\n'); }
catch (e) { console.error('Xato: ' + e.message); process.exit(1); }
