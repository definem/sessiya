# Sessiyaga tayyorgarlik — test sayti

Backend ham, database ham yo'q. Oddiy statik sayt: HTML + CSS + JavaScript.
Har bir foydalanuvchining natijalari **faqat o'z brauzerida** (localStorage) saqlanadi.

## Tuzilishi
```
index.html            sayt
assets/app.js, .css   dastur kodi
fanlar/index.json     fanlar ro'yxati (nomi, savollar soni)
fanlar/lotin/questions.json   Lotin tili — 450 savol
tools/docx_to_json.py Word faylni saytga qo'shadigan skript
```

## Yangi fan qo'shish
Word fayl formati: `?savol`, `=noto'g'ri variant`, `+to'g'ri variant`.
```
pip install python-docx
python tools/docx_to_json.py fayl.docx fan2 "Fan nomi"
```
Keyin GitHub'ga push qiling — Vercel o'zi yangilaydi.
(`fan2` ... `fan9` — `fanlar/index.json` dagi tayyor o'rinlar.)

## Joylash
1. GitHub'da yangi repository oching va shu papkadagi hamma narsani yuklang.
2. vercel.com → Add New → Project → repository'ni tanlang → Deploy (hech narsa o'zgartirmang).
3. Umumiy havola: `https://loyiha.vercel.app/`
4. Bitta fan alohida: `https://loyiha.vercel.app/?fan=lotin`

## Kompyuterda tekshirish
`npx serve` yoki `python -m http.server` — fayl sifatida (dblclick) ochilmaydi, server kerak.

## Eslatma
Natijalar qurilmaga bog'liq: telefondagi natija kompyuterda ko'rinmaydi.
Sozlamalar → "Yuklab olish / Tiklash" orqali ko'chirish mumkin.
