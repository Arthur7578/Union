"""Draws public/paper/cotton.webp, the cotton-carton grain behind the guest's faire-part and wedding page.

Measured on a letterpress invitation on felted cotton board (the reference the couple's stationery follows):
- colour: warm grey-ivory, hue ~33°, saturation ~16%, flat across the sheet (the page keeps its own paper colour);
- grain: soft lumps 1–2 mm wide (6–10 CSS px at life size) and very low contrast (~±3/255), almost no pixel-fine noise;
- relief: it reads as relief because it is lit from the top, vertical shading about twice the horizontal;
- a faint cloudiness (the felt's flocculation) over tens of pixels.

So the tile is not noise but light: a band-passed height field, shaded from the top-left, written as
black (shadow) or white (light) with the strength in alpha. Laid over any paper colour it darkens and
lightens that colour without tinting it, and needs no blend mode. Built with FFT noise so it tiles seamlessly.

Run from apps/web: python3 scripts/paper-texture.py
"""
import numpy as np
from PIL import Image

N = 512  # one tile, shown at one CSS pixel per pixel: the grain is soft, so screen density does not matter
rng = np.random.default_rng(20261211)
fy = np.fft.fftfreq(N)[:, None]
fx = np.fft.fftfreq(N)[None, :]
f = np.hypot(fx, fy)


def band(lo_px, hi_px, aniso=1.0):
    """Periodic noise whose features are lo_px..hi_px wide (aniso < 1 stretches them across)."""
    ff = np.hypot(fx * aniso, fy)
    lo, hi = 1 / hi_px, 1 / lo_px
    env = np.exp(-0.5 * ((np.log(ff + 1e-9) - np.log(np.sqrt(lo * hi))) / (np.log(hi / lo) / 2.2)) ** 2)
    env[0, 0] = 0
    spec = np.fft.fft2(rng.standard_normal((N, N))) * env
    out = np.real(np.fft.ifft2(spec))
    return out / out.std()


def ddx(a):
    return (np.roll(a, -1, 1) - np.roll(a, 1, 1)) / 2


def ddy(a):
    return (np.roll(a, -1, 0) - np.roll(a, 1, 0)) / 2


# relief: felted lumps, a second finer tooth, slightly longer across than down (board is couched flat)
height = band(5, 15, aniso=0.85) + 0.3 * band(2, 5)
height /= height.std()
light = -(1.0 * ddy(height) + 0.45 * ddx(height))  # lit from the top, a little from the left
light /= light.std()
# flocculation: an albedo variation, not relief
cloud = band(36, 140)

shade = 0.9 * light + 0.22 * cloud  # signed, unit-ish

DARK = 0.0105   # alpha per unit of shadow: ~±2.5/255 on the paper
LIGHT = 0.075   # highlights: white over light paper moves little, so it is given more alpha
alpha = np.where(shade < 0, -shade * DARK, shade * LIGHT)
alpha = np.clip(alpha, 0, 0.22)
rgb = np.where(shade < 0, 0, 255).astype(np.uint8)
img = np.dstack([rgb, rgb, rgb, np.round(alpha * 255).astype(np.uint8)])
Image.fromarray(img, "RGBA").save("public/paper/cotton.webp", "WEBP", lossless=True, method=6)
