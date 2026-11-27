#!/usr/bin/env python3
"""Download and optimize free CC0 Poly Haven 3D trees, shrubs, street props, and PBR textures."""
import json
import os
import struct
import subprocess
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEX_DIR = ROOT / 'civ' / 'assets' / 'tex'
PH_DIR = ROOT / 'civ' / 'assets' / 'ph'
UA = {'User-Agent': 'QingchuanGame/1.0'}

TEXTURES = [
    ('asphalt_02',        'asphalt',   ['Diffuse', 'nor_gl']),
    ('leafy_grass',       'grass',     ['Diffuse', 'nor_gl']),
    ('brick_pavement_02', 'paver',     ['Diffuse', 'nor_gl']),
    ('plaster_grey_04',   'plaster',   ['Diffuse', 'nor_gl']),
]

# (polyhaven_id, out_name, target_tris, keep_alpha_textures)
MODELS = [
    ('island_tree_02',        'tree_broadleaf.glb', 16000, True),
    ('fir_sapling',           'tree_conifer.glb',   14000, True),
    ('shrub_03',              'shrub_a.glb',         6000, True),
    ('shrub_04',              'shrub_b.glb',         6000, True),
    ('street_lamp_02',        'street_lamp.glb',     4000, False),
    ('concrete_road_barrier', 'road_barrier.glb',    3000, False),
    ('painted_wooden_bench',  'bench.glb',           3500, False),
    ('barrel_03',             'barrel.glb',          2500, False),
]


