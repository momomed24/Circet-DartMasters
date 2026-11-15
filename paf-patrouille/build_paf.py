#!/usr/bin/env python3
"""Remplace l'homme du milieu de 'La PAF Patrouille' par la photo à lunettes ; export PNG transparent 300 dpi (DTF)."""
import numpy as np, cv2
from PIL import Image, ImageFilter, ImageDraw
import sys
from scipy import ndimage as ndi

S = 5                                   # facteur d'agrandissement de la base 671x619 -> 3355x3095
src = Image.open("src/paf.png").convert("RGB")
cut = Image.open("work/paf-cut.png").convert("RGBA")
W, H = src.size

# ---------- 1. masque du logo (couleurs vives / clairs, zone basse) ----------
hsv = np.array(src.convert("HSV")).astype(float)
Sat, Val = hsv[..., 1], hsv[..., 2]
m = ((Val > 95) | (Sat > 120)).astype(np.uint8)
zone = np.zeros_like(m); zone[262:568, 170:508] = 1
m = m * zone
m = ndi.binary_closing(m, iterations=3)
m = ndi.binary_fill_holes(m)
lab, n = ndi.label(m)
sizes = ndi.sum(m, lab, range(1, n + 1))
logo = (lab == (1 + int(np.argmax(sizes)))).astype(np.uint8)
logo = (logo & ~((Val < 45) & (Sat < 200))).astype(np.uint8)
logo = ndi.binary_opening(logo, iterations=3).astype(np.uint8)
lab2, n2 = ndi.label(logo); sz2 = ndi.sum(logo, lab2, range(1, n2 + 1)); logo = (lab2 == (1 + int(np.argmax(sz2)))).astype(np.uint8)
logo = ndi.binary_fill_holes(logo).astype(np.uint8)
logo_a = Image.fromarray(logo * 255).filter(ImageFilter.GaussianBlur(0.8))
logo_a.save("work/logo-mask.png")

# ---------- 2. hommes de gauche/droite : on n'efface que la tête/le cou de l'ancien homme du milieu ----------
clear = Image.new("L", (W, H), 0)
cd = ImageDraw.Draw(clear)
cd.polygon([(262, 0), (430, 0), (432, 150), (410, 215), (395, 262), (300, 262), (268, 215)], fill=255)   # tête + cou
cd.polygon([(300, 195), (408, 195), (424, 345), (288, 345)], fill=255)                                     # centre du buste
cd.rectangle([158, 417, 216, 450], fill=255); cd.rectangle([460, 423, 512, 452], fill=255)   # taches noires sous les coins du logo
clear = clear.filter(ImageFilter.GaussianBlur(2.2))                                                       # bord adouci
a_lr = np.array(cut.split()[3]).astype(float) / 255
a_lr *= 1 - np.array(clear).astype(float) / 255
# on retire le logo (repris à part) et on lisse/épure les bords : alpha agrandi, flou, courbe en S
a_lr *= 1 - np.array(logo_a).astype(float) / 255
# fondu doux du bas des corps (comme dans l'original, qui se fond dans le noir)
yy = np.arange(H)[:, None].repeat(W, 1)
fade = np.clip((445 - yy) / 40.0, 0, 1)
a_lr *= fade
# suppression des petites taches isolées
lab, n = ndi.label(a_lr > 0.5)
sizes = ndi.sum(a_lr > 0.5, lab, range(1, n + 1)) if n else []
keep = np.zeros_like(a_lr, bool)
for i, sz in enumerate(sizes, 1):
    if sz > 1500: keep |= lab == i
a_lr *= ndi.binary_dilation(keep, iterations=3)
A0 = Image.fromarray((a_lr * 255).astype(np.uint8)).resize((W * S, H * S), Image.BICUBIC)
def smooth(img, sigma, lo, hi):
    x = np.array(img.filter(ImageFilter.GaussianBlur(sigma))).astype(float) / 255
    x = np.clip((x - lo) / (hi - lo), 0, 1)
    return x * x * (3 - 2 * x)
A_fine = smooth(A0, S * 0.9, 0.35, 0.65)           # cheveux, visages : bord précis
A_body = smooth(A0, S * 3.2, 0.42, 0.58)           # vêtements sombres : bord lisse et propre
wy = np.clip((np.arange(H * S)[:, None] / S - 215) / 40.0, 0, 1)   # 0 en haut -> 1 en bas (y 215..255)
A = A_fine * (1 - wy) + A_body * wy
rgb_people = src.resize((W * S, H * S), Image.LANCZOS)
people_u = rgb_people.convert("RGBA"); people_u.putalpha(Image.fromarray((A * 255).astype(np.uint8)))
people_u = people_u.filter(ImageFilter.UnsharpMask(radius=2.2, percent=90, threshold=2))

lg = src.convert("RGBA"); lg.putalpha(logo_a); logo_layer = lg

# ---------- 3. nouvel homme (haute résolution) ----------
man = Image.open("work/lunettes-cut.png").convert("RGBA")
mw, mh = man.size
# épaules : on prolonge de chaque côté en reflétant une bande de costume, bords de l'épaule en pente
ext = 190
arr = np.array(man)
canvas = np.zeros((mh, mw + 2 * ext, 4), np.uint8)
canvas[:, ext:ext + mw] = arr
ys = 1760                                  # hauteur où l'épaule touche le bord du cadre
slope = np.tan(np.radians(16))
for d in range(1, ext + 1):
    top = int(ys + d * slope)
    # gauche : pixel (-d) <- pixel (+d) ; droite : symétrique
    canvas[top:, ext - d] = arr[top:, min(d, mw - 1)]
    canvas[top:, ext + mw - 1 + d] = arr[top:, max(mw - 1 - d, 0)]
    # remplit l'alpha sous la pente
    canvas[top:, ext - d, 3] = 255
    canvas[top:, ext + mw - 1 + d, 3] = 255
man = Image.fromarray(canvas)
# dimensionnement : hauteur de tête (cheveux->menton) ~ 190 px de la base ; en px haute-def : * S
head_h_src = (1700 - 524)                   # mesuré sur la photo d'origine (px)
scale = (182 * S) / head_h_src
mw2, mh2 = int(man.width * scale), int(man.height * scale)
man = man.resize((mw2, mh2), Image.LANCZOS)
cx_dst = int(337 * S); top_dst = int(22 * S)
x0 = cx_dst - mw2 // 2
y0 = top_dst - int(524 * scale)

# ---------- 4. assemblage en haute définition ----------
BW, BH = W * S, H * S
def up(im):
    im = im.resize((BW, BH), Image.LANCZOS)
    return im
logo_u = up(logo_layer).filter(ImageFilter.UnsharpMask(radius=2.2, percent=110, threshold=2))
out = Image.new("RGBA", (BW, BH), (0, 0, 0, 0))
out.alpha_composite(man, (x0, y0)) if (x0 >= 0 and y0 >= 0) else out.paste(man, (x0, y0), man)
out.alpha_composite(people_u)
out.alpha_composite(logo_u)
out.save("work/composite-raw.png")
print("raw", out.size, "man at", x0, y0, "size", man.size)
