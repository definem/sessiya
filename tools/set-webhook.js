#!/usr/bin/env node
// Botni saytga ulash (bir marta):
//   TG_BOT_TOKEN="..." TG_WEBHOOK_SECRET="..." node tools/set-webhook.js https://saytingiz.vercel.app
const [site] = process.argv.slice(2), T = process.env.TG_BOT_TOKEN, S = process.env.TG_WEBHOOK_SECRET;
if (!site || !T || !S) { console.log('Ishlatish: TG_BOT_TOKEN="..." TG_WEBHOOK_SECRET="..." node tools/set-webhook.js https://saytingiz.vercel.app'); process.exit(1); }
fetch(`https://api.telegram.org/bot${T}/setWebhook`, { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ url: site.replace(/\/$/, '') + '/api/bot', secret_token: S, allowed_updates: ['message', 'callback_query'] }) })
  .then(r => r.json()).then(j => console.log(j.ok ? 'Ulandi ✅' : 'Xato: ' + JSON.stringify(j)));
