#!/usr/bin/env python3
"""作者のキャラクターシート(1枚に5ポーズ、背景は透明)から、立ち絵25枚を切り出す。

いまの立ち絵に、頭の位置と大きさが重なるように置く(表情を替えたときにずれないように)。

使い方:
  pip install opencv-python-headless numpy pillow
  python3 scripts/sheet-to-sprites.py --sheets <シートのフォルダ> --ref static/assets/characters --out <出力フォルダ>

  --sheets  cocoa.webp(png でもよい)、chino、rize、chiya、sharo の5枚を置いたフォルダ
  --ref     いまの立ち絵({who}.png と {who}_smile / _surprise / _trouble / _proud .png)のフォルダ。
            出力先とは別のフォルダにすること(同じにすると、作りながら見本が書きかわる)
  --out     出力先。できた絵を目で見てから、static/assets/characters/ に写す
  --size    出す絵の大きさ(既定は見本と同じ)。例: 880x2010
  --pad-x   見本より左右に広い絵を作るとき、片側に足す幅(既定 0)

2026-12-09 に、800×1200 の絵(腰まで)を見本に、全身のシートから
  --size 880x2010 --pad-x 40
で作った。次に差し替えるときは、いまの絵(880×2010)が見本なので、どちらも付けない。

やっていること:
  1. シートを、つながった部分(透明でない所)で5体に分ける。小さい印(漫符)は、いちばん近い体に付ける
  2. 1体ずつ、見本の5枚と特徴点(SIFT)で突き合わせ、どの表情かを決める(5体が別々の表情になるはず)
  3. 倍率はキャラごとに1つ(頭の特徴点から求めた5つの値の真ん中)。位置は体ごとに、頭の特徴点で合わせる。
     体のポーズは描き直しで少し違うことがあるので、頭だけで合わせる
  4. 透明のふちがにじまないよう、色に透明度を掛けてから拡大して書き出す

終わりに、体ごとの頭のずれ(px)と、絵のはしに触れているか(シートのはしで切れているか)を出す。
頭のずれの真ん中が 2px を超えたら、絵を重ねて目で確かめること。
"""
import argparse
import os
import sys

import cv2
import numpy as np
from PIL import Image

WHO = ['cocoa', 'chino', 'rize', 'chiya', 'sharo']
FACES = ['', '_smile', '_surprise', '_trouble', '_proud']
HEAD_Y = 520  # 見本の絵で、これより上の特徴点を「頭」とみなす


def gray_on_white(rgba):
    a = rgba[:, :, 3:4].astype(np.float32) / 255
    rgb = rgba[:, :, :3].astype(np.float32) * a + 255 * (1 - a)
    return cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2GRAY)


def fit_scale(src, dst):
    ms, md = src.mean(0), dst.mean(0)
    return float(((src - ms) * (dst - md)).sum() / ((src - ms) ** 2).sum())


def find_sheet(folder, who):
    for ext in ('webp', 'png'):
        p = os.path.join(folder, f'{who}.{ext}')
        if os.path.exists(p):
            return p
    sys.exit(f'シートが無い: {folder}/{who}.webp か .png')


