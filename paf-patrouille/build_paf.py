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
cd.polygon([(262, 0), (424, 0), (424, 141), (395, 143), (386, 162), (353, 197), (334, 194), (316, 176), (292, 178), (268, 150)], fill=255)   # tête seule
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

# ---------- 3. nouvel homme : tête seule (haute résolution), posée dans le col du blouson d'origine ----------
man = Image.open("work/lunettes-cut.png").convert("RGBA")
CHIN_Y, CHIN_X, HAIR_Y = 1700, 600, 524          # repères mesurés sur la photo d'origine
a_m = np.array(man.split()[3]).astype(float)
yy_m = np.arange(man.height)[:, None]
a_m *= np.clip((1765 - yy_m) / 75.0, 0, 1)        # fondu sous le menton : la tête se pose dans le col
# sous le niveau des oreilles on ne garde que le visage/cou (on retire chemise, col et veste beige de la photo)
hsv_m = np.array(man.convert("RGB").convert("HSV")).astype(float)
skin_or_beard = ((hsv_m[..., 1] > 48) | (hsv_m[..., 2] < 120)).astype(np.uint8)       # peau / barbe, pas chemise ni veste beige
skin_or_beard = ndi.binary_opening(skin_or_beard, iterations=3)
skin_or_beard = ndi.binary_closing(skin_or_beard, iterations=6)
skin_or_beard = ndi.binary_fill_holes(skin_or_beard)
keep = np.where(np.arange(man.height)[:, None] < 1450, 1.0, skin_or_beard.astype(float))
keep = np.array(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(float) / 255
a_m *= keep
man.putalpha(Image.fromarray(a_m.astype(np.uint8)))
man = man.crop((0, 0, man.width, 1800))
scale = (172 * S) / (CHIN_Y - HAIR_Y)
man = man.resize((int(man.width * scale), int(man.height * scale)), Image.LANCZOS)
x0 = int(345 * S - CHIN_X * scale)
y0 = int(194 * S - CHIN_Y * scale)

# ---------- 4. assemblage en haute définition ----------
BW, BH = W * S, H * S
logo_u = logo_layer.resize((BW, BH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2.2, percent=110, threshold=2))
out = Image.new("RGBA", (BW, BH), (0, 0, 0, 0))
out.alpha_composite(people_u)
tmp = Image.new("RGBA", (BW, BH), (0, 0, 0, 0)); tmp.paste(man, (x0, y0), man)
out.alpha_composite(tmp)
out.alpha_composite(logo_u)
out.save("work/composite-raw.png")
print("raw", out.size, "head at", x0, y0, "size", man.size)
