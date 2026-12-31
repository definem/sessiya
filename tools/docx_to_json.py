#!/usr/bin/env python3
"""Word (.docx) fayldagi testlarni saytga qo'shadi.

Ishlatish:
  python tools/docx_to_json.py fayl.docx lotin "Lotin tili"

Fayl formati:  ?savol   =noto'g'ri variant   +to'g'ri variant
"""
import sys, json, os
import docx

def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    src, fid, name = sys.argv[1], sys.argv[2], sys.argv[3]
    qs, cur = [], None
    for p in docx.Document(src).paragraphs:
        t = p.text.strip()
        if not t:
            continue
        if t[0] == '?':
            cur = {"q": t.lstrip("?").strip(), "o": [], "a": None}
            qs.append(cur)
        elif t[0] in '=+' and cur is not None:
            if t[0] == '+':
                if cur["a"] is not None:
                    print("OGOHLANTIRISH: bir nechta '+':", cur["q"])
                cur["a"] = len(cur["o"])
            cur["o"].append(t[1:].strip())
        else:
            print("Tushunarsiz qator:", t[:80])
    bad = [q["q"] for q in qs if q["a"] is None or len(q["o"]) < 2]
    if bad:
        sys.exit("Xato: to'g'ri javobi yo'q yoki variantlari kam savollar:\n" + "\n".join(bad))
    for i, q in enumerate(qs):
        q["id"] = i + 1
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    d = os.path.join(root, "private", "fanlar", fid)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "questions.json"), "w", encoding="utf-8") as f:
        json.dump(qs, f, ensure_ascii=False, separators=(",", ":"))
    ip = os.path.join(root, "public", "fanlar", "index.json")
    idx = json.load(open(ip, encoding="utf-8"))
    for s in idx:
        if s["id"] == fid:
            s.update(name=name, total=len(qs), ready=True)
            break
    else:
        idx.append({"id": fid, "name": name, "total": len(qs), "ready": True})
    json.dump(idx, open(ip, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"Tayyor: {fid} — {len(qs)} ta savol")

main()
