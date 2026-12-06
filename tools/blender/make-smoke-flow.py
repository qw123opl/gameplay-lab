"""Bake a seamless, grayscale ink-flow tile. Run with uv run --with pillow."""
import math
import random
from pathlib import Path
from PIL import Image

rng = random.Random(408)
size = 256
grids = {n: [rng.uniform(-1, 1) for _ in range(n*n)] for n in (3, 5, 9, 18, 36, 72)}


def noise(x, y, n):
    grid = grids[n]
    x, y = x*n, y*n
    i, j = math.floor(x), math.floor(y)
    u, v = x-i, y-j
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    a, b = grid[(j % n)*n+i % n], grid[(j % n)*n+(i+1) % n]
    c, d = grid[((j+1) % n)*n+i % n], grid[((j+1) % n)*n+(i+1) % n]
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v


def pigment(x, y):
    # Domain-warp two periodic fields twice to fold their contours into eddies.
    u = x+.18*noise(x, y, 3)+.042*noise(x, y, 9)
    v = y+.19*noise(x+.39, y-.25, 3)+.041*noise(y, x, 9)
    u, v = u+.071*noise(v, u, 5), v+.082*noise(u+.32, v, 5)
    clouds = .61*noise(u, v, 5)+.25*noise(u, v, 9)+.10*noise(u, v, 18)
    folds = 1-abs(math.sin(5.8*clouds+2*noise(u, v, 3)))
    density = .45+.39*clouds+.30*folds**2+.045*noise(u, v, 36)+.015*noise(x, y, 72)
    return round(255*max(0, min(1, density)))


if __name__ == '__main__':
    image = Image.new('L', (size, size))
    image.putdata([pigment(i/size, j/size) for j in range(size) for i in range(size)])
    dest = Path(__file__).resolve().parents[2]/'game/styles/blender/assets/fx/smoke_flow.webp'
    image.convert('RGBA').save(dest, lossless=True, method=6, exact=True)