def fetch_json(url: str):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def download(url: str, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        dst.write_bytes(r.read())


def inspect_tris(src: Path) -> int:
    raw = src.read_bytes()
    j_len, _ = struct.unpack_from('<I4s', raw, 12)
    g = json.loads(raw[20:20 + j_len].decode('utf-8'))
    acc = g.get('accessors', [])
    total = 0
    for m in g.get('meshes', []):
        for p in m.get('primitives', []):
            if 'indices' in p:
                total += acc[p['indices']]['count'] // 3
            elif 'POSITION' in p.get('attributes', {}):
                total += acc[p['attributes']['POSITION']]['count'] // 3
    return total


def compress_glb_images(src: Path, dst: Path, max_tex=512, jpeg_q=70, keep_alpha=False):
    raw = src.read_bytes()
    j_len, _ = struct.unpack_from('<I4s', raw, 12)
    gltf = json.loads(raw[20:20 + j_len].decode('utf-8'))
    b_off = 20 + j_len
    b_len, _ = struct.unpack_from('<I4s', raw, b_off)
    old_bin = raw[b_off + 8:b_off + 8 + b_len]

    images = gltf.get('images', [])
    if not images:
        dst.write_bytes(raw)
        return

    # Track which textures are used as alpha/baseColor in alphaMode MASK/BLEND materials
    alpha_img_indices = set()
    if keep_alpha:
        tex_list = gltf.get('textures', [])
        for mat in gltf.get('materials', []):
            if mat.get('alphaMode') in ('MASK', 'BLEND'):
                bc = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
                if bc and bc['index'] < len(tex_list):
                    src_idx = tex_list[bc['index']].get('source')
                    if src_idx is not None:
                        alpha_img_indices.add(src_idx)

    img_bv_map = {}
    for idx, img in enumerate(images):
        if 'bufferView' in img:
            img_bv_map[img['bufferView']] = idx

    new_bin = bytearray()
    with tempfile.TemporaryDirectory() as tmp:
        for bv_idx, bv in enumerate(gltf.get('bufferViews', [])):
            off = bv.get('byteOffset', 0)
            length = bv['byteLength']
            chunk = old_bin[off:off + length]

            if bv_idx in img_bv_map:
                img_idx = img_bv_map[bv_idx]
                img = images[img_idx]
                is_png = 'png' in img.get('mimeType', '')
                ext = '.png' if is_png else '.jpg'
                in_file = os.path.join(tmp, f'img_{bv_idx}{ext}')
                Path(in_file).write_bytes(chunk)
                try:
                    if img_idx in alpha_img_indices and is_png:
                        out_file = os.path.join(tmp, f'img_{bv_idx}_opt.png')
                        subprocess.run(
                            ['sips', '-Z', str(max_tex), in_file, '--out', out_file],
                            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                        )
                        opt_bytes = Path(out_file).read_bytes()
                        if len(opt_bytes) < len(chunk):
                            chunk = opt_bytes
                    else:
                        out_file = os.path.join(tmp, f'img_{bv_idx}_opt.jpg')
                        subprocess.run(
                            ['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', str(jpeg_q),
                             '-Z', str(max_tex), in_file, '--out', out_file],
                            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                        )
                        opt_bytes = Path(out_file).read_bytes()
                        if len(opt_bytes) < len(chunk):
                            chunk = opt_bytes
                            img['mimeType'] = 'image/jpeg'
                except Exception:
                    pass

            while len(new_bin) % 4 != 0:
                new_bin.append(0)
            bv['byteOffset'] = len(new_bin)
            bv['byteLength'] = len(chunk)
            new_bin.extend(chunk)

    while len(new_bin) % 4 != 0:
        new_bin.append(0)
    gltf['buffers'][0]['byteLength'] = len(new_bin)

    j_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(j_bytes) % 4 != 0:
        j_bytes += b' '

    out_len = 12 + 8 + len(j_bytes) + 8 + len(new_bin)
    with dst.open('wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, out_len))
        f.write(struct.pack('<I4s', len(j_bytes), b'JSON'))
        f.write(j_bytes)
        f.write(struct.pack('<I4s', len(new_bin), b'BIN\x00'))
        f.write(new_bin)


def fetch_textures():
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    print('=== Downloading Poly Haven CC0 PBR Textures ===')
    with tempfile.TemporaryDirectory() as tmp:
        for asset_id, prefix, maps in TEXTURES:
            info = fetch_json(f'https://api.polyhaven.com/files/{asset_id}')
            for m in maps:
                entry = info.get(m, {}).get('1k', {})
                fmt = 'jpg' if 'jpg' in entry else 'png'
                url = entry[fmt]['url']
                suffix = 'diff' if m == 'Diffuse' else 'nor_gl'
                raw_file = Path(tmp) / f'{prefix}-{suffix}.{fmt}'
                out_file = TEX_DIR / f'{prefix}-{suffix}.jpg'
                download(url, raw_file)
                subprocess.run(
                    ['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '74',
                     '-Z', '512', str(raw_file), '--out', str(out_file)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                print(f'  [tex] {out_file.name:24s} -> {out_file.stat().st_size/1024:.0f} KB')


def fetch_models():
    PH_DIR.mkdir(parents=True, exist_ok=True)
    print('=== Downloading & Optimizing Poly Haven CC0 3D Models ===')
    for asset_id, out_name, target_tris, keep_alpha in MODELS:
        out_path = PH_DIR / out_name
        info = fetch_json(f'https://api.polyhaven.com/files/{asset_id}')
        gltf_entry = info['gltf']['1k']['gltf']
        with tempfile.TemporaryDirectory() as tmp:
            tdir = Path(tmp)
            main_gltf = tdir / f'{asset_id}.gltf'
            download(gltf_entry['url'], main_gltf)
            for rel, meta in gltf_entry.get('include', {}).items():
                download(meta['url'], tdir / rel)

            # First pack gltf+bin+textures into a single GLB to inspect triangle count
            packed = tdir / 'packed.glb'
            subprocess.run(
                ['npx', '-y', 'gltfpack', '-i', str(main_gltf), '-o', str(packed), '-noq'],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            tris = inspect_tris(packed)
            ratio = min(1.0, max(0.015, target_tris / max(1, tris)))
            decimated = tdir / 'decimated.glb'
            cmd = ['npx', '-y', 'gltfpack', '-i', str(main_gltf), '-o', str(decimated)]
            if ratio < 0.92:
                cmd += ['-si', f'{ratio:.4f}', '-se', '0.06', '-sp']
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            new_tris = inspect_tris(decimated)
            compress_glb_images(decimated, out_path, max_tex=512, jpeg_q=72, keep_alpha=keep_alpha)
            print(f'  [3d]  {out_name:22s}: {tris:7,d} -> {new_tris:6,d} tris | {out_path.stat().st_size/1024:6.0f} KB')


if __name__ == '__main__':
    fetch_textures()
    fetch_models()
