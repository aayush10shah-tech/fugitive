"""Makes bedroom.jpg and lake.png from the museum's photograph.
lake.png says how much red lake to put back at each point: only on blue wall and door paint above the floor.
Where the walls are is measured from colour. How much red there was is a guess."""
import sys, numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert("RGB"); w = 900; im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
im.save("bedroom.jpg", quality=88)
a = np.asarray(im, float) / 255; l = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
M = np.array([[.4124564, .3575761, .1804375], [.2126729, .7151522, .0721750], [.0193339, .1191920, .9503041]])
x = l @ M.T / np.array([.95047, 1, 1.08883]); f = np.where(x > 216 / 24389, np.cbrt(x), (24389 / 27 * x + 16) / 116)
L, A, B = 116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])
step = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0, 1)
blue = step(-B, 0, 8) * step(L, 30, 45)                                   # blue enough, and not a dark outline
h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
floor = np.interp(xx[0], [0, .09, .25, .40, .62, 1], [.80, .74, .60, .56, .60, .60])   # where wall meets floor or bed, left to right
wall = blue * (1 - step(yy, floor - .01, floor + .02))
m = Image.fromarray((255 * wall).astype("uint8")).filter(ImageFilter.GaussianBlur(1.2)); m.save("lake.png", optimize=True)
k = lambda R: (1 - np.clip(R, .012, 1)) ** 2 / (2 * np.clip(R, .012, 1)); u = lambda K: 1 + K - np.sqrt(K * K + 2 * K)
lake = np.array([.80, .16, .42]); t = np.asarray(m, float)[..., None] / 255
n = u(k(l) + .34 * k(lake) * t); s = np.where(n <= .0031308, 12.92 * n, 1.055 * n ** (1 / 2.4) - .055)
new = Image.fromarray((255 * np.clip(s, 0, 1)).round().astype("uint8"))
if len(sys.argv) > 2:
    c = Image.new("RGB", (w * 2, h * 2), "white"); c.paste(im, (0, 0)); c.paste(new, (w, 0)); c.paste(m.convert("RGB"), (0, h)); c.resize((w, h)).save(sys.argv[2])
