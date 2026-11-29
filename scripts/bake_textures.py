#!/usr/bin/env python3
"""Hornea las texturas de la Tierra de ÓRBITA a partir de datos geográficos abiertos.

Entradas (generadas con prep-geo.mjs desde world-atlas / Natural Earth y cities.json / GeoNames):
  land.geojson, borders.geojson, mexico.geojson, cities.f32
Salidas en assets/textures/: earth_day_2k.jpg, earth_day_4k.jpg, earth_night.jpg, earth_masks.png
Uso: python3 scripts/bake_textures.py <carpeta_entradas> <carpeta_salida>
"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(42)

def unwrap(ring):
    res, off, prev = [], 0.0, None
    for lon, lat in ring:
        if prev is not None:
            d = lon - prev
            if d > 180: off -= 360
            elif d < -180: off += 360
        prev = lon
        res.append((lon + off, lat))
    return res

def draw_geo(img, geom, W, H, fill=None, line=None, width=1):
    """Dibuja geometría lon/lat en un lienzo 3W (para envolver el antimeridiano)."""
    d = ImageDraw.Draw(img)
    def px(pts, shift):
        return [((lon + 180 + shift) / 360 * W + W, (90 - lat) / 180 * H) for lon, lat in pts]
    t = geom['type']
    if t in ('Polygon', 'MultiPolygon'):
        polys = [geom['coordinates']] if t == 'Polygon' else geom['coordinates']
        for poly in polys:
            for k, ring in enumerate(poly):
                u = unwrap(ring)
                for s in (-360, 0, 360):
                    d.polygon(px(u, s), fill=(fill if k == 0 else 0))
    else:
        lines = [geom['coordinates']] if t == 'LineString' else geom['coordinates']
        for ln in lines:
            u = unwrap(ln)
            for s in (-360, 0, 360):
                d.line(px(u, s), fill=line, width=width)

def raster(geoms, W, H, mode='polygon', width=1, ss=2):
    big = Image.new('L', (3 * W * ss, H * ss), 0)
    for g in geoms:
        if mode == 'polygon': draw_geo(big, g, W * ss, H * ss, fill=255)
        else: draw_geo(big, g, W * ss, H * ss, line=255, width=width * ss)
    big = big.crop((W * ss, 0, 2 * W * ss, H * ss))
    return big.resize((W, H), Image.LANCZOS)

def load(name):
    with open(os.path.join(src, name)) as f: return json.load(f)

def noise(W, H, scales=((8, 0.5), (32, 0.3), (128, 0.2))):
    acc = np.zeros((H, W), np.float32)
    for s, a in scales:
        g = rng.random((max(2, s // 2), s)).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        acc += a * (np.asarray(im, np.float32) / 255)
    return acc

def blur(arr, r):
    im = Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255

def lerp(a, b, t):
    return a + (b - a) * t[..., None]

def day_texture(W, H):
    land_geo = load('land.geojson')
    geoms = [f['geometry'] for f in land_geo['features']] if land_geo['type'] == 'FeatureCollection' else [land_geo['geometry']]
    land = np.asarray(raster(geoms, W, H), np.float32) / 255
    lat = 90 - (np.arange(H) + 0.5) / H * 180
    LAT = np.repeat(lat[:, None], W, axis=1)
    lon = (np.arange(W) + 0.5) / W * 360 - 180
    LON = np.repeat(lon[None, :], H, axis=0)
    A = np.abs(LAT)
    n = noise(W, H)
    inland = blur(land, W / 80) ** 1.3
    near = blur(land, W / 700)
    # Clima simplificado: banda subtropical seca + desiertos y zonas húmedas conocidas (artístico, no un mapa climático)
    def blob(lo, la, r):
        dl = (LON - lo + 540) % 360 - 180
        return np.exp(-((dl / (r * 1.25)) ** 2 + ((LAT - la) / r) ** 2))
    dry = [(12, 23, 13), (-2, 20, 8), (45, 23, 9), (55, 30, 7), (70, 27, 4), (90, 42, 12), (63, 44, 9), (133, -25, 11),
           (19, -24, 7), (-70, -22, 4), (-68, -44, 5), (-111, 31, 6), (-104, 27, 4), (-117, 40, 5), (46, 13, 4), (17, 10, 9)]
    wet = [(78, 21, 8), (88, 25, 6), (112, 27, 10), (104, 15, 10), (-84, 33, 9), (-47, -18, 11), (-92, 16, 6), (-98, 20, 3),
           (151, -28, 4), (138, 36, 6), (127, 37, 5), (-75, 5, 9), (-60, -5, 14), (22, 0, 10), (38, 8, 4), (115, 0, 10), (147, -6, 6),
           (-80, 40, 8), (2, 47, 10), (25, 52, 12), (-123, 48, 5), (-72, -40, 4), (47, -19, 3), (35, -15, 6), (-56, -30, 7)]
    D = sum(blob(*b) for b in dry); Wt = sum(blob(*b) for b in wet)
    arid = 0.25 * np.exp(-((A - 24) / 10) ** 2) + 0.95 * np.clip(D, 0, 1.2) - 0.75 * np.clip(Wt, 0, 1.2) + 0.25 * inland * np.exp(-((A - 40) / 14) ** 2) + (n - 0.5) * 0.5
    arid = np.clip(arid, 0, 1)
    C = lambda *c: np.array(c, np.float32)
    col = lerp(np.broadcast_to(C(22, 78, 38), (H, W, 3)).copy(), np.broadcast_to(C(66, 104, 44), (H, W, 3)), np.clip((A - 12) / 25, 0, 1))
    col = lerp(col, np.broadcast_to(C(150, 136, 74), (H, W, 3)), np.clip(arid * 1.7, 0, 1))
    col = lerp(col, np.broadcast_to(C(214, 178, 122), (H, W, 3)), np.clip((arid - 0.5) * 2.6, 0, 1))
    col = lerp(col, np.broadcast_to(C(34, 64, 44), (H, W, 3)), np.clip((A - 50) / 8, 0, 1) * (LAT > 0))
    col = lerp(col, np.broadcast_to(C(126, 122, 104), (H, W, 3)), np.clip((A - 63) / 6, 0, 1))
    greenland = blur(((LON > -74) & (LON < -10) & (LAT > 59)).astype(np.float32), W / 200) * np.clip(inland * 2.2, 0, 1) * land
    ice = np.clip((A - 71) / 4, 0, 1) + (LAT < -60) + greenland
    col = lerp(col, np.broadcast_to(C(236, 242, 248), (H, W, 3)), np.clip(ice, 0, 1))
    col *= (0.86 + 0.28 * n)[..., None]
    deep, mid, shallow = C(6, 20, 54), C(12, 44, 96), C(30, 104, 138)
    sea = lerp(np.broadcast_to(deep, (H, W, 3)).copy(), np.broadcast_to(mid, (H, W, 3)), np.clip(blur(land, W / 120) * 3.2, 0, 1))
    sea = lerp(sea, np.broadcast_to(shallow, (H, W, 3)), np.clip(near * 1.4, 0, 1) ** 2 * 0.6)
    seaice = np.clip((LAT - 80) / 4, 0, 1) * 0.8 + np.clip((-LAT - 72) / 6, 0, 1) * 0.5
    sea = lerp(sea, np.broadcast_to(C(205, 218, 232), (H, W, 3)), seaice)
    img = lerp(sea, col, land)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)), land

def night_texture(W, H, land):
    pts = np.fromfile(os.path.join(src, 'cities.f32'), dtype=np.float32).reshape(-1, 2)
    x = ((pts[:, 0] + 180) / 360 * W).astype(int) % W
    y = np.clip(((90 - pts[:, 1]) / 180 * H).astype(int), 0, H - 1)
    acc = np.zeros((H, W), np.float32)
    np.add.at(acc, (y, x), 1.0)
    core = np.asarray(Image.fromarray(np.clip(acc * 60, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1)), np.float32) / 255
    glow = np.asarray(Image.fromarray(np.clip(acc * 40, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    v = 1 - np.exp(-(core * 2.2 + glow * 3.0))
    v *= np.clip(land * 1.5, 0.15, 1)
    rgb = np.stack([v * 255, v * 196, v * 112], -1)
    rgb += np.stack([glow * 90, glow * 40, glow * 8], -1)
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))

def masks(W, H):
    land_geo = load('land.geojson')
    geoms = [f['geometry'] for f in land_geo['features']] if land_geo['type'] == 'FeatureCollection' else [land_geo['geometry']]
    R = raster(geoms, W, H)
    G = raster([load('borders.geojson')], W, H, mode='line', width=1)
    B = raster([load('mexico.geojson')['geometry']], W, H)
    return Image.merge('RGB', (R, G, B))

os.makedirs(out, exist_ok=True)
day4, land4 = day_texture(4096, 2048)
day4.save(os.path.join(out, 'earth_day_4k.jpg'), quality=84, optimize=True, progressive=True)
day4.resize((2048, 1024), Image.LANCZOS).save(os.path.join(out, 'earth_day_2k.jpg'), quality=86, optimize=True, progressive=True)
night_texture(4096, 2048, land4).save(os.path.join(out, 'earth_night.jpg'), quality=85, optimize=True, progressive=True)
masks(2048, 1024).save(os.path.join(out, 'earth_masks.png'), optimize=True)
print('ok')
