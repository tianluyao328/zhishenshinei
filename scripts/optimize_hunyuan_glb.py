#!/usr/bin/env python3
"""Optimize Tencent Hunyuan 3D exported GLB files for lightweight offline WebGL.

Downscales embedded 2K/4K textures inside each GLB in civ/assets/hunyuan/ to
512px JPEG (via macOS sips) and writes compact GLBs to civ/assets/hunyuan/opt/,
keeping vertex geometry & UVs intact while cutting file size by 75-90%.
"""
import json
import os
import struct
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / 'civ' / 'assets' / 'hunyuan'
OUT_DIR = SRC_DIR / 'opt'
TARGETS = [
    'barge.glb', 'truck.glb', 'crane.glb', 'sampan.glb',
    'bus.glb', 'excavator.glb', 'ev.glb', 'containership.glb', 'tricycle.glb',
]


def inspect_tris(src: Path) -> int:
    raw = src.read_bytes()
    j_len, _ = struct.unpack_from('<I4s', raw, 12)
    g = json.loads(raw[20:20 + j_len].decode('utf-8'))
    total = 0
    acc = g.get('accessors', [])
    for m in g.get('meshes', []):
        for p in m.get('primitives', []):
            if 'indices' in p:
                total += acc[p['indices']]['count'] // 3
            elif 'POSITION' in p.get('attributes', {}):
                total += acc[p['attributes']['POSITION']]['count'] // 3
    return total


def optimize_glb(src: Path, dst: Path, max_tex=512, jpeg_q=68, target_tris=18000):
    orig_size = src.stat().st_size
    tris = inspect_tris(src)
    with tempfile.TemporaryDirectory() as tmp:
        work_src = src
        if tris > target_tris * 1.4:
            ratio = max(0.012, min(0.8, target_tris / tris))
            decimated = Path(tmp) / 'decimated.glb'
            subprocess.run(
                ['npx', '-y', 'gltfpack', '-i', str(src), '-o', str(decimated),
                 '-si', f'{ratio:.5f}', '-se', '0.035', '-sp'],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            work_src = decimated
            new_tris = inspect_tris(work_src)
            print(f'         decimated {tris:,} -> {new_tris:,} tris')

        raw = work_src.read_bytes()
        magic, version, total_len = struct.unpack_from('<4sII', raw, 0)
        if magic != b'glTF' or version != 2:
            raise ValueError(f'{src.name} is not a valid GLB 2.0 file')

        j_len, j_type = struct.unpack_from('<I4s', raw, 12)
        gltf = json.loads(raw[20:20 + j_len].decode('utf-8'))
        b_off = 20 + j_len
        b_len, b_type = struct.unpack_from('<I4s', raw, b_off)
        old_bin = raw[b_off + 8:b_off + 8 + b_len]

        images = gltf.get('images', [])
        if not images:
            dst.write_bytes(raw)
            return orig_size, dst.stat().st_size

        img_bv_map = {}
        for idx, img in enumerate(images):
            if 'bufferView' in img:
                img_bv_map[img['bufferView']] = idx

        new_bin = bytearray()
        for bv_idx, bv in enumerate(gltf.get('bufferViews', [])):
            off = bv.get('byteOffset', 0)
            length = bv['byteLength']
            chunk = old_bin[off:off + length]

            if bv_idx in img_bv_map:
                img = images[img_bv_map[bv_idx]]
                ext = '.png' if 'png' in img.get('mimeType', '') else '.jpg'
                in_file = os.path.join(tmp, f'img_{bv_idx}{ext}')
                out_file = os.path.join(tmp, f'img_{bv_idx}_opt.jpg')
                Path(in_file).write_bytes(chunk)
                try:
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

    return orig_size, dst.stat().st_size


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    found = 0
    for name in TARGETS:
        src = SRC_DIR / name
        if not src.exists():
            print(f'  [skip] {name} not found yet')
            continue
        found += 1
        dst = OUT_DIR / name
        before, after = optimize_glb(src, dst)
        print(f'  [opt]  {name:12s}: {before/1024:.0f} KB -> {after/1024:.0f} KB ({100*(1-after/before):.0f}% saved)')
    if not found:
        print(f'No Hunyuan GLB files found in {SRC_DIR} yet.')


if __name__ == '__main__':
    main()
