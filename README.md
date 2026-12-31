# Sessiyaga tayyorgarlik — pullik test sayti

Database yo'q. Kirish **qurilma raqami → aktivatsiya kodi** orqali boshqariladi.

## Tuzilishi
```
public/            ochiq sayt (index.html, assets, fanlar/index.json, config.json)
private/fanlar/    SAVOLLAR (internetda ochiq emas, faqat api/q.js orqali beriladi)
api/q.js           kodni tekshiradi, savollarni beradi (kodsiz — har fandan 30 ta)
api/bot.js         Telegram bot (chekni adminga yuboradi, kodni xaridorga beradi)
lib/license.js     kod yasash va tekshirish
tools/kod.js       aktivatsiya kodi yasash
tools/docx_to_json.py   Word faylni yangi fan sifatida qo'shish
vercel.json
```

## Bir martalik sozlash (Vercel)
1. Maxfiy so'z yarating (hech kimga bermang):
   `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`
2. Vercel → loyiha → Settings → Environment Variables →
   nomi `SESSIYA_SECRET`, qiymati shu so'z → Save → **Redeploy**.
3. `public/config.json` ichida narx, Telegram va karta raqamingizni yozing.
4. Tekshiring: `https://saytingiz/fanlar/lotin/questions.json` ochilsa **404** bo'lishi shart.

## Telegram botni ulash (bir marta)
Xaridorlar sizga emas, botga yozadi. Siz faqat chek va ✅/❌ tugmalarini ko'rasiz.
1. Telegram'da **@BotFather** → `/newbot` → bot yarating → **token** oling. Bot username'ini `public/config.json` dagi `contact` ga yozing.
2. Botga o'zingiz `/id` deb yozing — u sizning **Telegram ID**'ngizni aytadi.
3. Vercel → Settings → Environment Variables (hammasini qo'shing, keyin **Redeploy**):
   - `TG_BOT_TOKEN` — BotFather bergan token
   - `TG_ADMIN_ID` — sizning Telegram ID'ngiz
   - `TG_WEBHOOK_SECRET` — o'zingiz o'ylab topgan uzun tasodifiy so'z
   - `SESSIYA_SECRET` — (yuqoridagi maxfiy so'z)
   - `SESSIYA_EXPIRY` — kodlar amal qiladigan oxirgi kun, masalan `2027-02-28` (muddatsiz uchun `2099-12-31`)
4. Botni saytga ulang (kompyuteringizda, bir marta):
   `TG_BOT_TOKEN="..." TG_WEBHOOK_SECRET="..." node tools/set-webhook.js https://saytingiz.vercel.app`
   «Ulandi ✅» chiqishi kerak.

## Har bir xaridor uchun
1. Xaridor saytda «Kod kiritish» sahifasidan qurilma raqamini oladi, to'lov qiladi va chekni rasm qilib botga yuboradi (rasm tagiga raqamni yozadi).
2. Bot chekni sizga yuboradi. Pul kartangizga tushganini tekshirib **✅ Tasdiqlash** ni bosasiz.
3. Bot kodni xaridorga o'zi yuboradi. Siz hech kim bilan yozishmaysiz.
- Qo'lda kod kerak bo'lsa: botga `/kod K7M2-9QX4 2027-02-28` deb yozing (faqat sizda ishlaydi) yoki `SESSIYA_SECRET="..." node tools/kod.js K7M2-9QX4 2027-02-28`.

## Kompyuterda sinash
`SESSIYA_SECRET="test" node tools/dev-server.js` → http://localhost:3000

## Cheklovlar
- Kod faqat o'sha qurilma raqami uchun ishlaydi. Brauzer ma'lumotlari tozalansa raqam o'zgaradi — yangi kod yasaysiz.
- Bir xaridorga 2 qurilma kerak bo'lsa (telefon + kompyuter), ikkala raqamni yuborsin, 2 ta kod yasaysiz.
- Skrinshot yoki qo'lda ko'chirishni hech qanday usul to'liq to'xtata olmaydi.