def split(sheet):
    """5体に分ける。返すのは (切り出した絵, シートのはしに触れている辺) の並び(左から)"""
    h, w = sheet.shape[:2]
    n, lab, stats, _ = cv2.connectedComponentsWithStats((sheet[:, :, 3] > 16).astype(np.uint8), connectivity=8)
    comps = [(i, *stats[i]) for i in range(1, n)]
    big = sorted([t for t in comps if t[5] > 20000], key=lambda t: t[1])
    small = [t for t in comps if 12 <= t[5] <= 20000]
    if len(big) != 5:
        sys.exit(f'体が5つに分かれない({len(big)} 個)。体どうしがつながっていないか、シートを見ること')
    ids = [[i] for (i, *_r) in big]
    boxes = [[x, y, x + bw, y + bh] for (_i, x, y, bw, bh, _a) in big]
    dts = [cv2.distanceTransform((lab != i).astype(np.uint8), cv2.DIST_L2, 5) for (i, *_r) in big]
    for (i, x, y, bw, bh, _a) in small:
        m = lab == i
        j = int(np.argmin([float(dt[m].min()) for dt in dts]))
        ids[j].append(i)
        b = boxes[j]
        boxes[j] = [min(b[0], x), min(b[1], y), max(b[2], x + bw), max(b[3], y + bh)]
    out = []
    for (i, x, y, bw, bh, _a), idl, (x0, y0, x1, y1) in zip(big, ids, boxes):
        crop = sheet[y0:y1, x0:x1].copy()
        crop[~np.isin(lab[y0:y1, x0:x1], idl)] = 0
        touch = ('左' if x == 0 else '') + ('右' if x + bw == w else '') + ('上' if y == 0 else '') + ('下' if y + bh == h else '')
        out.append((crop, touch))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheets', required=True)
    ap.add_argument('--ref', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--size')
    ap.add_argument('--pad-x', type=int, default=0)
    a = ap.parse_args()
    if os.path.abspath(a.ref) == os.path.abspath(a.out):
        sys.exit('--ref と --out は別のフォルダにする')
    os.makedirs(a.out, exist_ok=True)
    sift = cv2.SIFT_create(nfeatures=6000, contrastThreshold=0.01)
    pad = np.array([a.pad_x, 0])
    bad = False
    for who in WHO:
        sheet = np.array(Image.open(find_sheet(a.sheets, who)).convert('RGBA'))
        refs = [np.array(Image.open(os.path.join(a.ref, who + f + '.png')).convert('RGBA')) for f in FACES]
        W, H = (int(v) for v in a.size.split('x')) if a.size else (refs[0].shape[1], refs[0].shape[0])
        refk = [sift.detectAndCompute(gray_on_white(r), None) for r in refs]
        figs = []
        for crop, touch in split(sheet):
            # 特徴を見つけやすいよう、2倍にしてから探す
            k1, d1 = sift.detectAndCompute(cv2.resize(gray_on_white(crop), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC), None)
            best = (0, -1, None, None)
            for j, (k2, d2) in enumerate(refk):
                good = [p for p, q in cv2.BFMatcher().knnMatch(d1, d2, k=2) if p.distance < 0.75 * q.distance]
                if len(good) < 8:
                    continue
                src = np.float32([k1[m.queryIdx].pt for m in good]) / 2
                dst = np.float32([k2[m.trainIdx].pt for m in good])
                _m, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=3.0, maxIters=5000, confidence=0.999)
                inl = inl.ravel().astype(bool)
                if inl.sum() > best[0]:
                    best = (int(inl.sum()), j, src[inl], dst[inl])
            n, j, src, dst = best
            if j < 0:
                sys.exit(f'{who}: 見本と合う体が見つからない')
            head = dst[:, 1] < HEAD_Y
            figs.append({'face': FACES[j], 'crop': crop, 'touch': touch, 'src': src[head], 'dst': dst[head], 'n': n})
        if sorted(f['face'] for f in figs) != sorted(FACES):
            sys.exit(f'{who}: 表情が重なった({[f["face"] or "(ふつう)" for f in figs]})')
        scale = float(np.median([fit_scale(f['src'], f['dst']) for f in figs]))
        for f in figs:
            t = f['dst'].mean(0) - scale * f['src'].mean(0) + pad
            bottom = scale * f['crop'].shape[0] + t[1]
            px = f['crop'].astype(np.float32) / 255
            px[:, :, :3] *= px[:, :, 3:4]
            m = np.float32([[scale, 0, t[0]], [0, scale, t[1]]])
            o = np.clip(cv2.warpAffine(px, m, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=0), 0, 1)
            al = o[:, :, 3:4]
            rgb = np.where(al > 1e-4, o[:, :, :3] / np.maximum(al, 1e-4), 0)
            new = (np.dstack([np.clip(rgb, 0, 1), al]) * 255 + 0.5).astype(np.uint8)
            new[new[:, :, 3] < 3] = 0
            name = who + f['face']
            Image.fromarray(new).save(os.path.join(a.out, name + '.png'), optimize=True)
            ys, xs = np.where(new[:, :, 3] > 16)
            err = np.hypot(*(f['src'] * scale + t - pad - f['dst']).T)
            edge = ('左' if xs.min() == 0 else '') + ('右' if xs.max() == W - 1 else '') + ('下' if ys.max() == H - 1 and bottom > H else '')
            note = ''
            if edge:
                note += f' 絵のはしで切れた:{edge}'
            if f['touch']:
                note += f' シートのはしで切れている:{f["touch"]}'
            if np.median(err) > 2:
                note += ' 頭のずれが大きい'
                bad = True
            print(f'{name:<15} 倍率 {scale:.4f} 頭のずれ 真ん中 {np.median(err):.2f}px 9割 {np.percentile(err, 90):.2f}px 絵の範囲 x {xs.min()}〜{xs.max()} y {ys.min()}〜{ys.max()}{note}')
    print('頭のずれが大きい絵がある。重ねて確かめること' if bad else '25枚できた')


if __name__ == '__main__':
    main()
