#!/usr/bin/env python3
"""スマホ向けの小さい絵(static/lite/<もとと同じ道>.webp)を、もとの PNG から作る。

  python3 scripts/make-lite.py          もとの絵が変わったもの、まだ無いものだけ作る
  python3 scripts/make-lite.py --all    全部作り直す
  python3 scripts/make-lite.py --note   作らずに、いまの絵を「合っている」と控えに書くだけ

スマホ(src/chars.ts の LITE)は、ここで作った絵を読む。もとの絵(static/assets/、static/props/)を
差し替えたら、これを回さないと、スマホだけ前の絵のままになる。
もとの絵の中身の印(sha256)を scripts/lite-manifest.json に控え、build.mjs が、合わないものを知らせる。

大きさは、2026-12-09 に作者が別のセッションで作ったものに合わせた:
  立ち絵 60%(880×2010 → 528×1206)、顔アイコン 50%、背景 2/3(1920×1080 → 1280×720)、小物 60%。
Pillow(WebP を書けるもの)が要る。
"""
import hashlib
import json
import os
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'static')
MANIFEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lite-manifest.json')
QUALITY = 86


def scale_of(rel: str) -> float:
    if '/bg/' in rel:
        return 2 / 3
    if rel.endswith('_icon') or '_icon_' in rel:
        return 0.5
    return 0.6


def sources() -> list[str]:
    out = []
    for top in ('assets/characters', 'assets/bg', 'props'):
        for d, _, fs in os.walk(os.path.join(ROOT, top)):
            for f in fs:
                if f.endswith('.png'):
                    out.append(os.path.relpath(os.path.join(d, f), ROOT).replace(os.sep, '/')[:-4])
    return sorted(out)


def digest(path: str) -> str:
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def main() -> None:
    every = '--all' in sys.argv
    note = '--note' in sys.argv
    old = json.load(open(MANIFEST, encoding='utf-8')) if os.path.exists(MANIFEST) else {}
    new = {}
    made = 0
    for rel in sources():
        src = os.path.join(ROOT, rel + '.png')
        dst = os.path.join(ROOT, 'lite', rel + '.webp')
        h = digest(src)
        new[rel] = h
        if note or (not every and old.get(rel) == h and os.path.exists(dst)):
            continue
        im = Image.open(src)
        im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
        k = scale_of(rel)
        size = (round(im.width * k), round(im.height * k))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        im.resize(size, Image.LANCZOS).save(dst, 'WEBP', quality=QUALITY, method=6)
        made += 1
        print(f'{rel}: {im.width}×{im.height} → {size[0]}×{size[1]}')
    # もとの絵が無くなった小さい絵は消す
    for d, _, fs in os.walk(os.path.join(ROOT, 'lite')):
        for f in fs:
            rel = os.path.relpath(os.path.join(d, f), os.path.join(ROOT, 'lite')).replace(os.sep, '/')[:-5]
            if f.endswith('.webp') and rel not in new:
                os.remove(os.path.join(d, f))
                print(f'{rel}: もとの絵が無いので消した')
    with open(MANIFEST, 'w', encoding='utf-8') as f:
        json.dump(new, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    print(f'作った {made} 枚 / もとの絵 {len(new)} 枚')


if __name__ == '__main__':
    main()
