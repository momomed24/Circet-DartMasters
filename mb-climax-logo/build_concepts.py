#!/usr/bin/env python3
"""Génère les 3 concepts MB Climax (symboles + lockups) en SVG, lettres converties en tracés (Inter, licence OFL)."""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work")
FONTS = "/usr/share/fonts/opentype/inter/"
BLUE, RED, NAVY = "#0F62FE", "#F0412F", "#0B1B3A"

_cache = {}
def font(name):
    if name not in _cache:
        _cache[name] = TTFont(FONTS + name)
    return _cache[name]

def text_path(txt, fname, cap_h, x=0, baseline=0, tracking=0.0, space=None):
    """Retourne (d, xmin, xmax, x_end) : tracé du texte, cap-height = cap_h px, origine (x, baseline)."""
    f = font(fname)
    gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f["hmtx"]
    upm, cap = f["head"].unitsPerEm, f["OS/2"].sCapHeight
    s = cap_h / cap
    pen_x = x
    parts, xmin, xmax = [], 1e9, -1e9
    for ch in txt:
        gname = cmap[ord(ch)]
        adv = hmtx[gname][0] * s
        if ch == " ":
            pen_x += (space if space is not None else adv) + tracking * upm * s
            continue
        sp = SVGPathPen(gs, ntos=lambda v: ("%.2f" % v).rstrip("0").rstrip("."))
        tp = TransformPen(sp, (s, 0, 0, -s, pen_x, baseline))
        gs[gname].draw(tp)
        bp = BoundsPen(gs)
        gs[gname].draw(TransformPen(bp, (s, 0, 0, -s, pen_x, baseline)))
        if bp.bounds:
            xmin, xmax = min(xmin, bp.bounds[0]), max(xmax, bp.bounds[2])
        parts.append(sp.getCommands())
        pen_x += adv + tracking * upm * s
    return " ".join(parts), xmin, xmax, pen_x

def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}" '
            f'role="img" aria-label="{title}"><title>{title}</title>{body}</svg>\n')

def save(name, s):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(s)

# ------------------------------------------------------------------ A — Roundel MB (évolution)
def concept_a():
    # anneau en deux arcs (bleu/rouge), séparés par deux petites coupes sur la diagonale
    import math
    R, cx, cy = 112, 128, 128
    def pt(a, r=R):
        return cx + r * math.cos(math.radians(a)), cy - r * math.sin(math.radians(a))
    # bleu : de 62° à 242° en passant par 152° (côté gauche/haut), rouge : le reste ; coupes de 3°
    g = 3.0
    b0, b1 = 62 + g, 242 - g
    r0, r1 = 242 + g, 422 - g
    def arc(a0, a1):
        x0, y0 = pt(a0); x1, y1 = pt(a1)
        return f"M{x0:.2f},{y0:.2f} A{R},{R} 0 0 0 {x1:.2f},{y1:.2f}"
    ring = (f'<path d="{arc(b0, b1)}" fill="none" stroke="{BLUE}" stroke-width="18" stroke-linecap="butt"/>'
            f'<path d="{arc(r0, r1)}" fill="none" stroke="{RED}" stroke-width="18" stroke-linecap="butt"/>')
    d, x0, x1, _ = text_path("MB", "Inter-BlackItalic.otf", 74, baseline=0, tracking=-0.02)
    capw = x1 - x0
    d, x0, x1, _ = text_path("MB", "Inter-BlackItalic.otf", 74, x=128 - capw / 2 - x0, baseline=128 + 37, tracking=-0.02)
    sym = svg(256, 256, ring + f'<path d="{d}" fill="{NAVY}"/>', "MB Climax — symbole A")
    save("a-symbol.svg", sym)
    # lockup : roundel + CLIMAX
    cd, cx0, cx1, _ = text_path("CLIMAX", "Inter-ExtraBold.otf", 96, baseline=0, tracking=0.04)
    cd, cx0, cx1, _ = text_path("CLIMAX", "Inter-ExtraBold.otf", 96, x=256 + 44 - cx0, baseline=128 + 48, tracking=0.04)
    w = cx1 + 8
    body = ring + f'<path d="{d}" fill="{NAVY}"/>' + f'<path d="{cd}" fill="{NAVY}"/>'
    save("a-lockup.svg", svg(w, 256, body, "MB Climax — lockup A"))

# ------------------------------------------------------------------ B — X coupé : froid à gauche, chaud à droite
def x_mark(cx, cy, k, g=4.0):
    """X en deux moitiés (bleu à gauche, rouge à droite) séparées par une coupe verticale de 2g (unités du dessin, avant échelle k)."""
    m, e1, e2 = 26.9, 71.4, 98.3
    left = [(-e2, -e1), (-e1, -e2), (-g, -(g + m)), (-g, g + m), (-e1, e2), (-e2, e1), (-m, 0)]
    def poly(pts, color, flip):
        sx = -1 if flip else 1
        d = "M" + " L".join(f"{cx + sx * x * k:.2f},{cy + y * k:.2f}" for x, y in pts) + " Z"
        return f'<path d="{d}" fill="{color}"/>'
    return poly(left, BLUE, False) + poly(left, RED, True)

def concept_b():
    save("b-symbol.svg", svg(256, 256, x_mark(128, 128, 1.25), "MB Climax — symbole B"))
    cap = 96
    base = 128 + cap / 2
    d, x0, x1, xend = text_path("MB CLIMA", "Inter-ExtraBold.otf", cap, x=0, baseline=base, tracking=0.03, space=40)
    k = cap * 1.04 / (2 * 98.3)
    xcx = xend + 6 + 98.3 * k
    body = f'<path d="{d}" fill="{NAVY}"/>' + x_mark(xcx, 128, k)
    save("b-lockup.svg", svg(xcx + 98.3 * k + 6, 256, body, "MB Climax — lockup B"))

# ------------------------------------------------------------------ C — Ondes parallèles (flux froid / flux chaud)
def waves(cx, cy, k):
    """Deux ondes parallèles, bleue au-dessus, rouge en dessous (unités 256, centre (128,128))."""
    def wave(y, color):
        d = f"M30,{y} C72,{y-46} 106,{y-46} 128,{y} S184,{y+46} 226,{y}"
        return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="36" stroke-linecap="round"/>'
    inner = wave(80, BLUE) + wave(176, RED)
    return f'<g transform="translate({cx - 128 * k:.2f},{cy - 128 * k:.2f}) scale({k})">{inner}</g>'

def concept_c():
    save("c-symbol.svg", svg(256, 256, waves(128, 128, 1.0), "MB Climax — symbole C"))
    cap = 84
    base = 128 + cap / 2
    d1, a0, a1, e1 = text_path("MB", "Inter-Black.otf", cap, x=0, baseline=base)
    d1, a0, a1, e1 = text_path("MB", "Inter-Black.otf", cap, x=256 + 44 - a0, baseline=base)
    d2, b0, b1, e2 = text_path("CLIMAX", "Inter-Medium.otf", cap, x=0, baseline=base, tracking=0.14)
    d2, b0, b1, e2 = text_path("CLIMAX", "Inter-Medium.otf", cap, x=a1 + 30 - b0, baseline=base, tracking=0.14)
    body = waves(128, 128, 1.0) + f'<path d="{d1}" fill="{NAVY}"/><path d="{d2}" fill="{NAVY}"/>'
    save("c-lockup.svg", svg(b1 + 8, 256, body, "MB Climax — lockup C"))

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    concept_a(); concept_b(); concept_c()
    print("ok ->", OUT)
